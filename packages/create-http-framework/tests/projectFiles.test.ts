import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
	buildDependencies,
	buildDevDependencies,
	buildScripts,
	packageJson,
	FRAMEWORK_LINT_RULES,
	writeProjectFiles,
	type ProjectContext
} from '../src/tools/projectFiles.js';
import { recommendedRules } from '../../eslint-plugin-http-framework/src/index.js';

/** Fixed version for every package name that `projectFiles.ts` may look up, keyed by npm package name. */
const versions: ProjectContext['versions'] = {
	'@wolfstar/http-framework': '1.0.0',
	'@wolfstar/cli': '1.0.0',
	'discord-api-types': '1.0.0',
	'@wolfstar/env-utilities': '1.0.0',
	'@wolfstar/start-banner': '1.0.0',
	'gradient-string': '1.0.0',
	'@wolfstar/plugin-i18next': '1.0.0',
	'@wolfstar/i18next-type-generator': '1.0.0',
	'@types/node': '1.0.0',
	typescript: '1.0.0',
	tsdown: '1.0.0',
	eslint: '1.0.0',
	'typescript-eslint': '1.0.0',
	'@eslint/js': '1.0.0',
	oxlint: '1.0.0',
	'@wolfstar/eslint-plugin-http-framework': '1.0.0',
	prettier: '1.0.0',
	oxfmt: '1.0.0',
	vitest: '1.0.0',
	'@wolfstar/http-framework-test-utils': '1.0.0',
	'@wolfstar/plugin-gateway': '1.0.0',
	'@wolfstar/plugin-cache': '1.0.0',
	'@wolfstar/plugin-sharder': '1.0.0',
	ioredis: '1.0.0',
	vite: '1.0.0',
	nitro: '3.0.0-beta',
	wrangler: '4.0.0'
};

function makeContext(overrides: Partial<ProjectContext> = {}): ProjectContext {
	return {
		name: 'test-project',
		port: 3000,
		i18n: false,
		subcommands: false,
		subcommandsAdvanced: false,
		testing: false,
		gateway: false,
		cache: false,
		redis: false,
		sharder: false,
		packageManager: 'pnpm',
		language: 'ts',
		buildTool: 'tsdown',
		linter: 'oxlint',
		formatter: 'oxfmt',
		versions,
		...overrides
	};
}

describe('buildDependencies', () => {
	test('GIVEN i18n enabled THEN includes @wolfstar/plugin-i18next but not @wolfstar/http-framework-i18n', () => {
		const dependencies = buildDependencies(makeContext({ i18n: true }));

		expect(dependencies).toHaveProperty('@wolfstar/plugin-i18next');
		expect(dependencies).not.toHaveProperty('@wolfstar/http-framework-i18n');
	});

	test('GIVEN i18n disabled THEN excludes @wolfstar/plugin-i18next', () => {
		const dependencies = buildDependencies(makeContext({ i18n: false }));

		expect(dependencies).not.toHaveProperty('@wolfstar/plugin-i18next');
	});

	test.each([
		makeContext(),
		makeContext({ i18n: true }),
		makeContext({ subcommands: true }),
		makeContext({ testing: true }),
		makeContext({ language: 'js' }),
		makeContext({ language: 'js', i18n: true, subcommands: true, testing: true })
	])('GIVEN any combination THEN never includes @discordjs/builders', (ctx) => {
		const dependencies = buildDependencies(ctx);

		expect(dependencies).not.toHaveProperty('@discordjs/builders');
	});

	test.each([makeContext(), makeContext({ language: 'js' }), makeContext({ i18n: true, subcommands: true, testing: true })])(
		'GIVEN any combination THEN always includes the shared runtime dependencies',
		(ctx) => {
			const dependencies = buildDependencies(ctx);

			expect(dependencies).toHaveProperty('@wolfstar/env-utilities');
			expect(dependencies).toHaveProperty('@wolfstar/start-banner');
			expect(dependencies).toHaveProperty('gradient-string');
		}
	);
});

describe('buildDevDependencies', () => {
	test('GIVEN i18n enabled THEN includes @wolfstar/i18next-type-generator', () => {
		const dev = buildDevDependencies(makeContext({ i18n: true }));

		expect(dev).toHaveProperty('@wolfstar/i18next-type-generator');
	});

	test('GIVEN i18n disabled THEN excludes @wolfstar/i18next-type-generator', () => {
		const dev = buildDevDependencies(makeContext({ i18n: false }));

		expect(dev).not.toHaveProperty('@wolfstar/i18next-type-generator');
	});

	test('GIVEN testing enabled THEN includes vitest and @wolfstar/http-framework-test-utils', () => {
		const dev = buildDevDependencies(makeContext({ testing: true }));

		expect(dev).toHaveProperty('vitest');
		expect(dev).toHaveProperty('@wolfstar/http-framework-test-utils');
	});

	test('GIVEN testing disabled THEN excludes vitest and @wolfstar/http-framework-test-utils', () => {
		const dev = buildDevDependencies(makeContext({ testing: false }));

		expect(dev).not.toHaveProperty('vitest');
		expect(dev).not.toHaveProperty('@wolfstar/http-framework-test-utils');
	});

	test('GIVEN JavaScript with no linter/formatter/i18n/testing THEN only @wolfstar/cli remains', () => {
		const dev = buildDevDependencies(makeContext({ language: 'js', linter: 'none', formatter: 'none' }));

		expect(dev).toStrictEqual({ '@wolfstar/cli': '^1.0.0' });
	});

	test.each([
		makeContext({ language: 'js' }),
		makeContext({ language: 'ts', buildTool: 'tsdown' }),
		makeContext({ language: 'ts', buildTool: 'tsc6' })
	])('GIVEN any project kind THEN includes @wolfstar/cli and never tsc-watch', (ctx) => {
		const dev = buildDevDependencies(ctx);

		expect(dev['@wolfstar/cli']).toBe('^1.0.0');
		expect(dev).not.toHaveProperty('tsc-watch');
	});
});

describe('buildScripts', () => {
	test('GIVEN i18n enabled THEN adds the generate:i18n script', () => {
		const scripts = buildScripts(makeContext({ i18n: true }));

		expect(scripts['generate:i18n']).toBe('stars codegen');
	});

	test('GIVEN i18n disabled THEN omits the generate:i18n script', () => {
		const scripts = buildScripts(makeContext({ i18n: false }));

		expect(scripts).not.toHaveProperty('generate:i18n');
	});

	test('GIVEN testing enabled THEN adds a test script running vitest', () => {
		const scripts = buildScripts(makeContext({ testing: true }));

		expect(scripts['test']).toBe('vitest run');
	});

	test('GIVEN testing disabled THEN omits the test script', () => {
		const scripts = buildScripts(makeContext({ testing: false }));

		expect(scripts).not.toHaveProperty('test');
	});

	test('GIVEN JavaScript THEN start runs main.js directly from src, dev uses stars and there is no build', () => {
		const scripts = buildScripts(makeContext({ language: 'js' }));

		expect(scripts['start']).toBe('node src/main.js');
		expect(scripts['dev']).toBe('stars dev');
		expect(scripts).not.toHaveProperty('build');
	});

	test.each(['tsdown', 'tsc6', 'tsc7'] as const)('GIVEN TypeScript with %s THEN dev/build use stars and start runs dist/main.js', (buildTool) => {
		const scripts = buildScripts(makeContext({ language: 'ts', buildTool }));

		expect(scripts['dev']).toBe('stars dev');
		expect(scripts['build']).toBe('stars build');
		expect(scripts['start']).toBe('node dist/main.js');
		expect(scripts).not.toHaveProperty('watch');
		expect(scripts).not.toHaveProperty('watch:start');
	});
});

describe('packageJson', () => {
	test('GIVEN TypeScript THEN main points at dist/main.js', () => {
		const parsed = JSON.parse(packageJson(makeContext({ language: 'ts' })));

		expect(parsed.main).toBe('dist/main.js');
	});

	test('GIVEN JavaScript THEN main points at src/main.js', () => {
		const parsed = JSON.parse(packageJson(makeContext({ language: 'js' })));

		expect(parsed.main).toBe('src/main.js');
	});

	test('GIVEN JavaScript with no linter/formatter/i18n/testing THEN devDependencies only holds @wolfstar/cli', () => {
		const parsed = JSON.parse(packageJson(makeContext({ language: 'js', linter: 'none', formatter: 'none' })));

		expect(parsed.devDependencies).toStrictEqual({ '@wolfstar/cli': '^1.0.0' });
	});

	test('GIVEN TypeScript THEN devDependencies is present (at least @types/node and typescript)', () => {
		const parsed = JSON.parse(packageJson(makeContext({ language: 'ts' })));

		expect(parsed.devDependencies).toHaveProperty('@types/node');
		expect(parsed.devDependencies).toHaveProperty('typescript');
	});

	test('GIVEN dependencies THEN always includes the shared runtime dependencies and never @discordjs/builders', () => {
		const parsed = JSON.parse(packageJson(makeContext()));

		expect(parsed.dependencies).toHaveProperty('@wolfstar/env-utilities');
		expect(parsed.dependencies).toHaveProperty('@wolfstar/start-banner');
		expect(parsed.dependencies).toHaveProperty('gradient-string');
		expect(parsed.dependencies).not.toHaveProperty('@discordjs/builders');
	});
});

describe('writeProjectFiles', () => {
	let target: string;

	beforeEach(async () => {
		target = await mkdtemp(join(tmpdir(), 'create-http-framework-'));
	});

	afterEach(async () => {
		await rm(target, { recursive: true, force: true });
	});

	test('GIVEN tsdown THEN the build lives in stars.config.ts and needs no options of its own', async () => {
		writeProjectFiles(target, makeContext({ language: 'ts', buildTool: 'tsdown' }));

		const config = await readFile(join(target, 'stars.config.ts'), 'utf-8');
		expect(config).toContain('defineConfig({})');
		// The defaults cover a base project, so there is no `tsdown` block and no `tsdown.config.ts` either.
		expect(config).not.toContain('tsdown:');
		await expect(readFile(join(target, 'tsdown.config.ts'), 'utf-8')).rejects.toMatchObject({ code: 'ENOENT' });

		// The root tsconfig only references what `stars prepare` generates: the auto imports declaration file is part of
		// the app project, and `stars.config.ts` of the node one.
		const tsconfig = JSON.parse(await readFile(join(target, 'tsconfig.json'), 'utf-8'));
		expect(tsconfig).toEqual({
			files: [],
			references: [{ path: './.stars/tsconfig.app.json' }, { path: './.stars/tsconfig.node.json' }]
		});
		const packageJson = JSON.parse(await readFile(join(target, 'package.json'), 'utf-8'));
		expect(packageJson.scripts.postinstall).toBe('stars prepare');
		// A `tsc` on a `files: []` root checks nothing, so the script is `stars typecheck`.
		expect(packageJson.scripts.typecheck).toBe('stars typecheck');
	});

	test('GIVEN compatibility version 5 THEN tsdown keeps the tsconfig extending the single generated one', async () => {
		writeProjectFiles(target, makeContext({ language: 'ts', buildTool: 'tsdown', compatibilityVersion: 5 }));

		const tsconfig = JSON.parse(await readFile(join(target, 'tsconfig.json'), 'utf-8'));
		expect(tsconfig.extends).toBe('./.stars/tsconfig.json');
		expect(tsconfig.include).toContain('.stars/*.d.ts');
		expect(tsconfig.compilerOptions).toEqual({ outDir: './dist', rootDir: './src' });
		const packageJson = JSON.parse(await readFile(join(target, 'package.json'), 'utf-8'));
		expect(packageJson.scripts.typecheck).toBeUndefined();
	});

	test('GIVEN a rerun over the files of version 5 THEN the root tsconfig moves to the solution-style one, formatted or not', async () => {
		const first = makeContext({ language: 'ts', buildTool: 'tsdown', compatibilityVersion: 5 });
		expect(writeProjectFiles(target, first)).toEqual([]);
		// The formatter that runs after generation rewrites the whitespace, which does not make the file hand-edited.
		const legacy = JSON.parse(await readFile(join(target, 'tsconfig.json'), 'utf-8'));
		await writeFile(join(target, 'tsconfig.json'), `${JSON.stringify(legacy)}\n`);

		expect(writeProjectFiles(target, makeContext({ language: 'ts', buildTool: 'tsdown' }))).toEqual([]);
		expect(JSON.parse(await readFile(join(target, 'tsconfig.json'), 'utf-8')).references).toHaveLength(2);
	});

	test('GIVEN a hand-edited root tsconfig THEN a rerun keeps it and says so', async () => {
		const edited = '{ "extends": "./.stars/tsconfig.json", "compilerOptions": { "strict": false } }';
		await writeFile(join(target, 'tsconfig.json'), edited);

		expect(writeProjectFiles(target, makeContext({ language: 'ts', buildTool: 'tsdown' }))).toEqual(['tsconfig.json']);
		expect(await readFile(join(target, 'tsconfig.json'), 'utf-8')).toBe(edited);
	});

	test('GIVEN tunnel THEN stars.config opens a quick tunnel in dev, next to whatever the build needs', async () => {
		writeProjectFiles(target, makeContext({ language: 'ts', buildTool: 'tsdown', tunnel: true }));
		expect(await readFile(join(target, 'stars.config.ts'), 'utf-8')).toContain('defineConfig({ dev: { tunnel: true } })');

		writeProjectFiles(target, makeContext({ language: 'ts', buildTool: 'tsc7', tunnel: true }));
		expect(await readFile(join(target, 'stars.config.ts'), 'utf-8')).toContain(
			"defineConfig({ build: { tool: 'tsc' }, env: false, dev: { tunnel: true } })"
		);

		writeProjectFiles(target, makeContext({ language: 'js', tunnel: true }));
		expect(await readFile(join(target, 'stars.config.js'), 'utf-8')).toContain('defineConfig({ env: false, dev: { tunnel: true } })');
	});

	test('GIVEN oxlint THEN the framework rules run through its JS plugin, and match the plugin', async () => {
		writeProjectFiles(target, makeContext({ linter: 'oxlint' }));

		const config = JSON.parse(await readFile(join(target, '.oxlintrc.json'), 'utf-8'));
		expect(config.jsPlugins).toEqual(['@wolfstar/eslint-plugin-http-framework']);
		expect(config.rules).toEqual(recommendedRules);
		// The list is spelled out for oxlint's JSON: it must not drift from what the plugin recommends.
		expect([...FRAMEWORK_LINT_RULES].sort()).toEqual(Object.keys(recommendedRules).sort());
		expect(buildDevDependencies(makeContext({ linter: 'oxlint' }))['@wolfstar/eslint-plugin-http-framework']).toBe('^1.0.0');
	});

	test.each(['ts', 'js'] as const)('GIVEN eslint and %s THEN the framework rules are added to the flat config', async (language) => {
		writeProjectFiles(target, makeContext({ linter: 'eslint', language }));

		const config = await readFile(join(target, 'eslint.config.mjs'), 'utf-8');
		expect(config).toContain("import wolfstar, { recommendedRules } from '@wolfstar/eslint-plugin-http-framework';");
		expect(config).toContain('{ plugins: { wolfstar }, rules: recommendedRules }');
		expect(buildDevDependencies(makeContext({ linter: 'eslint', language }))['@wolfstar/eslint-plugin-http-framework']).toBe('^1.0.0');
	});

	test('GIVEN no linter THEN the framework lint plugin is not installed', () => {
		expect(buildDevDependencies(makeContext({ linter: 'none' }))).not.toHaveProperty('@wolfstar/eslint-plugin-http-framework');
	});

	test('GIVEN tsc THEN stars.config.ts selects tsc and leaves loading the environment to src/lib/setup', async () => {
		writeProjectFiles(target, makeContext({ language: 'ts', buildTool: 'tsc7' }));

		const config = await readFile(join(target, 'stars.config.ts'), 'utf-8');
		// `tsc` output never passes through the entry transform that registers `env`.
		expect(config).toContain("defineConfig({ build: { tool: 'tsc' }, env: false })");
		expect(config).not.toContain('compatibilityVersion');
		expect(config).not.toContain('tsdown:');
	});
});

describe('gateway features', () => {
	test.each([
		['gateway', { gateway: true }, ['@wolfstar/plugin-gateway'], ['@wolfstar/plugin-cache', '@wolfstar/plugin-sharder', 'ioredis']],
		['cache', { gateway: true, cache: true }, ['@wolfstar/plugin-gateway', '@wolfstar/plugin-cache'], ['ioredis']],
		['redis', { gateway: true, cache: true, redis: true }, ['@wolfstar/plugin-cache', 'ioredis'], ['@wolfstar/plugin-sharder']],
		['sharder', { gateway: true, sharder: true }, ['@wolfstar/plugin-gateway', '@wolfstar/plugin-sharder'], ['@wolfstar/plugin-cache', 'ioredis']]
	] as const)('GIVEN the %s feature THEN lists only its own dependencies', (_name, features, expected, unexpected) => {
		const dependencies = buildDependencies(makeContext(features));

		for (const name of expected) expect(dependencies).toHaveProperty(name);
		for (const name of unexpected) expect(dependencies).not.toHaveProperty(name);
	});

	test('GIVEN the gateway THEN engines.node requires the version @wolfstar/plugin-gateway needs', () => {
		expect(JSON.parse(packageJson(makeContext({ gateway: true }))).engines.node).toBe('>=24.17.0');
		expect(JSON.parse(packageJson(makeContext())).engines.node).toBe('>=24');
	});
});

describe('vite build tools', () => {
	test('GIVEN vite THEN builds with vite, keeps dist/main.js and needs neither tsdown nor nitro', () => {
		const ctx = makeContext({ buildTool: 'vite' });
		const parsed = JSON.parse(packageJson(ctx));

		expect(parsed.main).toBe('dist/main.js');
		expect(parsed.scripts.start).toBe('node dist/main.js');
		expect(parsed.scripts.postinstall).toBe('stars prepare');
		expect(parsed.devDependencies).toHaveProperty('vite', '^1.0.0');
		expect(parsed.devDependencies).not.toHaveProperty('nitro');
		expect(parsed.devDependencies).not.toHaveProperty('tsdown');
	});

	test('GIVEN vite-nitro THEN runs the Nitro output and pins the beta exactly', () => {
		const parsed = JSON.parse(packageJson(makeContext({ buildTool: 'vite-nitro' })));

		expect(parsed.main).toBe('.output/server/index.mjs');
		expect(parsed.scripts.start).toBe('node .output/server/index.mjs');
		expect(parsed.devDependencies).toHaveProperty('vite', '^1.0.0');
		expect(parsed.devDependencies).toHaveProperty('nitro', '3.0.0-beta');
	});

	test.each([
		['5.1.0', '^5.2.0'],
		['5.10.0', '^5.10.0']
	])('GIVEN vite-nitro, i18n and plugin-i18next %s THEN asks for one that reads the translations of the build', (latest, expected) => {
		const context = makeContext({ buildTool: 'vite-nitro', i18n: true });
		const versions = { ...context.versions, '@wolfstar/plugin-i18next': latest };

		expect(JSON.parse(packageJson({ ...context, versions })).dependencies).toHaveProperty('@wolfstar/plugin-i18next', expected);
	});

	test('GIVEN the Cloudflare preset THEN deploys with Wrangler, and has no start script nor banner', () => {
		const parsed = JSON.parse(packageJson(makeContext({ buildTool: 'vite-nitro', preset: 'cloudflare-module' })));

		expect(parsed.scripts).toMatchObject({
			preview: 'wrangler dev',
			deploy: 'stars build && wrangler deploy'
		});
		expect(parsed.scripts).not.toHaveProperty('start');
		expect(parsed.devDependencies).toHaveProperty('wrangler', '^4.0.0');
		expect(parsed.dependencies).not.toHaveProperty('@wolfstar/start-banner');
		expect(parsed.dependencies).not.toHaveProperty('gradient-string');
	});

	test('GIVEN a JavaScript project THEN vite-nitro changes nothing', () => {
		const parsed = JSON.parse(packageJson(makeContext({ language: 'js', buildTool: 'vite-nitro' })));

		expect(parsed.main).toBe('src/main.js');
		expect(parsed.devDependencies).not.toHaveProperty('vite');
		expect(parsed.devDependencies).not.toHaveProperty('nitro');
	});

	describe('writeProjectFiles', () => {
		let target: string;

		beforeEach(async () => {
			target = await mkdtemp(join(tmpdir(), 'create-http-framework-'));
		});

		afterEach(async () => {
			await rm(target, { recursive: true, force: true });
		});

		test('GIVEN vite THEN stars.config.ts enables Vite and selects it as the build tool', async () => {
			writeProjectFiles(target, makeContext({ buildTool: 'vite' }));

			const config = await readFile(join(target, 'stars.config.ts'), 'utf-8');
			expect(config).toContain("build: { tool: 'vite' }");
			expect(config).toContain('experimental: { enableVite: true }');
			expect(config).not.toContain('enableNitro');

			const tsconfig = JSON.parse(await readFile(join(target, 'tsconfig.json'), 'utf-8'));
			expect(tsconfig.extends).toBeUndefined();
			expect(tsconfig.references).toEqual([{ path: './.stars/tsconfig.app.json' }, { path: './.stars/tsconfig.node.json' }]);
		});

		test('GIVEN vite-nitro THEN stars.config.ts selects Nitro and leaves the preset to the host', async () => {
			writeProjectFiles(target, makeContext({ buildTool: 'vite-nitro' }));

			// Automatic `env` registration is off with Nitro by default, so `env` needs no mention.
			expect(await readFile(join(target, 'stars.config.ts'), 'utf-8')).toContain('defineConfig({ nitro: {} })');
		});

		test('GIVEN the Cloudflare preset THEN stars.config.ts has it', async () => {
			writeProjectFiles(target, makeContext({ buildTool: 'vite-nitro', preset: 'cloudflare-module' }));

			expect(await readFile(join(target, 'stars.config.ts'), 'utf-8')).toContain(
				"defineConfig({ nitro: { preset: 'cloudflare-module', compatibilityDate: '2026-12-01' } })"
			);
		});

		test('GIVEN JavaScript THEN a vite selection never reaches stars.config.js', async () => {
			writeProjectFiles(target, makeContext({ language: 'js', buildTool: 'vite-nitro' }));

			const config = await readFile(join(target, 'stars.config.js'), 'utf-8');
			// A JavaScript entry runs as-is, so `src/lib/setup` loads the environment instead of `stars`.
			expect(config).toContain('defineConfig({ env: false })');
		});
	});
});
