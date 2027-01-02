import type { ResolvedCloudflareConfig } from '@wolfstar/schema';
import type { Nitro, NitroConfig } from 'nitro/types';
import { configureCloudflare } from '../src/cloudflare.js';

/** Configures the options Nitro resolved for a Cloudflare build, unless `nitro` has another preset. */
function configure(cloudflare: Partial<ResolvedCloudflareConfig>, nitro: NitroConfig = {}): Nitro['options'] {
	const options = { preset: 'cloudflare-module', plugins: [], virtual: {}, ...nitro } as unknown as Nitro['options'];
	configureCloudflare(options, { durableObject: false, hyperdrive: {}, ...cloudflare });
	return options;
}

const DURABLE_OBJECT = { name: '$DurableObject', class_name: '$DurableObject' };

test('GIVEN another preset THEN the Nitro options are unchanged', () => {
	const options = { preset: 'vercel', plugins: [], virtual: {} } as NitroConfig;
	expect(configure({ durableObject: true, hyperdrive: { DATABASE_URL: 'id' } }, options)).toEqual(options);
});

describe('durableObject', () => {
	test('GIVEN true THEN declares the migration, and the binding next to the ones of the project', () => {
		const other = { name: 'COUNTER', class_name: 'Counter' };
		const { cloudflare } = configure(
			{ durableObject: true },
			{ cloudflare: { wrangler: { name: 'bot', durable_objects: { bindings: [other] } } } }
		);

		expect(cloudflare?.wrangler).toEqual({
			name: 'bot',
			durable_objects: { bindings: [other, DURABLE_OBJECT] },
			migrations: [{ tag: 'stars-v1', new_sqlite_classes: ['$DurableObject'] }]
		});
	});

	test('GIVEN migrations of the project that do not create the class THEN asks for it, since only the project knows the order', () => {
		const wrangler = { migrations: [{ tag: 'v1', new_sqlite_classes: ['Counter'] }] };

		expect(() => configure({ durableObject: true }, { cloudflare: { wrangler } })).toThrow('nitro.cloudflare.wrangler.migrations');
	});

	test('GIVEN a project that declares them already THEN adds nothing', () => {
		const wrangler = { durable_objects: { bindings: [DURABLE_OBJECT] }, migrations: [{ tag: 'v1', new_sqlite_classes: ['$DurableObject'] }] };
		const { cloudflare } = configure({ durableObject: true }, { cloudflare: { wrangler: structuredClone(wrangler) } });

		expect(cloudflare?.wrangler).toEqual(wrangler);
	});

	test('GIVEN a second build of the same configuration THEN the options of the project did not change', () => {
		const wrangler = { name: 'bot' };
		configure({ durableObject: true, hyperdrive: { DATABASE_URL: 'id' } }, { cloudflare: { wrangler } });

		expect(wrangler).toEqual({ name: 'bot' });
	});
});

describe('hyperdrive', () => {
	test('GIVEN a variable THEN declares a binding with a name of its own', () => {
		const { cloudflare } = configure({ hyperdrive: { DATABASE_URL: 'abc' } });

		expect(cloudflare?.wrangler?.hyperdrive).toEqual([{ binding: 'HYPERDRIVE_DATABASE_URL', id: 'abc' }]);
	});

	test('GIVEN a request THEN sets the variable from the binding, and leaves it where there is none', async () => {
		const { plugins, virtual } = configure({ hyperdrive: { STARS_TEST_DATABASE: 'abc' } });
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
