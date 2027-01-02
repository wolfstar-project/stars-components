import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Diagnostic } from 'nostics';
import {
	AUTO_ENV_VERSION,
	CONFIG_FILE_NAMES,
	DEFAULT_COMPATIBILITY_VERSION,
	LATEST_COMPATIBILITY_VERSION,
	MODULES_ONLY_VERSION,
	SPLIT_TSCONFIG_VERSION,
	defineConfig,
	discoverConfigFile,
	loadStarsConfig
} from '../../src/index.js';
import { defineConfig as defineLightweightConfig } from '../../src/config.js';
import { createFixture, type Fixture } from './helpers.js';

const PACKAGE_JSON = JSON.stringify({ name: 'bot', version: '1.2.3', main: 'dist/main.js' });

describe('stars.config', () => {
	let fixture: Fixture;

	afterEach(async () => {
		await fixture?.cleanup();
	});

	test('defineConfig returns the configuration untouched', () => {
		const config = { entry: 'src/main.ts' };
		expect(defineConfig(config)).toBe(config);
		expect(defineLightweightConfig).toBe(defineConfig);
	});

	test.each([
		[undefined, null],
		['MY BOT\nCustom banner', ['MY BOT', 'Custom banner']],
		[['MY BOT'], ['MY BOT']],
		[false, false]
	])('resolves dev.banner %j', async (banner, expected) => {
		fixture = await createFixture({ 'src/main.js': '', 'stars.config.mjs': `export default ${JSON.stringify({ dev: { banner } })}` });
		expect((await loadStarsConfig({ cwd: fixture.root, env: {} })).dev.banner).toEqual(expected);
	});

	test('rejects invalid dev.banner values', async () => {
		fixture = await createFixture({ 'src/main.js': '', 'stars.config.mjs': 'export default { dev: { banner: true } }' });
		await expect(loadStarsConfig({ cwd: fixture.root, env: {} })).rejects.toThrow('dev.banner');
	});

	test('discovers stars.config.* in the documented order', async () => {
		fixture = await createFixture({ 'stars.config.js': 'export default {};', 'stars.config.ts': 'export default {};' });
		expect(CONFIG_FILE_NAMES[0]).toBe('stars.config.ts');
		expect(discoverConfigFile(fixture.root)).toBe(join(fixture.root, 'stars.config.ts'));
	});

	test('runs on defaults without a configuration file', async () => {
		fixture = await createFixture({ 'src/main.js': '', 'package.json': '{ "name": "bot" }' });
		const config = await loadStarsConfig({ cwd: fixture.root, env: {} });

		expect(config.configFile).toBeNull();
		expect(config.root).toBe(fixture.root);
		expect(config.entry).toBe(join(fixture.root, 'src', 'main.js'));
		expect(config.build).toEqual({ tool: 'none', outDir: join(fixture.root, 'dist'), tsconfig: null, output: config.entry, configFile: null });
		expect(config.future.compatibilityVersion).toBe(DEFAULT_COMPATIBILITY_VERSION);
		expect(config.future.compatibilityVersion).toBe(6);
		expect(config.warnings).toEqual([]);
		expect(config.dev.watch).toEqual([join(fixture.root, 'src')]);
		expect(config.dev.debounce).toBe(150);
		expect(config.dev.nodeArgs).toEqual(['--enable-source-maps']);
		// Mirrors Vite's/Nuxt's dev servers: a URL is always shown, even with no config and no HTTP_PORT set.
		expect(config.dev.url).toBe('http://localhost:3000');
		expect(config.codegen.i18n).toBeNull();
		// The build tool is 'none' here, and auto imports need the transform of a bundler.
		expect(config.imports.enabled).toBe(false);
		expect(config.imports.dirs).toEqual([join(fixture.root, 'src', 'lib', '**'), join(fixture.root, 'src', 'utils', '**')]);
		expect(config.imports.presets).toEqual(['@wolfstar/http-framework', '@wolfstar/decorators', '@wolfstar/env-utilities']);
		expect(config.imports.dts).toBe(join(fixture.root, '.stars', 'imports.d.ts'));
	});

	test('enables auto imports by default from compatibility version 4 on', async () => {
		// At 3 the `autoImports()` plugin is the project's own to add, so defaulting them on would promise imports
		// that never get injected.
		fixture = await createFixture({
			'src/main.ts': '',
			'tsdown.config.ts': 'export default {};',
			'stars.config.mjs': 'export default { future: { compatibilityVersion: 3 } };'
		});
		expect((await loadStarsConfig({ cwd: fixture.root, env: {} })).imports.enabled).toBe(false);
		await fixture.cleanup();

		fixture = await createFixture({
			'src/main.ts': '',
			'stars.config.mjs': 'export default { future: { compatibilityVersion: 4 } };'
		});
		const config = await loadStarsConfig({ cwd: fixture.root, env: {} });
		expect(config.build.tool).toBe('tsdown');
		expect(config.imports.enabled).toBe(true);
	});

	test('compatibility version 4 builds tsdown from stars.config alone', async () => {
		// No `tsdown.config.*` and no `tsdown` dependency: a TypeScript entry is enough to pick the bundler, and the
		// build carries no configuration file of its own for the builder to load.
		fixture = await createFixture({
			'src/main.ts': '',
			'stars.config.mjs': 'export default { future: { compatibilityVersion: 4 }, tsdown: { minify: true } };'
		});
		const config = await loadStarsConfig({ cwd: fixture.root, env: {} });
		expect(config.build.tool).toBe('tsdown');
		expect(config.build.configFile).toBeNull();
		expect(config.tsdown).toEqual({ minify: true });
	});

	test('pins the supported compatibility versions and the split tsconfig gate', () => {
		expect([DEFAULT_COMPATIBILITY_VERSION, LATEST_COMPATIBILITY_VERSION, SPLIT_TSCONFIG_VERSION]).toEqual([6, 6, 6]);
		expect(AUTO_ENV_VERSION).toBe(5);
	});

	test('accepts compatibility version 7 as an opt-in that is not the default nor the latest', async () => {
		expect(MODULES_ONLY_VERSION).toBe(7);
		fixture = await createFixture({ 'src/main.ts': '', 'stars.config.mjs': 'export default { future: { compatibilityVersion: 7 } };' });
		const config = await loadStarsConfig({ cwd: fixture.root, env: {} });

		expect(config.future.compatibilityVersion).toBe(7);
		expect(config.warnings).toEqual([]);
		// Everything the earlier versions gate on stays on.
		expect(config.build.tool).toBe('tsdown');
		expect(config.build.tsconfig).toBe(join(fixture.root, '.stars', 'tsconfig.app.json'));
	});

	test('splits the tsconfig from compatibility version 6, and keeps one file below it', async () => {
		const files = { 'src/main.ts': '', 'src/tsconfig.json': '{}' };
		const load = async (future: string, extra = '') => {
			fixture = await createFixture({ ...files, 'stars.config.mjs': `export default { ${future}${extra} };` });
			const config = await loadStarsConfig({ cwd: fixture.root, env: {} });
			const root = fixture.root;
			await fixture.cleanup();
			return { config, app: join(root, '.stars', 'tsconfig.app.json'), node: join(root, '.stars', 'tsconfig.node.json'), root };
		};

		const six = await load('');
		expect(six.config.build.tsconfig).toBe(six.app);
		expect(six.config.dev.typecheck.projects).toEqual([six.app, six.node]);

		const five = await load('future: { compatibilityVersion: 5 }');
		expect(five.config.build.tsconfig).toBe(join(five.root, 'src', 'tsconfig.json'));
		expect(five.config.dev.typecheck.projects).toEqual([join(five.root, 'src', 'tsconfig.json')]);

		const explicit = await load('', "dev: { typecheck: { tsconfig: 'src/tsconfig.json' } }");
		expect(explicit.config.dev.typecheck.projects).toEqual([join(explicit.root, 'src', 'tsconfig.json')]);

		// The branch most projects hit: the dev checker watches the app project, `stars typecheck` runs both.
		const enabled = await load('', 'dev: { typecheck: true }');
		expect(enabled.config.dev.typecheck).toEqual({ enabled: true, tsconfig: enabled.app, projects: [enabled.app, enabled.node], checker: 'tsc' });

		// A `tsc` project keeps its own tsconfig for the bot, and still gets the node config.
		const tsc = await load('', "build: { tool: 'tsc' }, dev: { typecheck: true }");
		expect(tsc.config.dev.typecheck.tsconfig).toBe(join(tsc.root, 'src', 'tsconfig.json'));
		expect(tsc.config.dev.typecheck.projects).toEqual([join(tsc.root, 'src', 'tsconfig.json'), tsc.node]);

		// `none` (JavaScript) with no tsconfig of its own: only the node config is left.
		fixture = await createFixture({ 'src/main.js': '', 'stars.none.mjs': "export default { build: { tool: 'none' } };" });
		const none = await loadStarsConfig({ cwd: fixture.root, configFile: 'stars.none.mjs', env: {} });
		expect(none.dev.typecheck.projects).toEqual([join(fixture.root, '.stars', 'tsconfig.node.json')]);
	});

	test('accepts compatibility version 5 explicitly', async () => {
		fixture = await createFixture({ 'src/main.ts': '', 'stars.config.mjs': 'export default { future: { compatibilityVersion: 5 } };' });
		const config = await loadStarsConfig({ cwd: fixture.root, env: {} });
		expect(config.future.compatibilityVersion).toBe(5);
		expect(config.build.tool).toBe('tsdown');
		expect(config.build.configFile).toBeNull();
		expect(config.imports.enabled).toBe(true);
		expect(config.warnings).toEqual([]);
	});

	test('warns that compatibility version 3 is end-of-life', async () => {
		fixture = await createFixture({
			'src/main.ts': '',
			'tsdown.config.ts': 'export default {};',
			'stars.config.mjs': 'export default { future: { compatibilityVersion: 3 } };'
		});
		const config = await loadStarsConfig({ cwd: fixture.root, env: {} });
		expect(config.future.compatibilityVersion).toBe(3);
		expect(config.warnings.map((warning) => warning.code)).toEqual(['COMPATIBILITY_VERSION_EOL']);
		expect(config.warnings[0]!.fix).toContain('compatibilityVersion');
	});

	test('keeps a tsdown.config.* authoritative at compatibility version 3', async () => {
		fixture = await createFixture({
			'src/main.ts': '',
			'tsdown.config.ts': 'export default {};',
			'stars.config.mjs': 'export default { future: { compatibilityVersion: 3 } };'
		});
		const config = await loadStarsConfig({ cwd: fixture.root, env: {} });
		expect(config.build.tool).toBe('tsdown');
		expect(config.build.configFile).toBe(join(fixture.root, 'tsdown.config.ts'));
	});

	test('resolves the tsconfig for a tsdown build, not just a tsc one', async () => {
		// `tsdown` only looks next to the project root, so the `src/tsconfig.json` layout needs resolving here.
		fixture = await createFixture({
			'src/main.ts': '',
			'src/tsconfig.json': '{}',
			'stars.config.mjs': 'export default { future: { compatibilityVersion: 4 } };'
		});
		expect((await loadStarsConfig({ cwd: fixture.root, env: {} })).build.tsconfig).toBe(join(fixture.root, 'src', 'tsconfig.json'));
		await fixture.cleanup();

		// Unlike `tsc`, a `tsdown` build without one is fine: it simply gets no tsconfig.
		fixture = await createFixture({ 'src/main.ts': '', 'stars.config.mjs': 'export default { future: { compatibilityVersion: 4 } };' });
		expect((await loadStarsConfig({ cwd: fixture.root, env: {} })).build.tsconfig).toBeNull();
	});

	test('detects tsdown from a `tsdown` block alone', async () => {
		fixture = await createFixture({
			'src/main.ts': '',
			'stars.config.mjs': "export default { tsdown: { target: 'node22' } };"
		});
		expect((await loadStarsConfig({ cwd: fixture.root, env: {} })).build.tool).toBe('tsdown');
	});

	test('honours an explicit `imports` configuration', async () => {
		fixture = await createFixture({
			'src/main.ts': '',
			'tsdown.config.ts': 'export default {};',
			'stars.config.mjs':
				"export default { future: { compatibilityVersion: 3 }, imports: { dirs: ['src/shared'], presets: [], exclude: ['container'], dts: 'types/imports.d.ts' } };"
		});
		const config = await loadStarsConfig({ cwd: fixture.root, env: {} });
		expect(config.imports).toEqual({
			enabled: false,
			dirs: [join(fixture.root, 'src', 'shared')],
			presets: [],
			exclude: ['container'],
			dts: join(fixture.root, 'types', 'imports.d.ts')
		});
	});

	test('resolves dev.typecheck, dev.tunnel and dev.logFile', async () => {
		fixture = await createFixture({
			'src/main.ts': '',
			'tsconfig.json': '{}',
			'stars.config.mjs':
				"export default { build: { tool: 'tsc' }, dev: { typecheck: true, tunnel: { url: 'https://bot.example.com', path: '/interactions', updateEndpoint: true } } };"
		});

		const config = await loadStarsConfig({ cwd: fixture.root, env: {} });
		expect(config.dev.typecheck).toEqual({
			enabled: true,
			tsconfig: join(fixture.root, 'tsconfig.json'),
			projects: [join(fixture.root, 'tsconfig.json'), join(fixture.root, '.stars', 'tsconfig.node.json')],
			checker: 'tsc'
		});
		expect(config.dev.tunnel).toEqual({ mode: 'url', url: 'https://bot.example.com', path: '/interactions', updateEndpoint: true });
		expect(config.dev.logFile).toBe(join(fixture.root, '.stars', 'dev.log'));
	});

	test('defaults dev.typecheck and dev.tunnel off, and dev.logFile can be disabled', async () => {
		fixture = await createFixture({ 'src/main.js': '', 'stars.config.mjs': 'export default { dev: { tunnel: true, logFile: false } };' });
		const config = await loadStarsConfig({ cwd: fixture.root, env: {} });

		expect(config.dev.typecheck).toEqual({
			enabled: false,
			tsconfig: null,
			projects: [join(fixture.root, '.stars', 'tsconfig.node.json')],
			checker: 'tsc'
		});
		expect(config.dev.tunnel).toEqual({ mode: 'quick', provider: 'cloudflared', domain: null, path: '/', updateEndpoint: false });
		expect(config.dev.logFile).toBeNull();
	});

	test('resolves the ngrok tunnel provider and its reserved domain', async () => {
		fixture = await createFixture({
			'src/main.js': '',
			'stars.config.mjs': "export default { dev: { tunnel: { provider: 'ngrok', domain: 'bot.ngrok.app', path: '/interactions' } } };"
		});
		const config = await loadStarsConfig({ cwd: fixture.root, env: {} });

		expect(config.dev.tunnel).toEqual({
			mode: 'quick',
			provider: 'ngrok',
			domain: 'bot.ngrok.app',
			path: '/interactions',
			updateEndpoint: false
		});
	});

	test('defaults the dev UI options: auto layout, every channel, no trace, prompt before refreshing commands', async () => {
		fixture = await createFixture({ 'src/main.js': '' });
		const { dev } = await loadStarsConfig({ cwd: fixture.root, env: {} });

		expect(dev.layout).toBe('auto');
		expect(dev.mouse).toBe(true);
		expect(dev.logs).toEqual({ channels: null, levels: ['error', 'warn', 'info', 'debug'], dir: null, keep: 10 });
		expect(dev.commands).toEqual({ refresh: 'prompt' });
		expect(dev.hmr).toBe(true);
	});

	test('resolves dev.layout, dev.logs, dev.commands and dev.hmr', async () => {
		fixture = await createFixture({
			'src/main.js': '',
			'stars.config.mjs':
				"export default { dev: { layout: 'panel', mouse: false, hmr: false, commands: { refresh: 'auto' }, logs: { channels: ['bot', 'hmr'], levels: ['error', 'trace'], dir: 'logs', keep: 3 } } };"
		});
		const { dev } = await loadStarsConfig({ cwd: fixture.root, env: {} });

		expect(dev.layout).toBe('panel');
		expect(dev.mouse).toBe(false);
		expect(dev.hmr).toBe(false);
		expect(dev.commands).toEqual({ refresh: 'auto' });
		expect(dev.logs).toEqual({ channels: ['bot', 'hmr'], levels: ['error', 'trace'], dir: join(fixture.root, 'logs'), keep: 3 });
	});

	test('dev.logs.dir can be switched off, and dev.logs.keep accepts 1', async () => {
		fixture = await createFixture({ 'src/main.js': '', 'stars.config.mjs': 'export default { dev: { logs: { dir: false, keep: 1 } } };' });
		const { dev } = await loadStarsConfig({ cwd: fixture.root, env: {} });
		expect(dev.logs).toMatchObject({ dir: null, keep: 1 });
	});

	test('picks the type checker: golar when the project depends on it, otherwise tsc', async () => {
		fixture = await createFixture({
			'src/main.ts': '',
			'tsconfig.json': '{}',
			'package.json': JSON.stringify({ name: 'bot', devDependencies: { golar: '^0.1.10' } }),
			'stars.config.mjs': "export default { build: { tool: 'tsc' }, dev: { typecheck: true } };"
		});
		expect((await loadStarsConfig({ cwd: fixture.root, env: {} })).dev.typecheck.checker).toBe('golar');
		await fixture.cleanup();

		// An explicit checker always wins over the detection. A fresh fixture avoids the config loader's module cache.
		fixture = await createFixture({
			'src/main.ts': '',
			'tsconfig.json': '{}',
			'package.json': JSON.stringify({ name: 'bot', devDependencies: { golar: '^0.1.10' } }),
			'stars.config.mjs': "export default { build: { tool: 'tsc' }, dev: { typecheck: { checker: 'tsz' } } };"
		});
		expect((await loadStarsConfig({ cwd: fixture.root, env: {} })).dev.typecheck.checker).toBe('tsz');
	});

	test('defaults every experimental flag to false', async () => {
		fixture = await createFixture({ 'src/main.js': '', 'package.json': '{ "name": "bot" }' });
		expect((await loadStarsConfig({ cwd: fixture.root, env: {} })).experimental).toEqual({
			enableVite: false,
			enableExternalVite: false,
			enableNitro: false,
			nitro: { preset: null }
		});
	});

	test('detects vite as the build tool only once `experimental.enableVite` is on', async () => {
		fixture = await createFixture({ 'src/main.ts': '', 'tsconfig.json': '{}', 'vite.config.ts': 'export default {};' });
		// Without the flag a vite.config.* belongs to something else in the project and must not take the default build over.
		expect((await loadStarsConfig({ cwd: fixture.root, env: {} })).build.tool).toBe('tsdown');
		await fixture.cleanup();

		fixture = await createFixture({
			'src/main.ts': '',
			'tsconfig.json': '{}',
			'vite.config.ts': 'export default {};',
			'stars.config.mjs': 'export default { experimental: { enableVite: true } };'
		});
		const config = await loadStarsConfig({ cwd: fixture.root, env: {} });
		expect(config.build.tool).toBe('vite');
		expect(config.experimental.enableVite).toBe(true);
	});

	test('enableNitro outputs to .output/server/index.mjs and needs enableVite', async () => {
		fixture = await createFixture({
			'src/main.ts': '',
			'tsconfig.json': '{}',
			'stars.config.mjs': "export default { experimental: { enableVite: true, enableNitro: true, nitro: { preset: 'cloudflare-module' } } };"
		});
		const config = await loadStarsConfig({ cwd: fixture.root, env: {} });
		expect(config.build.outDir).toBe(join(fixture.root, '.output'));
		expect(config.build.output).toBe(join(fixture.root, '.output', 'server', 'index.mjs'));
		expect(config.experimental.nitro.preset).toBe('cloudflare-module');
	});

	test('a top-level `nitro` turns on the Nitro build, and Vite with it', async () => {
		fixture = await createFixture({
			'src/main.ts': '',
			'tsconfig.json': '{}',
			'stars.config.mjs': "export default { nitro: { routeRules: { '/api/**': { cors: true } } } };"
		});
		const config = await loadStarsConfig({ cwd: fixture.root, env: {} });
		expect(config.experimental).toEqual({
			enableVite: true,
			enableExternalVite: false,
			enableNitro: true,
			nitro: { preset: null, routeRules: { '/api/**': { cors: true } } }
		});
		expect(config.build.tool).toBe('vite');
		expect(config.build.output).toBe(join(fixture.root, '.output', 'server', 'index.mjs'));
	});

	test('resolves the Nitro preset from the host, then the environment, then the configuration', async () => {
		fixture = await createFixture({
			'src/main.ts': '',
			'tsconfig.json': '{}',
			'stars.config.mjs': "export default { nitro: { preset: 'bun' } };"
		});
		const preset = async (env: NodeJS.ProcessEnv, nitroPreset?: string) =>
			(await loadStarsConfig({ cwd: fixture.root, env, nitroPreset })).experimental.nitro.preset;

		expect(await preset({})).toBe('bun');
		expect(await preset({ NITRO_PRESET: '', SERVER_PRESET: '' })).toBe('bun');
		expect(await preset({ SERVER_PRESET: 'vercel' })).toBe('vercel');
		expect(await preset({ SERVER_PRESET: 'vercel', NITRO_PRESET: 'netlify' })).toBe('netlify');
		expect(await preset({ NITRO_PRESET: 'netlify' }, 'cloudflare-module')).toBe('cloudflare-module');
	});

	test('passes `vite`/`tsdown` through as plain objects', async () => {
		fixture = await createFixture({
			'src/main.ts': '',
			'tsdown.config.ts': 'export default {};',
			'stars.config.mjs': 'export default { future: { compatibilityVersion: 3 }, tsdown: { minify: true } };'
		});
		expect((await loadStarsConfig({ cwd: fixture.root, env: {} })).tsdown).toEqual({ minify: true });
		await fixture.cleanup();

		fixture = await createFixture({
			'src/main.ts': '',
			'tsconfig.json': '{}',
			'vite.config.ts': 'export default {};',
			'stars.config.mjs': "export default { experimental: { enableVite: true }, vite: { define: { FOO: '1' } } };"
		});
		expect((await loadStarsConfig({ cwd: fixture.root, env: {} })).vite).toEqual({ define: { FOO: '1' } });
	});

	test('disables auto imports with `imports: false`', async () => {
		fixture = await createFixture({
			'src/main.ts': '',
			'tsdown.config.ts': 'export default {};',
			'stars.config.mjs': 'export default { future: { compatibilityVersion: 3 }, imports: false };'
		});
		expect((await loadStarsConfig({ cwd: fixture.root, env: {} })).imports.enabled).toBe(false);
	});

	test('loads a TypeScript configuration file that uses defineConfig', async () => {
		fixture = await createFixture({ 'src/main.ts': '', 'tsconfig.json': '{}', 'package.json': PACKAGE_JSON });
		const configModule = pathToFileURL(join(import.meta.dirname, '..', '..', 'src', 'config.ts')).href;
		await fixture.write(
			'stars.config.ts',
			`import { defineConfig } from '${configModule}';\nexport default defineConfig({ build: { tool: 'tsc' }, dev: { debounce: 10, env: { HTTP_PORT: '4000' } } });`
		);

		const config = await loadStarsConfig({ cwd: fixture.root, env: {} });
		expect(config.configFile).toBe(join(fixture.root, 'stars.config.ts'));
		expect(config.build.tool).toBe('tsc');
		expect(config.build.tsconfig).toBe(join(fixture.root, 'tsconfig.json'));
		expect(config.build.output).toBe(join(fixture.root, 'dist', 'main.js'));
		expect(config.dev.debounce).toBe(10);
		expect(config.dev.url).toBe('http://localhost:4000');
		expect(config.packageJson?.name).toBe('bot');
	});

	test('resolves paths relative to the configuration file, not the working directory', async () => {
		fixture = await createFixture({
			'app/src/main.js': '',
			'config/stars.config.mjs': "export default { root: '../app', dev: { watch: ['src', 'assets'] } };"
		});

		const config = await loadStarsConfig({ cwd: fixture.root, configFile: 'config/stars.config.mjs', env: {} });
		expect(config.root).toBe(join(fixture.root, 'app'));
		expect(config.entry).toBe(join(fixture.root, 'app', 'src', 'main.js'));
		expect(config.dev.watch).toEqual([join(fixture.root, 'app', 'src'), join(fixture.root, 'app', 'assets')]);
	});

	test('falls back to HTTP_PORT (or PORT) from .env.local or .env when nothing else sets it', async () => {
		fixture = await createFixture({ 'src/main.js': '', '.env': 'DISCORD_TOKEN=x\nHTTP_PORT=4100\n' });
		expect((await loadStarsConfig({ cwd: fixture.root, env: {} })).dev.url).toBe('http://localhost:4100');
		await fixture.cleanup();

		fixture = await createFixture({ 'src/main.js': '', '.env': 'PORT=4200\n' });
		expect((await loadStarsConfig({ cwd: fixture.root, env: {} })).dev.url).toBe('http://localhost:4200');
		await fixture.cleanup();

		// .env.local takes priority over .env, matching dotenv's own precedence.
		fixture = await createFixture({ 'src/main.js': '', '.env': 'HTTP_PORT=4200\n', '.env.local': 'HTTP_PORT=4300\n' });
		expect((await loadStarsConfig({ cwd: fixture.root, env: {} })).dev.url).toBe('http://localhost:4300');

		// An explicit HTTP_PORT (env var or `dev.env`) still wins over the .env file.
		expect((await loadStarsConfig({ cwd: fixture.root, env: { HTTP_PORT: '4400' } })).dev.url).toBe('http://localhost:4400');
	});

	test('reads development env layers from src and root with Nuxt-style precedence', async () => {
		fixture = await createFixture({
			'src/main.js': '',
			'src/.env.development.local': 'HTTP_PORT=4500\nSOURCE_ONLY=yes\n',
			'.env.development.local': 'HTTP_PORT=4501\nROOT_ONLY=yes\n',
			'src/.env': 'HTTP_PORT=4502\n'
		});

		const config = await loadStarsConfig({ cwd: fixture.root, env: { NODE_ENV: 'development' } });
		expect(config.dev.url).toBe('http://localhost:4500');
	});

	test('detects tsdown from the configuration file or the dependencies', async () => {
		fixture = await createFixture({
			'src/main.ts': '',
			'tsdown.config.ts': 'export default {};',
			'stars.config.mjs': 'export default { future: { compatibilityVersion: 3 } };'
		});
		expect((await loadStarsConfig({ cwd: fixture.root, env: {} })).build.tool).toBe('tsdown');
		await fixture.cleanup();

		fixture = await createFixture({ 'src/main.ts': '', 'package.json': JSON.stringify({ devDependencies: { tsdown: '^0.22.0' } }) });
		const config = await loadStarsConfig({ cwd: fixture.root, env: {} });
		expect(config.build.tool).toBe('tsdown');
		expect(config.build.output).toBe(join(fixture.root, 'dist', 'main.js'));
	});

	test('maps .mts entries to .mjs outputs when package.json has no main', async () => {
		fixture = await createFixture({ 'src/main.mts': '', 'tsconfig.json': '{}', 'stars.config.mjs': "export default { entry: 'src/main.mts' };" });
		const config = await loadStarsConfig({ cwd: fixture.root, env: {} });
		expect(config.build.tool).toBe('tsdown');
		expect(config.build.output).toBe(join(fixture.root, 'dist', 'main.mjs'));
	});

	test('auto-detects i18n codegen from the locales directory', async () => {
		fixture = await createFixture({ 'src/main.js': '', 'src/locales/en-US/commands/shared.json': '{}' });
		const config = await loadStarsConfig({ cwd: fixture.root, env: {} });
		expect(config.codegen.i18n).toEqual({
			locales: join(fixture.root, 'src', 'locales', 'en-US'),
			output: join(fixture.root, 'src', '@types', 'i18next.d.ts')
		});

		await fixture.write('stars.config.mjs', 'export default { codegen: { i18n: false } };');
		expect((await loadStarsConfig({ cwd: fixture.root, env: {} })).codegen.i18n).toBeNull();
	});

	describe('codegen.commands', () => {
		async function resolveCommands(content?: string) {
			fixture = await createFixture({ 'src/main.js': '', ...(content ? { 'stars.config.mjs': content } : {}) });
			return (await loadStarsConfig({ cwd: fixture.root, env: {} })).codegen.commands;
		}

		test('is off unless enabled', async () => {
			expect(await resolveCommands()).toBeNull();
			expect(await resolveCommands('export default { codegen: { commands: false } };')).toBeNull();
		});

		test('defaults its output when enabled', async () => {
			expect(await resolveCommands('export default { codegen: { commands: true } };')).toEqual({
				output: join(fixture.root, 'src', '@types', 'commands.d.ts')
			});
		});

		test('takes a custom output relative to the root', async () => {
			expect(await resolveCommands("export default { codegen: { commands: { output: 'types/commands.d.ts' } } };")).toEqual({
				output: join(fixture.root, 'types', 'commands.d.ts')
			});
		});
	});

	describe('validation', () => {
		async function expectConfigError(content: string, files: Record<string, string> = { 'src/main.js': '' }) {
			fixture = await createFixture({ ...files, 'stars.config.mjs': content });
			const error = await loadStarsConfig({ cwd: fixture.root, env: {} }).then(
				() => null,
				(caught: unknown) => caught
			);
			expect(error).toBeInstanceOf(Diagnostic);
			expect((error as Diagnostic).sources).toEqual([join(fixture.root, 'stars.config.mjs')]);
			expect((error as Diagnostic).fix).toBeTruthy();
			await fixture.cleanup();
			return error as Diagnostic;
		}

		test('rejects a missing --config file', async () => {
			fixture = await createFixture();
			await expect(loadStarsConfig({ cwd: fixture.root, configFile: 'nope.ts' })).rejects.toMatchObject({ code: 'CONFIG_NOT_FOUND' });
		});

		test('rejects a file that does not export an object', async () => {
			const error = await expectConfigError('export default 42;');
			expect(error.code).toBe('CONFIG_NOT_OBJECT');
		});

		test('reports syntax errors with the file', async () => {
			const error = await expectConfigError('export default {');
			expect(error.code).toBe('CONFIG_LOAD_FAILED');
		});

		test('rejects unknown options with the known ones in the fix', async () => {
			const error = await expectConfigError("export default { dev: { watchh: ['src'] } };");
			expect(error.code).toBe('UNKNOWN_OPTION');
			expect(error.message).toContain('dev.watchh');
			expect(error.fix).toContain('watch');
		});

		test('rejects wrong types with the option path', async () => {
			const error = await expectConfigError("export default { dev: { debounce: 'fast' } };");
			expect(error.code).toBe('INVALID_TYPE');
			expect(error.message).toContain('dev.debounce');
			expect(error.message).toContain('"fast"');
		});

		test('rejects a root that does not exist', async () => {
			const error = await expectConfigError("export default { root: 'nope' };");
			expect(error.code).toBe('ROOT_NOT_FOUND');
		});

		test('rejects a malformed package.json', async () => {
			const error = await expectConfigError('export default {};', { 'src/main.js': '', 'package.json': '{ invalid json' });
			expect(error.code).toBe('PACKAGE_JSON_INVALID');
		});

		test('rejects a codegen.i18n.locales directory that does not exist', async () => {
			const error = await expectConfigError("export default { codegen: { i18n: { locales: 'nope' } } };");
			expect(error.code).toBe('LOCALES_NOT_FOUND');
		});

		test('rejects a codegen.commands that is neither a boolean nor an object', async () => {
			const error = await expectConfigError("export default { codegen: { commands: 'yes' } };");
			expect(error.message).toContain('codegen.commands');
			const output = await expectConfigError('export default { codegen: { commands: { output: 3 } } };');
			expect(output.message).toContain('codegen.commands.output');
			const unknown = await expectConfigError('export default { codegen: { commands: { nope: true } } };');
			expect(unknown.message).toContain('codegen.commands');
		});

		test('rejects a missing entry', async () => {
			const error = await expectConfigError("export default { entry: 'src/nope.ts' };");
			expect(error.code).toBe('ENTRY_NOT_FOUND');
			expect((await expectConfigError('export default {};', {})).code).toBe('ENTRY_DEFAULT_NOT_FOUND');
		});

		test('rejects build.tool none for TypeScript entries and unknown tools', async () => {
			expect((await expectConfigError("export default { build: { tool: 'none' } };", { 'src/main.ts': '' })).code).toBe('BUILD_TOOL_REQUIRED');
			expect((await expectConfigError("export default { build: { tool: 'webpack' } };")).code).toBe('INVALID_BUILD_TOOL');
		});

		test('rejects tsc without a tsconfig', async () => {
			expect((await expectConfigError("export default { build: { tool: 'tsc' } };", { 'src/main.ts': '' })).code).toBe('TSCONFIG_NOT_FOUND');
		});

		test('rejects invalid urls', async () => {
			expect((await expectConfigError("export default { dev: { url: 'localhost' } };")).code).toBe('INVALID_URL');
		});

		test('rejects unknown dev UI choices and options', async () => {
			const layout = await expectConfigError("export default { dev: { layout: 'grid' } };");
			expect(layout.code).toBe('INVALID_CHOICE');
			expect(layout.message).toContain('dev.layout');
			expect(layout.fix).toContain("'dashboard'");
			expect((await expectConfigError("export default { dev: { commands: { refresh: 'always' } } };")).code).toBe('INVALID_CHOICE');
			expect((await expectConfigError("export default { dev: { logs: { levels: ['verbose'] } } };")).message).toContain('dev.logs.levels[0]');
			expect((await expectConfigError("export default { dev: { logs: { channel: ['bot'] } } };")).code).toBe('UNKNOWN_OPTION');
			expect((await expectConfigError('export default { dev: { logs: true } };')).code).toBe('INVALID_TYPE');
			// `keep` counts files, the current run included.
			for (const keep of ['2.5', '0', '-1', "'3'"]) {
				const error = await expectConfigError(`export default { dev: { logs: { dir: 'logs', keep: ${keep} } } };`);
				expect(error.code, keep).toBe('INVALID_TYPE');
				expect(error.message, keep).toContain('dev.logs.keep');
			}
			expect((await expectConfigError('export default { dev: { commands: { deploy: true } } };')).code).toBe('UNKNOWN_OPTION');
		});

		test('rejects a tunnel URL that is not https', async () => {
			expect((await expectConfigError("export default { dev: { tunnel: 'http://bot.example.com' } };")).code).toBe('TUNNEL_URL_NOT_HTTPS');
			expect((await expectConfigError("export default { dev: { tunnel: 'nope' } };")).code).toBe('INVALID_URL');
		});

		test('rejects an unknown tunnel provider', async () => {
			const error = await expectConfigError("export default { dev: { tunnel: { provider: 'localtunnel' } } };");
			expect(error.code).toBe('INVALID_CHOICE');
			expect(error.fix).toContain("'ngrok'");
		});

		test('rejects tunnel options that do not fit together', async () => {
			const withUrl = await expectConfigError("export default { dev: { tunnel: { url: 'https://bot.example.com', provider: 'ngrok' } } };");
			expect(withUrl.code).toBe('TUNNEL_OPTION_CONFLICT');
			expect(withUrl.message).toContain('dev.tunnel.provider');

			expect(
				(await expectConfigError("export default { dev: { tunnel: { url: 'https://bot.example.com', domain: 'a.ngrok.app' } } };")).code
			).toBe('TUNNEL_OPTION_CONFLICT');

			const cloudflared = await expectConfigError("export default { dev: { tunnel: { domain: 'a.ngrok.app' } } };");
			expect(cloudflared.code).toBe('TUNNEL_OPTION_CONFLICT');
			expect(cloudflared.fix).toContain("'ngrok'");

			expect((await expectConfigError("export default { dev: { tunnel: { provider: 'cloudflared', domain: 'a.ngrok.app' } } };")).code).toBe(
				'TUNNEL_OPTION_CONFLICT'
			);
			expect((await expectConfigError('export default { dev: { tunnel: { provider: 1 } } };')).code).toBe('INVALID_TYPE');
		});

		test('rejects `build.tool: vite` without the experiment, and unknown experiments', async () => {
			const error = await expectConfigError("export default { build: { tool: 'vite' } };");
			expect(error.code).toBe('EXPERIMENTAL_BUILD_TOOL');
			expect(error.fix).toContain('experimental.enableVite');

			expect((await expectConfigError('export default { experimental: { enableTurbo: true } };')).code).toBe('UNKNOWN_OPTION');
			expect((await expectConfigError("export default { experimental: { enableVite: 'yes' } };")).code).toBe('INVALID_TYPE');
		});

		test('rejects `enableExternalVite`/`enableNitro`/`nitro` without their prerequisite', async () => {
			expect((await expectConfigError('export default { experimental: { enableExternalVite: true } };')).message).toContain(
				'experimental.enableExternalVite'
			);
			expect((await expectConfigError('export default { experimental: { enableNitro: true } };')).message).toContain(
				'experimental.enableNitro'
			);
			expect((await expectConfigError("export default { experimental: { enableVite: true, nitro: { preset: 'bun' } } };")).message).toContain(
				'experimental.nitro'
			);
		});

		test('rejects a `nitro` that is no object, or written in both places', async () => {
			expect((await expectConfigError("export default { nitro: 'bun' };")).code).toBe('INVALID_TYPE');
			const error = await expectConfigError('export default { nitro: {}, experimental: { enableVite: true, enableNitro: true, nitro: {} } };');
			expect(error.code).toBe('NITRO_CONFIG_DUPLICATED');
		});

		test('reads `cloudflare`, which needs Nitro', async () => {
			const load = async (content: string) => {
				fixture = await createFixture({ 'src/main.js': '', 'stars.config.mjs': content });
				const { cloudflare } = await loadStarsConfig({ cwd: fixture.root, env: {} });
				await fixture.cleanup();
				return cloudflare;
			};
			expect(await load('export default { nitro: {} };')).toEqual({ durableObject: false, hyperdrive: {} });
			expect(await load("export default { nitro: {}, cloudflare: { durableObject: true, hyperdrive: { DATABASE_URL: 'id' } } };")).toEqual({
				durableObject: true,
				hyperdrive: { DATABASE_URL: 'id' }
			});

			expect((await expectConfigError('export default { cloudflare: {} };')).code).toBe('CLOUDFLARE_OPTIONS_REQUIRE_NITRO');
			expect((await expectConfigError('export default { nitro: {}, cloudflare: { durableObjects: true } };')).code).toBe('UNKNOWN_OPTION');
			expect((await expectConfigError('export default { nitro: {}, cloudflare: { hyperdrive: { DATABASE_URL: 1 } } };')).code).toBe(
				'INVALID_TYPE'
			);
		});

		test('rejects an unknown compatibility version and unknown `future` options', async () => {
			const error = await expectConfigError('export default { future: { compatibilityVersion: 8 } };');
			expect(error.code).toBe('INVALID_COMPATIBILITY_VERSION');
			expect(error.message).toContain('8');
			expect(error.fix).toContain('6');

			expect((await expectConfigError("export default { future: { compatibilityVersion: '4' } };")).code).toBe('INVALID_COMPATIBILITY_VERSION');
			expect((await expectConfigError('export default { future: { compatVersion: 4 } };')).code).toBe('UNKNOWN_OPTION');
			expect((await expectConfigError('export default { future: 4 };')).code).toBe('INVALID_TYPE');
		});

		test('rejects a tsdown.config.* at compatibility version 4', async () => {
			const error = await expectConfigError('export default { future: { compatibilityVersion: 4 } };', {
				'src/main.ts': '',
				'tsdown.config.ts': 'export default {};'
			});
			expect(error.code).toBe('TSDOWN_CONFIG_FILE_UNSUPPORTED');
			expect(error.message).toContain('tsdown');
			expect(error.fix).toContain('compatibilityVersion');

			// `tsdown` reads `package.json#tsdown` as well, so that counts as a configuration file too.
			expect(
				(
					await expectConfigError('export default { future: { compatibilityVersion: 4 } };', {
						'src/main.ts': '',
						'package.json': JSON.stringify({ name: 'bot', tsdown: { minify: true } })
					})
				).code
			).toBe('TSDOWN_CONFIG_FILE_UNSUPPORTED');
		});

		test('rejects `tsdown`/`vite` options that do not match the build tool', async () => {
			const tsdown = await expectConfigError("export default { build: { tool: 'none' }, tsdown: { minify: true } };");
			expect(tsdown.code).toBe('TSDOWN_OPTIONS_REQUIRE_TSDOWN');

			const vite = await expectConfigError('export default { future: { compatibilityVersion: 3 }, vite: { define: {} } };', {
				'src/main.ts': '',
				'tsdown.config.ts': 'export default {};'
			});
			expect(vite.code).toBe('VITE_OPTIONS_REQUIRE_VITE');
		});

		test('rejects an unknown type checker', async () => {
			const error = await expectConfigError("export default { dev: { typecheck: { checker: 'tsgo' } } };");
			expect(error.code).toBe('INVALID_TYPECHECKER');
			expect(error.message).toContain('tsgo');
			expect(error.fix).toContain('golar');
		});

		test('rejects a typecheck tsconfig that does not exist', async () => {
			const error = await expectConfigError("export default { dev: { typecheck: { tsconfig: 'nope.json' } } };");
			expect(error.code).toBe('TSCONFIG_EXPLICIT_NOT_FOUND');
			expect(error.fix).toContain('dev.typecheck.tsconfig');
		});

		test('rejects `imports: true` and `imports.enabled: true` without a bundler', async () => {
			expect((await expectConfigError('export default { imports: true };')).code).toBe('IMPORTS_REQUIRE_TSDOWN');
			expect((await expectConfigError('export default { imports: { enabled: true } };')).code).toBe('IMPORTS_REQUIRE_TSDOWN');
			expect(
				(await expectConfigError('export default { imports: true, experimental: { enableVite: true, enableExternalVite: true } };')).code
			).toBe('IMPORTS_REQUIRE_TSDOWN');
		});

		test('rejects an invalid `imports` value', async () => {
			expect((await expectConfigError('export default { imports: 42 };')).code).toBe('INVALID_TYPE');
			expect((await expectConfigError("export default { imports: { enabled: 'yes' } };")).code).toBe('INVALID_TYPE');
			expect((await expectConfigError('export default { imports: { dirss: [] } };')).code).toBe('UNKNOWN_OPTION');
		});
	});
});
