import { loadStarsConfig } from '@wolfstar/schema';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Nitro } from 'nitro/types';
import { createStarsHooks } from '../src/utils/hooks.js';
import { NitroBuilder } from '../src/builders/nitro.js';

const FIXTURES_DIR = join(import.meta.dirname, 'fixtures', 'nitro');

/**
 * A minimal stand-in for `Client#fetch` — `NitroBuilder`'s generated entry only ever calls `.fetch(request)` on
 * whatever the project's entry default-exports, so a plain object with that shape is enough to exercise the
 * wiring. This deliberately avoids depending on `@wolfstar/http-framework` being built: CI's unit test job runs
 * without a `pnpm build` first (see `ci.yml`), and `Client#fetch`'s own correctness is already covered directly
 * in `packages/http-framework/tests/fetch.test.ts`.
 */
const STUB_CLIENT = [
	'export default {',
	'\tasync fetch(request) {',
	'\t\tconst body = await request.text();',
	'\t\treturn new Response(JSON.stringify({ method: request.method, url: request.url, body }), {',
	'\t\t\tstatus: 200,',
	"\t\t\theaders: { 'content-type': 'application/json' }",
	'\t\t});',
	'\t}',
	'};',
	''
].join('\n');

/**
 * `nitro` and `vite` are resolved from the project root through the project's own `node_modules` (see
 * `importFromProject`), so the fixture needs one — a symlink to this package's real `node_modules` gets there
 * without a real install.
 */
async function createNitroFixture(): Promise<{ root: string; cleanup(): Promise<void> }> {
	await mkdir(FIXTURES_DIR, { recursive: true });
	const root = await mkdtemp(join(FIXTURES_DIR, 'run-'));
	await symlink(join(import.meta.dirname, '..', 'node_modules'), join(root, 'node_modules'), 'dir');
	await mkdir(join(root, 'src'), { recursive: true });
	await writeFile(join(root, 'package.json'), JSON.stringify({ name: 'nitro-fixture', type: 'module' }));
	await writeFile(join(root, 'src', 'main.ts'), STUB_CLIENT);
	await writeFile(root + '/stars.config.mjs', "export default { entry: 'src/main.ts', nitro: {} };\n");
	return { root, cleanup: () => rm(root, { recursive: true, force: true }) };
}

describe('NitroBuilder', () => {
	let fixture: { root: string; cleanup(): Promise<void> };

	afterEach(async () => {
		await fixture?.cleanup();
	});

	test('builds a Nitro server that dispatches requests through the entry’s fetch()', async () => {
		fixture = await createNitroFixture();
		const config = await loadStarsConfig({ cwd: fixture.root, env: {} });
		expect(config.build.output.endsWith(join('server', 'index.mjs'))).toBe(true);

		const builder = new NitroBuilder(config);
		const logs: string[] = [];
		builder.on('log', (level, text) => logs.push(`${level}: ${text}`));
		const started = new Promise<void>((resolve) => builder.once('start', resolve));

		const [outcome] = await Promise.all([builder.build(), started]);
		expect(outcome.ok, logs.join('\n')).toBe(true);
		expect(outcome.message).toBeNull();

		// The built preset (`node-server`) starts its own listener as a side effect of being imported — exactly what
		// deploying `.output/server/index.mjs` with plain `node` does — so importing it here, in-process, exercises
		// the exact same server a `node .output/server/index.mjs` deploy would run, without spawning a child process.
		process.env.PORT = '0';
		try {
			await import(pathToFileURL(config.build.output).href);
		} finally {
			delete process.env.PORT;
		}

		const nitroApp = (globalThis as unknown as { __nitro__: Record<string, { fetch: (request: Request) => Promise<Response> }> }).__nitro__
			.default;

		const response = await nitroApp.fetch(new Request('http://localhost/interactions', { method: 'POST', body: '{"type":1}' }));

		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ method: 'POST', url: 'http://localhost/interactions', body: '{"type":1}' });
	});

	test('builds for the preset the host asks for', async () => {
		fixture = await createNitroFixture();
		await writeFile(
			join(fixture.root, 'src', 'main.ts'),
			`export default function start() {\n\treturn client;\n}\n${STUB_CLIENT.replace('export default', 'const client =')}`
		);

		const config = await loadStarsConfig({ cwd: fixture.root, env: {}, nitroPreset: 'cloudflare-module' });
		const outcome = await new NitroBuilder(config).build();
		expect(outcome.ok, outcome.message ?? '').toBe(true);

		const nitro = JSON.parse(await readFile(join(config.build.outDir, 'nitro.json'), 'utf-8')) as { preset: string };
		expect(nitro.preset).toBe('cloudflare-module');
	});

	test('resolves ~/@ aliases via Vite’s tsconfigPaths (see nitro.build/examples/import-alias)', async () => {
		fixture = await createNitroFixture();
		await mkdir(join(fixture.root, 'src', 'lib'), { recursive: true });
		await writeFile(join(fixture.root, 'src', 'lib', 'greeting.ts'), "export const greeting = 'hello from ~/lib';\n");
		// `prepare.test.ts` covers `.stars/tsconfig.json` generating these same `~`/`@`/`~~`/`@@` paths (a project's
		// own tsconfig extends it); written directly here to exercise `NitroBuilder`'s `resolve.tsconfigPaths: true`
		// against a plain path map, independent of that generation step.
		await writeFile(join(fixture.root, 'tsconfig.json'), JSON.stringify({ compilerOptions: { paths: { '~/*': ['./src/*'] } } }));
		await writeFile(
			join(fixture.root, 'src', 'main.ts'),
			`import { greeting } from '~/lib/greeting.js';\nconsole.log(greeting);\n${STUB_CLIENT}`
		);

		const config = await loadStarsConfig({ cwd: fixture.root, env: {} });
		const builder = new NitroBuilder(config);
		const logs: string[] = [];
		builder.on('log', (level, text) => logs.push(`${level}: ${text}`));
		const outcome = await builder.build();

		expect(outcome.ok, `${outcome.message}\n${logs.join('\n')}`).toBe(true);
		expect(outcome.message).toBeNull();
	});

	test('injects the auto imports of the project', async () => {
		fixture = await createNitroFixture();
		await mkdir(join(fixture.root, 'src', 'lib'), { recursive: true });
		await writeFile(join(fixture.root, 'src', 'lib', 'greeting.ts'), "export const greeting: string = 'hello without an import';\n");
		await writeFile(join(fixture.root, 'src', 'main.ts'), 'export default { fetch: () => new Response(greeting) };\n');

		const config = await loadStarsConfig({ cwd: fixture.root, env: {}, nitroPreset: 'standard' });
		const outcome = await new NitroBuilder(config).build();
		expect(outcome.ok, outcome.message ?? '').toBe(true);

		const { default: server } = (await import(pathToFileURL(config.build.output).href)) as {
			default: { fetch(request: Request): Promise<Response> };
		};
		expect(await (await server.fetch(new Request('http://localhost/'))).text()).toBe('hello without an import');
	});

	test('runs the hooks of Nitro and Vite, which change what is built', async () => {
		fixture = await createNitroFixture();
		await writeFile(join(fixture.root, 'src', 'main.ts'), 'export default { fetch: () => new Response(__FROM__) };\n');
		const config = await loadStarsConfig({ cwd: fixture.root, env: {} });

		const hooks = createStarsHooks(config);
		const calls: string[] = [];
		hooks.hook('nitro:config', (options) => {
			calls.push('nitro:config');
			options.preset = 'standard';
		});
		hooks.hook('nitro:init', (nitro: Nitro) => void calls.push(`nitro:init ${nitro.options.preset}`));
		hooks.hook('vite:extendConfig', (options) => {
			calls.push('vite:extendConfig');
			options.define = { __FROM__: '"a hook"' };
		});

		const outcome = await new NitroBuilder(config, hooks).build();
		expect(outcome.ok, outcome.message ?? '').toBe(true);
		expect(calls).toEqual(['nitro:config', 'vite:extendConfig', 'nitro:init standard']);

		const { default: server } = (await import(pathToFileURL(config.build.output).href)) as {
			default: { fetch(request: Request): Promise<Response> };
		};
		expect(await (await server.fetch(new Request('http://localhost/'))).text()).toBe('a hook');
	});

	test('a hook that changes the options in place starts from `stars.config` in every build', async () => {
		fixture = await createNitroFixture();
		const config = await loadStarsConfig({ cwd: fixture.root, env: {} });
		Object.assign(config.experimental.nitro, { runtimeConfig: { nested: { names: ['ours'] } } });
		Object.assign(config.vite, { resolve: { conditions: ['ours'] } });
		const hooks = createStarsHooks(config);
		const seen: unknown[] = [];
		hooks.hook('nitro:config', (options) => {
			const { names } = (options.runtimeConfig as { nested: { names: string[] } }).nested;
			seen.push([...names]);
			names.push('a module');
		});
		hooks.hook('vite:extendConfig', (options) => {
			const { conditions } = options.resolve as { conditions: string[] };
			seen.push([...conditions]);
			conditions.push('a module');
		});

		const builder = new NitroBuilder(config, hooks);
		await builder.build();
		await builder.build();

		expect(seen).toEqual([['ours'], ['ours'], ['ours'], ['ours']]);
	});

	test('reports a failed build instead of throwing', async () => {
		fixture = await createNitroFixture();
		await writeFile(join(fixture.root, 'src', 'main.ts'), 'this is not valid typescript {{{\n');
		const config = await loadStarsConfig({ cwd: fixture.root, env: {} });
		const builder = new NitroBuilder(config);

		const failed = new Promise<void>((resolve) => builder.once('failure', () => resolve()));
		const [outcome] = await Promise.all([builder.build(), failed]);
		expect(outcome.ok).toBe(false);
		expect(outcome.message).toBeTruthy();
	});
});
