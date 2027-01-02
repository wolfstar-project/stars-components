import type { ResolvedCloudflareConfig } from '@wolfstar/schema';
import type { Nitro, NitroConfig } from 'nitro/types';

type Wrangler = NonNullable<NonNullable<NitroConfig['cloudflare']>['wrangler']>;

/** The class Nitro exports, which takes the name of its binding too. */
const DURABLE_OBJECT = '$DurableObject';
/** The migration of a project that has none of its own. Its tag is on the Workers already deployed, so it never changes. */
const MIGRATION = { tag: 'stars-v1', new_sqlite_classes: [DURABLE_OBJECT] };
const HYPERDRIVE_PLUGIN_ID = '#stars/cloudflare-hyperdrive';

export function isCloudflarePreset(preset: string | undefined): boolean {
	return /^cloudflare[-_]/.test(preset ?? '');
}

/**
 * Adds what `cloudflare` in `stars.config` asks for to the resolved options of Nitro. It runs once the preset is known, so
 * a build for another host never gets any of it.
 */
export function configureCloudflare(options: Nitro['options'], { durableObject, hyperdrive }: ResolvedCloudflareConfig): void {
	if (!isCloudflarePreset(options.preset)) return;
	if (durableObject) addDurableObject(wranglerOf(options));
	if (Object.keys(hyperdrive).length > 0) addHyperdrive(options, hyperdrive);
}

/** The `wrangler` options of the project, copied: the ones of `stars.config` are read again by the next build. */
function wranglerOf(options: Nitro['options']): Wrangler {
	options.cloudflare = { ...options.cloudflare, wrangler: { ...options.cloudflare?.wrangler } };
	return options.cloudflare.wrangler!;
}

function addDurableObject(wrangler: Wrangler): void {
	const bindings = wrangler.durable_objects?.bindings ?? [];
	if (!bindings.some(({ name }) => name === DURABLE_OBJECT)) {
		wrangler.durable_objects = { ...wrangler.durable_objects, bindings: [...bindings, { name: DURABLE_OBJECT, class_name: DURABLE_OBJECT }] };
	}

	const migrations = wrangler.migrations ?? [];
	const isCreated = migrations.some((migration) =>
		[...(migration.new_sqlite_classes ?? []), ...(migration.new_classes ?? [])].includes(DURABLE_OBJECT)
	);
	if (isCreated) return;
	// Cloudflare skips the migrations that are before the last one it applied, and only the project knows which one is:
	if (migrations.length > 0) {
		throw new Error(
			`\`cloudflare.durableObject\` needs a migration that creates ${DURABLE_OBJECT}. Add ${JSON.stringify(MIGRATION)} to \`nitro.cloudflare.wrangler.migrations\`: first when this Worker was deployed with \`durableObject\` and no migrations of its own, last otherwise.`
		);
	}
	wrangler.migrations = [MIGRATION];
}

function addHyperdrive(options: Nitro['options'], hyperdrive: Readonly<Record<string, string>>): void {
	const wrangler = wranglerOf(options);
	// A Worker cannot have a binding with the name of a variable or a secret, which `DATABASE_URL` may be already:
	const bindings = Object.entries(hyperdrive).map(([variable, id]) => ({ variable, binding: `HYPERDRIVE_${variable}`, id }));
	wrangler.hyperdrive = [...(wrangler.hyperdrive ?? []), ...bindings.map(({ binding, id }) => ({ binding, id }))];

	options.virtual = { ...options.virtual, [HYPERDRIVE_PLUGIN_ID]: hyperdrivePluginSource(bindings) };
	options.plugins = [HYPERDRIVE_PLUGIN_ID, ...options.plugins];
}

/** The address of a Hyperdrive can only be read while a request is handled. */
function hyperdrivePluginSource(bindings: readonly { variable: string; binding: string }[]): string {
	return [
		`const bindings = ${JSON.stringify(Object.fromEntries(bindings.map(({ variable, binding }) => [variable, binding])))};`,
		'export default ({ hooks }) => {',
		'	hooks.hook("request", ({ req }) => {',
		'		const env = req.runtime?.cloudflare?.env;',
		'		for (const [variable, binding] of Object.entries(bindings)) {',
		'			if (env?.[binding]) process.env[variable] = env[binding].connectionString;',
		'		}',
		'	});',
		'};'
	].join('\n');
}
