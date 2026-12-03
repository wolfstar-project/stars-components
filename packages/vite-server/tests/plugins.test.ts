import type { ResolvedStarsConfig } from '@wolfstar/schema';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import {
	envModuleSource,
	findUnlistedPlugins,
	modulesModuleSource,
	pluginRegistrations,
	REGISTER_PLUGIN_SOURCE,
	STARS_ENV_MODULE,
	STARS_MODULES_MODULE
} from '../src/plugins.js';

interface RegistrationPlugin {
	transform(code: string, id: string): { code: string } | null;
	resolveId(id: string): string | null;
	load(id: string): string | null;
}

let workspace: string;

beforeEach(async () => {
	workspace = await mkdtemp(join(tmpdir(), 'vite-server-plugins-'));
});

afterEach(async () => {
	await rm(workspace, { recursive: true, force: true });
});

async function write(files: Record<string, string>): Promise<void> {
	for (const [path, content] of Object.entries(files)) {
		const file = join(workspace, path);
		await mkdir(dirname(file), { recursive: true });
		await writeFile(file, content);
	}
}

function installed(name: string, packageJson: Record<string, unknown>, at = 'app'): Record<string, string> {
	return { [`${at}/node_modules/${name}/package.json`]: JSON.stringify({ name, ...packageJson }) };
}

/** The `/register` imports the plugin prepends to the application entry. */
function registrations(): string[] {
	const root = join(workspace, 'app');
	const entry = join(root, 'src/main.ts');
	const plugin = pluginRegistrations({ root, entry } as unknown as ResolvedStarsConfig) as RegistrationPlugin;
	const result = plugin.transform('', entry);
	return result ? result.code.split('\n').filter(Boolean) : [];
}

async function project(dependencies: string[], files: Record<string, string>): Promise<string[]> {
	await write({
		'app/package.json': JSON.stringify({ name: 'app', dependencies: Object.fromEntries(dependencies.map((name) => [name, '1.0.0'])) }),
		...files
	});
	return registrations();
}

describe('pluginRegistrations', () => {
	test('GIVEN a plugin exporting ./register THEN it is registered', async () => {
		const imports = await project(
			['@wolfstar/plugin-a'],
			installed('@wolfstar/plugin-a', { exports: { '.': './index.js', './register': './register.js' } })
		);
		expect(imports).toEqual(['import "@wolfstar/plugin-a/register";']);
	});

	test('GIVEN a plugin that is not installed or declares no exports THEN it is still registered', async () => {
		const imports = await project(
			['@wolfstar/plugin-missing', '@wolfstar/plugin-legacy'],
			installed('@wolfstar/plugin-legacy', { main: 'index.js' })
		);
		expect(imports).toEqual(['import "@wolfstar/plugin-legacy/register";', 'import "@wolfstar/plugin-missing/register";']);
	});

	test('GIVEN exports that only expose "." THEN the plugin is skipped', async () => {
		const imports = await project(['@wolfstar/plugin-string', '@wolfstar/plugin-conditions', '@wolfstar/plugin-array', '@wolfstar/plugin-root'], {
			...installed('@wolfstar/plugin-string', { exports: './index.js' }),
			...installed('@wolfstar/plugin-conditions', { exports: { import: './index.js', default: './index.cjs' } }),
			...installed('@wolfstar/plugin-array', { exports: ['./index.js'] }),
			...installed('@wolfstar/plugin-root', { exports: { '.': './index.js' } })
		});
		expect(imports).toEqual([]);
	});

	test('GIVEN ./register explicitly excluded with null THEN the plugin is skipped', async () => {
		const imports = await project(
			['@wolfstar/plugin-null'],
			installed('@wolfstar/plugin-null', { exports: { '.': './index.js', './register': null } })
		);
		expect(imports).toEqual([]);
	});

	test('GIVEN subpath patterns THEN the plugin is registered only when one matches ./register', async () => {
		const imports = await project(['@wolfstar/plugin-star', '@wolfstar/plugin-nested'], {
			...installed('@wolfstar/plugin-star', { exports: { '.': './index.js', './*': './dist/*.js' } }),
			...installed('@wolfstar/plugin-nested', { exports: { '.': './index.js', './lib/*': './dist/lib/*.js' } })
		});
		expect(imports).toEqual(['import "@wolfstar/plugin-star/register";']);
	});

	test('GIVEN a plugin hoisted to a parent node_modules THEN its exports are read from there', async () => {
		const imports = await project(['@wolfstar/plugin-hoisted'], installed('@wolfstar/plugin-hoisted', { exports: { '.': './index.js' } }, '.'));
		expect(imports).toEqual([]);
	});
});

describe('pluginRegistrations env', () => {
	function plugin(env: ResolvedStarsConfig['env']): RegistrationPlugin {
		const root = join(workspace, 'app');
		return pluginRegistrations({ root, entry: join(root, 'src/main.ts'), env } as unknown as ResolvedStarsConfig) as RegistrationPlugin;
	}

	const entry = () => join(workspace, 'app', 'src/main.ts');

	test('imports the env module before plugin registrations', async () => {
		await write({ 'app/package.json': JSON.stringify({ name: 'app', dependencies: { '@wolfstar/plugin-i18next': '1.0.0' } }) });
		const lines = plugin({ enabled: true, options: {} }).transform('console.log(1);', entry())!.code.split('\n');
		expect(lines.slice(0, 3)).toEqual([
			`import ${JSON.stringify(STARS_ENV_MODULE)};`,
			'import "@wolfstar/plugin-i18next/register";',
			'console.log(1);'
		]);
	});

	test('transforms the entry for env alone, without plugins', async () => {
		await write({ 'app/package.json': JSON.stringify({ name: 'app' }) });
		expect(plugin({ enabled: true, options: {} }).transform('x', entry())!.code).toBe(`import ${JSON.stringify(STARS_ENV_MODULE)};\nx`);
	});

	test('leaves the entry alone when env is disabled and there are no plugins', async () => {
		await write({ 'app/package.json': JSON.stringify({ name: 'app' }) });
		const instance = plugin({ enabled: false, options: {} });
		expect(instance.transform('x', entry())).toBeNull();
		expect(instance.resolveId(STARS_ENV_MODULE)).toBeNull();
		expect(instance.load(STARS_ENV_MODULE)).toBeNull();
	});

	test('resolves and loads the virtual module with the options as JSON', async () => {
		await write({ 'app/package.json': JSON.stringify({ name: 'app' }) });
		const instance = plugin({ enabled: true, options: { prefix: 'BOT_', path: 'config/.env' } });
		expect(instance.resolveId(STARS_ENV_MODULE)).toBe(STARS_ENV_MODULE);
		expect(instance.resolveId('other')).toBeNull();
		expect(instance.load(STARS_ENV_MODULE)).toBe(envModuleSource({ prefix: 'BOT_', path: 'config/.env' }));
		expect(instance.load('other')).toBeNull();
	});

	test('the virtual module calls setup with the options', () => {
		expect(envModuleSource({ prefix: 'BOT_' })).toBe('import { setup } from "@wolfstar/env-utilities";\nsetup({"prefix":"BOT_"});\n');
		expect(envModuleSource({}, 'file:///x/env.js')).toBe('import { setup } from "file:///x/env.js";\nsetup({});\n');
	});
});

describe('pluginRegistrations modules', () => {
	const entry = () => join(workspace, 'app', 'src/main.ts');

	function plugin(config: Partial<ResolvedStarsConfig>): RegistrationPlugin {
		const root = join(workspace, 'app');
		return pluginRegistrations({ root, entry: entry(), ...config } as unknown as ResolvedStarsConfig) as RegistrationPlugin;
	}

	const runtime = (plugins: object[]) => ({ modules: [], imports: [], plugins }) as unknown as ResolvedStarsConfig['runtime'];

	test('the virtual module registers every runtime plugin, calling factories with their options', () => {
		expect(
			modulesModuleSource([
				{ module: 'a', from: '@wolfstar/plugin-a/plugin', export: 'default' },
				{ module: 'b', from: '/pkg/b.js', export: 'plugin', options: { ttl: 5 } }
			])
		).toBe(
			[
				'import { Client } from "@wolfstar/http-framework";',
				'import __stars_plugin_0 from "@wolfstar/plugin-a/plugin";',
				'import { "plugin" as __stars_plugin_1 } from "/pkg/b.js";',
				REGISTER_PLUGIN_SOURCE,
				'__stars_register(__stars_plugin_0, undefined);',
				'__stars_register(__stars_plugin_1, {"ttl":5});',
				''
			].join('\n')
		);
	});

	test('the virtual module registers the pieces directories with the stores', () => {
		const source = modulesModuleSource([], { piecesDirs: [{ module: 'a', path: '/pkg/pieces' }] });
		expect(source.split('\n')).toEqual([
			'import { Client, container } from "@wolfstar/http-framework";',
			'container.stores.registerPath("/pkg/pieces");',
			REGISTER_PLUGIN_SOURCE,
			''
		]);
	});

	test('the virtual module merges the locales of modules into the i18n option before the i18n plugin runs', () => {
		const source = modulesModuleSource([], { locales: [{ module: 'a', path: '/pkg/locales', namespaces: ['commands/shared'] }] });
		expect(source.split('\n').slice(0, 3)).toEqual([
			'import { Client, getRootData } from "@wolfstar/http-framework";',
			'import { join as __stars_join } from "node:path";',
			REGISTER_PLUGIN_SOURCE
		]);
		expect(source).toContain('const __stars_locales = [{"path":"/pkg/locales","namespaces":["commands/shared"]}];');
		expect(source).toContain('Client.use({ name: "stars:locales", enforce: "pre", preGenericsInitialization(client, options) {');
	});

	test('imports the modules module for locales alone', async () => {
		await write({ 'app/package.json': JSON.stringify({ name: 'app' }) });
		const locales = [{ module: 'a', path: '/pkg/locales', namespaces: [] }];
		const instance = plugin({
			runtime: { modules: [], imports: [], plugins: [], piecesDirs: [], clientHooks: [], locales } as unknown as ResolvedStarsConfig['runtime']
		});
		expect(instance.transform('x', entry())!.code.split('\n')).toEqual([`import ${JSON.stringify(STARS_MODULES_MODULE)};`, 'x']);
		expect(instance.load(STARS_MODULES_MODULE)).toBe(modulesModuleSource([], { locales }));
	});

	test('the virtual module puts the runtime hooks of a module on one plugin named after it', () => {
		const source = modulesModuleSource([], {
			clientHooks: [
				{ module: 'a', hook: 'preLoad', from: 'a/hooks', export: 'default' },
				{ module: 'b', hook: 'postListen', from: '/pkg/b.js', export: 'later' },
				{ module: 'a', hook: 'postListen', from: 'a/hooks', export: 'listen' }
			]
		});
		expect(source.split('\n')).toEqual([
			'import { Client } from "@wolfstar/http-framework";',
			'import __stars_hook_0 from "a/hooks";',
			'import { "later" as __stars_hook_1 } from "/pkg/b.js";',
			'import { "listen" as __stars_hook_2 } from "a/hooks";',
			REGISTER_PLUGIN_SOURCE,
			'const __stars_hooks = (name, hooks) => Client.use({ name, ...hooks });',
			'__stars_hooks("a", { "preLoad": __stars_hook_0, "postListen": __stars_hook_2 });',
			'__stars_hooks("b", { "postListen": __stars_hook_1 });',
			''
		]);
	});

	test('the virtual module can point at resolved files', () => {
		const source = modulesModuleSource([{ module: 'a', from: 'a/plugin', export: 'default' }], {
			framework: 'file:///fw/index.js',
			resolve: (from) => `file:///resolved/${from}.js`
		});
		expect(source).toContain('import { Client } from "file:///fw/index.js";');
		expect(source).toContain('import __stars_plugin_0 from "file:///resolved/a/plugin.js";');
	});

	test('imports the modules module after env and before the /register imports', async () => {
		await write({ 'app/package.json': JSON.stringify({ name: 'app', dependencies: { '@wolfstar/plugin-i18next': '1.0.0' } }) });
		const instance = plugin({
			env: { enabled: true, options: {} },
			runtime: runtime([{ module: 'a', from: 'a/plugin', export: 'default' }])
		});
		expect(instance.transform('x', entry())!.code.split('\n')).toEqual([
			`import ${JSON.stringify(STARS_ENV_MODULE)};`,
			`import ${JSON.stringify(STARS_MODULES_MODULE)};`,
			'import "@wolfstar/plugin-i18next/register";',
			'x'
		]);
	});

	test('imports the modules module for pieces directories alone', async () => {
		await write({ 'app/package.json': JSON.stringify({ name: 'app' }) });
		const piecesDirs = [{ module: 'a', path: '/pkg/pieces' }];
		const instance = plugin({ runtime: { modules: [], imports: [], plugins: [], piecesDirs } as unknown as ResolvedStarsConfig['runtime'] });
		expect(instance.transform('x', entry())!.code.split('\n')).toEqual([`import ${JSON.stringify(STARS_MODULES_MODULE)};`, 'x']);
		expect(instance.load(STARS_MODULES_MODULE)).toBe(modulesModuleSource([], { piecesDirs }));
	});

	test('imports the modules module for runtime hooks alone', async () => {
		await write({ 'app/package.json': JSON.stringify({ name: 'app' }) });
		const clientHooks = [{ module: 'a', hook: 'preLoad', from: 'a/hooks', export: 'default' }];
		const instance = plugin({
			runtime: { modules: [], imports: [], plugins: [], piecesDirs: [], clientHooks } as unknown as ResolvedStarsConfig['runtime']
		});
		expect(instance.transform('x', entry())!.code.split('\n')).toEqual([`import ${JSON.stringify(STARS_MODULES_MODULE)};`, 'x']);
		expect(instance.load(STARS_MODULES_MODULE)).toBe(modulesModuleSource([], { clientHooks: clientHooks as never }));
	});

	test('resolves and loads the virtual module only when there are runtime plugins', async () => {
		await write({ 'app/package.json': JSON.stringify({ name: 'app' }) });
		const plugins = [{ module: 'a', from: 'a/plugin', export: 'default' }];
		const active = plugin({ runtime: runtime(plugins) });
		expect(active.resolveId(STARS_MODULES_MODULE)).toBe(STARS_MODULES_MODULE);
		expect(active.load(STARS_MODULES_MODULE)).toBe(modulesModuleSource(plugins as never));

		const idle = plugin({ runtime: runtime([]) });
		expect(idle.resolveId(STARS_MODULES_MODULE)).toBeNull();
		expect(idle.load(STARS_MODULES_MODULE)).toBeNull();
		expect(idle.transform('x', entry())).toBeNull();
	});

	describe('a plugin given as a file of a package', () => {
		const store = () => join(workspace, 'app/node_modules/.pnpm/pieces@1.0.0/node_modules/pieces');
		const file = () => join(store(), 'dist/pieces.js');

		/** The layout pnpm installs: the package in its store, and a link to it in the project's `node_modules`. */
		async function install(exports: unknown, link = true): Promise<void> {
			await write({
				'app/package.json': JSON.stringify({ name: 'app' }),
				'app/node_modules/.pnpm/pieces@1.0.0/node_modules/pieces/package.json': JSON.stringify({ name: 'pieces', exports }),
				'app/node_modules/.pnpm/pieces@1.0.0/node_modules/pieces/dist/pieces.js': 'export default {};'
			});
			if (link) await symlink(store(), join(workspace, 'app/node_modules/pieces'), 'dir');
		}

		const load = () => plugin({ runtime: runtime([{ module: 'pieces', from: file(), export: 'default' }]) }).load(STARS_MODULES_MODULE)!;

		test('GIVEN a file the package exports THEN the module imports it by its name, which the build leaves in node_modules', async () => {
			await install({ '.': './dist/index.js', './pieces': { types: './dist/pieces.d.ts', import: './dist/pieces.js' } });
			expect(load()).toContain('import __stars_plugin_0 from "pieces/pieces";');
		});

		test('GIVEN the main export of the package THEN the module imports the package', async () => {
			await install({ '.': { import: './dist/pieces.js' } });
			expect(load()).toContain('import __stars_plugin_0 from "pieces";');
		});

		test('GIVEN node precedes import THEN a different node target keeps the file path', async () => {
			await install({ './pieces': { node: './dist/node.js', import: './dist/pieces.js' } });
			expect(load()).toContain(`import __stars_plugin_0 from ${JSON.stringify(file())};`);
		});

		test('GIVEN nested conditions THEN the first matching condition is selected', async () => {
			await install({ './pieces': { node: { import: './dist/pieces.js' }, import: './dist/node.js' } });
			expect(load()).toContain('import __stars_plugin_0 from "pieces/pieces";');
		});

		test('GIVEN a file the package does not export THEN the module keeps its path', async () => {
			await install({ '.': './dist/index.js' });
			expect(load()).toContain(`import __stars_plugin_0 from ${JSON.stringify(file())};`);
		});

		test('GIVEN a package the project does not resolve by its name THEN the module keeps its path', async () => {
			await install({ './pieces': './dist/pieces.js' }, false);
			expect(load()).toContain(`import __stars_plugin_0 from ${JSON.stringify(file())};`);
		});

		test('GIVEN a file of the project THEN the module keeps its path', async () => {
			await write({ 'app/package.json': JSON.stringify({ name: 'app' }), 'app/src/drain.ts': 'export default {};' });
			const from = join(workspace, 'app/src/drain.ts');
			const source = plugin({ runtime: runtime([{ module: 'a', from, export: 'default' }]) }).load(STARS_MODULES_MODULE)!;
			expect(source).toContain(`import __stars_plugin_0 from ${JSON.stringify(from)};`);
		});
	});

	test('a package listed in modules is no longer activated through its /register import', async () => {
		const imports = await project(['@wolfstar/plugin-a', '@wolfstar/plugin-b'], {});
		expect(imports).toEqual(['import "@wolfstar/plugin-a/register";', 'import "@wolfstar/plugin-b/register";']);

		const root = join(workspace, 'app');
		const instance = pluginRegistrations({
			root,
			entry: entry(),
			modules: [{ specifier: '@wolfstar/plugin-a', options: {} }]
		} as unknown as ResolvedStarsConfig) as RegistrationPlugin;
		expect(instance.transform('', entry())!.code.split('\n').filter(Boolean)).toEqual(['import "@wolfstar/plugin-b/register";']);
	});

	test('from compatibility version 7 no plugin is activated by its name, listed or not', async () => {
		await write({
			'app/package.json': JSON.stringify({ name: 'app', dependencies: { '@wolfstar/plugin-a': '1', '@wolfstar/plugin-b': '1' } })
		});
		const config = { root: join(workspace, 'app'), entry: entry(), modules: [{ specifier: '@wolfstar/plugin-a', options: {} }] };

		const before = pluginRegistrations({
			...config,
			future: { compatibilityVersion: 6 }
		} as unknown as ResolvedStarsConfig) as RegistrationPlugin;
		expect(before.transform('', entry())!.code.split('\n').filter(Boolean)).toEqual(['import "@wolfstar/plugin-b/register";']);

		const after = pluginRegistrations({ ...config, future: { compatibilityVersion: 7 } } as unknown as ResolvedStarsConfig) as RegistrationPlugin;
		expect(after.transform('', entry())).toBeNull();
		expect(findUnlistedPlugins({ ...config, future: { compatibilityVersion: 7 } } as unknown as ResolvedStarsConfig)).toEqual([
			'@wolfstar/plugin-b'
		]);
	});

	test('a package installed by another module is not activated through /register either', async () => {
		await write({
			'app/package.json': JSON.stringify({
				name: 'app',
				dependencies: { '@wolfstar/plugin-a': '1', '@wolfstar/plugin-b': '1', '@wolfstar/plugin-c': '1' }
			})
		});
		const instance = plugin({
			// `a` is listed; `b` was installed as a dependency of `a`; `c` is not a module at all.
			modules: [{ specifier: '@wolfstar/plugin-a', options: {} }],
			runtime: { modules: [{ name: '@wolfstar/plugin-b' }, { name: '@wolfstar/plugin-a' }], imports: [], plugins: [] }
		} as unknown as Partial<ResolvedStarsConfig>);
		expect(instance.transform('', entry())!.code.split('\n').filter(Boolean)).toEqual(['import "@wolfstar/plugin-c/register";']);
	});
});

describe('REGISTER_PLUGIN_SOURCE', () => {
	function register(plugin: unknown, options?: unknown) {
		const used: unknown[] = [];
		const run = new Function('Client', `${REGISTER_PLUGIN_SOURCE}\nreturn __stars_register;`) as (
			client: object
		) => (plugin: unknown, options: unknown) => void;
		run({ use: (value: unknown) => void used.push(value) })(plugin, options);
		return used;
	}

	test('passes a plugin object as it is', () => {
		const plugin = { name: 'object' };
		expect(register(plugin)).toEqual([plugin]);
	});

	test('calls a factory function with the options', () => {
		expect(register((options: unknown) => ({ name: 'factory', options }), { ttl: 1 })).toEqual([{ name: 'factory', options: { ttl: 1 } }]);
	});

	test('passes a legacy Plugin class as it is, without calling it', () => {
		class Legacy {
			public static name2 = 'legacy';
		}
		expect(register(Legacy)).toEqual([Legacy]);
	});
});
