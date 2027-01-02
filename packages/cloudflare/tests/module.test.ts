import { setupModules, type ModuleHookHost } from '@wolfstar/kit';
import type { NitroConfig } from 'nitro/types';
import module, { type CloudflareModuleOptions } from '../src/module.js';

type Config = Parameters<typeof setupModules>[0]['config'];

/** Installs the module as `stars` does, and runs its `nitro:config` hook on the options of a build. */
async function configure(cloudflare: CloudflareModuleOptions | undefined, nitro: NitroConfig = {}): Promise<NitroConfig> {
	const registered: ((options: NitroConfig) => void)[] = [];
	const hooks = {
		hook: (name: string, callback: (options: NitroConfig) => void) => name === 'nitro:config' && registered.push(callback),
		callHook: async () => undefined
	} as unknown as ModuleHookHost;
	const config = { root: '/app', moduleOptions: { cloudflare }, modules: [{ specifier: module.meta.name, options: {} }] } as unknown as Config;
	await setupModules({ config, hooks, load: async () => ({ default: module }) });
	for (const callback of registered) callback(nitro);
	return nitro;
}

const DURABLE_OBJECT = { name: '$DurableObject', class_name: '$DurableObject' };

test('GIVEN no options THEN the Nitro options are unchanged', async () => {
	expect(await configure(undefined, { preset: 'vercel' })).toEqual({ preset: 'vercel' });
});

describe('durableObject', () => {
	test('GIVEN true THEN declares the migration, and the binding next to the ones of the project', async () => {
		const other = { name: 'COUNTER', class_name: 'Counter' };
		const { cloudflare } = await configure(
			{ durableObject: true },
			{ cloudflare: { wrangler: { name: 'bot', durable_objects: { bindings: [other] } } } }
		);

		expect(cloudflare?.wrangler).toEqual({
			name: 'bot',
			durable_objects: { bindings: [other, DURABLE_OBJECT] },
			migrations: [{ tag: 'stars-v1', new_sqlite_classes: ['$DurableObject'] }]
		});
	});

	test('GIVEN migrations of the project that do not create the class THEN asks for it, since only the project knows the order', async () => {
		const wrangler = { migrations: [{ tag: 'v1', new_sqlite_classes: ['Counter'] }] };

		await expect(configure({ durableObject: true }, { cloudflare: { wrangler } })).rejects.toThrow('nitro.cloudflare.wrangler.migrations');
	});

	test('GIVEN a project that declares them already THEN adds nothing', async () => {
		const wrangler = { durable_objects: { bindings: [DURABLE_OBJECT] }, migrations: [{ tag: 'v1', new_sqlite_classes: ['$DurableObject'] }] };
		const { cloudflare } = await configure({ durableObject: true }, { cloudflare: { wrangler: structuredClone(wrangler) } });

		expect(cloudflare?.wrangler).toEqual(wrangler);
	});

	test('GIVEN a second build of the same configuration THEN the options of the project did not change', async () => {
		const wrangler = { name: 'bot' };
		await configure({ durableObject: true, hyperdrive: { DATABASE_URL: 'id' } }, { cloudflare: { wrangler } });

		expect(wrangler).toEqual({ name: 'bot' });
	});
});

describe('hyperdrive', () => {
	test('GIVEN a variable THEN declares a binding with a name of its own', async () => {
		const { cloudflare } = await configure({ hyperdrive: { DATABASE_URL: 'abc' } });

		expect(cloudflare?.wrangler?.hyperdrive).toEqual([{ binding: 'HYPERDRIVE_DATABASE_URL', id: 'abc' }]);
	});

	test('GIVEN a request THEN sets the variable from the binding, and leaves it where there is none', async () => {
		const { plugins, virtual } = await configure({ hyperdrive: { STARS_TEST_DATABASE: 'abc' } });
		const source = virtual![plugins![0]!] as string;
		const plugin = (await import(`data:text/javascript,${encodeURIComponent(source)}`)) as { default(app: unknown): void };
		let onRequest!: (event: unknown) => void;
		plugin.default({ hooks: { hook: (_name: string, callback: typeof onRequest) => (onRequest = callback) } });
		vi.stubEnv('STARS_TEST_DATABASE', 'postgres://server');

		onRequest({ req: {} });
		expect(process.env.STARS_TEST_DATABASE).toBe('postgres://server');

		const env = { HYPERDRIVE_STARS_TEST_DATABASE: { connectionString: 'postgres://hyperdrive' } };
		onRequest({ req: { runtime: { cloudflare: { env } } } });
		expect(process.env.STARS_TEST_DATABASE).toBe('postgres://hyperdrive');
		vi.unstubAllEnvs();
	});
});
