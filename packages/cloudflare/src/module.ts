import { defineModule } from '@wolfstar/kit';
import type { NitroConfig } from 'nitro/types';

export interface CloudflareModuleOptions {
	/**
	 * Runs the client in a Durable Object, which keeps its connections (Redis, PostgreSQL) from a request to the next and
	 * finishes what a command does after its reply. The Worker in front only forwards, and never loads the project.
	 * @default false
	 */
	durableObject?: boolean;
	/**
	 * The ID of the Hyperdrive behind each environment variable: `{ DATABASE_URL: '<id>' }`. The variable is set from the
	 * binding before the project is loaded, so the code that reads it is the same as on a server.
	 * @default {}
	 */
	hyperdrive?: Record<string, string>;
}

/** The class Nitro exports, which takes the name of its binding too. */
const DURABLE_OBJECT = '$DurableObject';
const HYPERDRIVE_PLUGIN_ID = '#stars/cloudflare-hyperdrive';

/**
 * Declares in `stars.config` what a bot needs on Cloudflare Workers, in place of the `wrangler` options of Nitro:
 *
 * @example
 * ```ts
 * export default defineConfig({
 * 	modules: ['@wolfstar/cloudflare'],
 * 	nitro: { preset: 'cloudflare-module' },
 * 	cloudflare: { durableObject: true, hyperdrive: { DATABASE_URL: '<hyperdrive id>' } }
 * });
 * ```
 *
 * @remarks
 * Only a build for Cloudflare reads any of it: `stars dev`, and the other presets, are unchanged.
 */
export default defineModule<CloudflareModuleOptions>({
	meta: { name: '@wolfstar/cloudflare', configKey: 'cloudflare' },
	setup({ durableObject = false, hyperdrive = {} }, ctx) {
		ctx.hook('nitro:config', (options) => {
			const nitro = options as NitroConfig;
			if (durableObject) addDurableObject(wranglerOf(nitro));
			if (Object.keys(hyperdrive).length > 0) addHyperdrive(nitro, hyperdrive);
		});
	}
});

type Wrangler = NonNullable<NonNullable<NitroConfig['cloudflare']>['wrangler']>;

/** The `wrangler` options of the project, copied: the hook runs for each build, on what `stars.config` holds. */
function wranglerOf(nitro: NitroConfig): Wrangler {
	nitro.cloudflare = { ...nitro.cloudflare, wrangler: { ...nitro.cloudflare?.wrangler } };
	return nitro.cloudflare.wrangler!;
}

function addDurableObject(wrangler: Wrangler): void {
	const bindings = wrangler.durable_objects?.bindings ?? [];
	if (!bindings.some(({ name }) => name === DURABLE_OBJECT)) {
		wrangler.durable_objects = { ...wrangler.durable_objects, bindings: [...bindings, { name: DURABLE_OBJECT, class_name: DURABLE_OBJECT }] };
	}

	// Cloudflare applies the migrations after the last one it knows, so this one is the first and never changes its tag:
	const migrations = wrangler.migrations ?? [];
	const isCreated = migrations.some((migration) =>
		[...(migration.new_sqlite_classes ?? []), ...(migration.new_classes ?? [])].includes(DURABLE_OBJECT)
	);
	if (!isCreated) wrangler.migrations = [{ tag: 'stars-v1', new_sqlite_classes: [DURABLE_OBJECT] }, ...migrations];
}

function addHyperdrive(nitro: NitroConfig, hyperdrive: Record<string, string>): void {
	const wrangler = wranglerOf(nitro);
	// A Worker cannot have a binding with the name of a variable or a secret, which `DATABASE_URL` may be already:
	const bindings = Object.entries(hyperdrive).map(([variable, id]) => ({ variable, binding: `HYPERDRIVE_${variable}`, id }));
	wrangler.hyperdrive = [...(wrangler.hyperdrive ?? []), ...bindings.map(({ binding, id }) => ({ binding, id }))];

	nitro.virtual = { ...nitro.virtual, [HYPERDRIVE_PLUGIN_ID]: hyperdrivePluginSource(bindings) };
	nitro.plugins = [HYPERDRIVE_PLUGIN_ID, ...(nitro.plugins ?? [])];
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

declare module '@wolfstar/schema' {
	interface StarsConfig {
		cloudflare?: CloudflareModuleOptions;
	}
}
