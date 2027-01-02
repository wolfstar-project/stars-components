import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';

import { processTemplate, resolveFeatureDirs, type TemplateContext } from '../src/tools/templateProcessor.js';

const execFileAsync = promisify(execFile);

// `templateProcessor.ts` locates `template/` via
// `join(fileURLToPath(import.meta.url), '../..', 'template')`, which only lands on the package
// root when this module ends up bundled into a single `dist/index.js` (confirmed: tsdown bundles
// the whole CLI into one file, no `dist/tools/` subfolder survives). Importing the raw
// `src/tools/templateProcessor.ts` directly — as this test does — sits one directory level
// deeper, so the same arithmetic resolves to `src/template` instead of the real `template/`
// directory. Mock `fileURLToPath` to report the module living at the bundled location, matching
// how it actually resolves in production, without touching production code or the real repo tree.
vi.mock('node:url', async (importOriginal) => {
	const actual = await importOriginal<typeof import('node:url')>();
	return {
		...actual,
		fileURLToPath: (url: string | URL) => {
			const real = actual.fileURLToPath(url);
			// Either separator, so the mock also applies where paths use backslashes.
			return real.replace(/([\\/])src[\\/]tools[\\/]templateProcessor\.ts$/, '$1dist$1index.js');
		}
	};
});

describe('resolveFeatureDirs', () => {
	test('GIVEN nothing enabled THEN returns an empty array', () => {
		expect(resolveFeatureDirs({ i18n: false, subcommands: false, subcommandsAdvanced: false, testing: false })).toStrictEqual([]);
	});

	test('GIVEN i18n and subcommands enabled THEN resolves the combined subcommands-i18n directory, not the plain one', () => {
		const dirs = resolveFeatureDirs({ i18n: true, subcommands: true, subcommandsAdvanced: false, testing: false });

		expect(dirs).toContain('subcommands-i18n');
		expect(dirs).not.toContain('subcommands');
	});

	test('GIVEN subcommands enabled without i18n THEN resolves the plain subcommands directory', () => {
		const dirs = resolveFeatureDirs({ i18n: false, subcommands: true, subcommandsAdvanced: false, testing: false });

		expect(dirs).toStrictEqual(['subcommands']);
	});

	test('GIVEN i18n enabled without subcommands THEN resolves only the i18n directory', () => {
		const dirs = resolveFeatureDirs({ i18n: true, subcommands: false, subcommandsAdvanced: false, testing: false });

		expect(dirs).toStrictEqual(['i18n']);
	});

	test('GIVEN subcommandsAdvanced enabled without i18n THEN resolves the plain subcommands-advanced directory', () => {
		const dirs = resolveFeatureDirs({ i18n: false, subcommands: false, subcommandsAdvanced: true, testing: false });

		expect(dirs).toStrictEqual(['subcommands-advanced']);
	});

	test('GIVEN i18n and subcommandsAdvanced enabled THEN resolves the combined subcommands-advanced-i18n directory, not the plain one', () => {
		const dirs = resolveFeatureDirs({ i18n: true, subcommands: false, subcommandsAdvanced: true, testing: false });

		expect(dirs).toContain('subcommands-advanced-i18n');
		expect(dirs).not.toContain('subcommands-advanced');
	});

	test('GIVEN both subcommands and subcommandsAdvanced enabled THEN only resolves the advanced directory', () => {
		const dirs = resolveFeatureDirs({ i18n: false, subcommands: true, subcommandsAdvanced: true, testing: false });

		expect(dirs).toStrictEqual(['subcommands-advanced']);
	});

	test.each([
		[{ i18n: false, subcommands: false, subcommandsAdvanced: false, testing: true }],
		[{ i18n: true, subcommands: false, subcommandsAdvanced: false, testing: true }],
		[{ i18n: false, subcommands: true, subcommandsAdvanced: false, testing: true }],
		[{ i18n: true, subcommands: true, subcommandsAdvanced: false, testing: true }]
	])('GIVEN testing enabled THEN always includes the testing directory (%o)', (ctx) => {
		expect(resolveFeatureDirs(ctx)).toContain('testing');
	});

	test('GIVEN every toggle enabled THEN resolves i18n, subcommands-i18n, testing and testing-i18n in order', () => {
		const dirs = resolveFeatureDirs({ i18n: true, subcommands: true, subcommandsAdvanced: false, testing: true });

		expect(dirs).toStrictEqual(['i18n', 'subcommands-i18n', 'testing', 'testing-i18n']);
	});

	test('GIVEN testing and i18n enabled without subcommands THEN layers the testing-i18n overlay on top of testing', () => {
		const dirs = resolveFeatureDirs({ i18n: true, subcommands: false, subcommandsAdvanced: false, testing: true });

		expect(dirs).toStrictEqual(['i18n', 'testing', 'testing-i18n']);
	});

	test('GIVEN testing enabled without i18n THEN does not layer the testing-i18n overlay', () => {
		const dirs = resolveFeatureDirs({ i18n: false, subcommands: false, subcommandsAdvanced: false, testing: true });

		expect(dirs).not.toContain('testing-i18n');
	});
});

describe('processTemplate', () => {
	let outputDir: string;

	beforeEach(async () => {
		outputDir = await mkdtemp(join(tmpdir(), 'create-http-framework-template-'));
	});

	afterEach(async () => {
		await rm(outputDir, { recursive: true, force: true });
	});

	function makeContext(overrides: Partial<TemplateContext> = {}): TemplateContext {
		return {
			name: 'test-project',
			port: 3000,
			language: 'ts',
			i18n: false,
			subcommands: false,
			subcommandsAdvanced: false,
			testing: false,
			gateway: false,
			cache: false,
			redis: false,
			sharder: false,
			buildTool: 'tsdown',
			...overrides
		};
	}

	test('GIVEN any project THEN writes AGENTS.md and llms.txt describing it to coding agents', async () => {
		await processTemplate(outputDir, makeContext({ name: 'my-bot', language: 'ts' }));

		const agents = await readFile(join(outputDir, 'AGENTS.md'), 'utf-8');
		expect(agents).toContain('working in `my-bot`');
		expect(agents).toContain('npx stars doctor');
		expect(agents).toContain('npm run build');
		expect(agents).toContain('container.rest');
		expect(agents).not.toContain('generate:i18n');
		expect(agents).not.toContain('{{');

		const llms = await readFile(join(outputDir, 'llms.txt'), 'utf-8');
		expect(llms.startsWith('# my-bot\n')).toBe(true);
		expect(llms).toContain('@wolfstar/cli');
		expect(llms).not.toContain('plugin-gateway');
	});

	test.each([
		['tsdown', 6, true],
		['vite', 6, true],
		['vite-nitro', 6, true],
		['tsc7', 6, false],
		['tsdown', undefined, false]
	] as const)(
		'GIVEN a %s project generated for compatibility version %s THEN AGENTS.md and the README document the typecheck script: %s',
		async (buildTool, compatibilityVersion, documented) => {
			await processTemplate(outputDir, makeContext({ language: 'ts', buildTool, compatibilityVersion }));

			for (const file of ['AGENTS.md', 'README.md']) {
				expect(await readFile(join(outputDir, file), 'utf-8')).toSatisfy((text: string) => text.includes('npm run typecheck') === documented);
			}
		}
	);

	test('GIVEN features THEN AGENTS.md, llms.txt and the README only describe what the project has', async () => {
		await processTemplate(outputDir, makeContext({ language: 'js', i18n: true, gateway: true, tunnel: true }));

		const agents = await readFile(join(outputDir, 'AGENTS.md'), 'utf-8');
		// JavaScript has no build step to run.
		expect(agents).not.toContain('npm run build');
		expect(agents).toContain('npm run generate:i18n');
		expect(agents).toContain('gateway events over a WebSocket');
		expect(agents).toContain('public cloudflared tunnel');

		const llms = await readFile(join(outputDir, 'llms.txt'), 'utf-8');
		expect(llms).toContain('@wolfstar/plugin-i18next');
		expect(llms).toContain('@wolfstar/plugin-gateway');

		const readme = await readFile(join(outputDir, 'README.md'), 'utf-8');
		expect(readme).toContain('## Tunnel');
		expect(readme).toContain('npx stars doctor');
	});

	test.each([
		['tsdown', 'ts', true],
		['tsc7', 'ts', false],
		['vite', 'ts', true],
		['vite-nitro', 'ts', true],
		['tsdown', 'js', false]
	] as const)('GIVEN %s and %s THEN AGENTS.md only promises auto imports where they run (%s)', async (buildTool, language, expected) => {
		await processTemplate(outputDir, makeContext({ buildTool, language }));

		const agents = await readFile(join(outputDir, 'AGENTS.md'), 'utf-8');
		expect(agents.includes('auto-imported by `stars`')).toBe(expected);
		expect(agents.includes('nothing is auto-imported')).toBe(!expected);
	});

	test('GIVEN a rerun THEN an unedited AGENTS.md is regenerated, a hand-written or edited one is kept and reported', async () => {
		const kept: string[] = [];
		await processTemplate(outputDir, makeContext({ name: 'first' }), (path) => kept.push(path));
		expect(kept).toEqual([]);

		// Nobody touched them: a rerun with other options rewrites both.
		await processTemplate(outputDir, makeContext({ name: 'second' }), (path) => kept.push(path));
		expect(kept).toEqual([]);
		expect(await readFile(join(outputDir, 'AGENTS.md'), 'utf-8')).toContain('working in `second`');

		await writeFile(join(outputDir, 'AGENTS.md'), '# Our own rules\n');
		await processTemplate(outputDir, makeContext({ name: 'third' }), (path) => kept.push(path));
		expect(kept).toEqual(['AGENTS.md']);
		expect(await readFile(join(outputDir, 'AGENTS.md'), 'utf-8')).toBe('# Our own rules\n');
		// The other one was not edited, and follows the new options.
		expect(await readFile(join(outputDir, 'llms.txt'), 'utf-8')).toContain('# third');
	});

	test('GIVEN a directory that already has an AGENTS.md and no manifest THEN it is kept', async () => {
		await writeFile(join(outputDir, 'AGENTS.md'), '# Written before the generator ran\n');
		const kept: string[] = [];
		await processTemplate(outputDir, makeContext(), (path) => kept.push(path));

		expect(kept).toEqual(['AGENTS.md']);
		expect(await readFile(join(outputDir, 'AGENTS.md'), 'utf-8')).toBe('# Written before the generator ran\n');
		expect(existsSync(join(outputDir, 'llms.txt'))).toBe(true);
	});

	test('GIVEN no tunnel THEN the README has no tunnel section', async () => {
		await processTemplate(outputDir, makeContext());
		expect(await readFile(join(outputDir, 'README.md'), 'utf-8')).not.toContain('## Tunnel');
	});
	test.each(['ts', 'js'] as const)('GIVEN a %s project THEN uses the replaceable default Stars banner', async (language) => {
		await processTemplate(outputDir, makeContext({ language }));

		const main = await readFile(join(outputDir, `src/main.${language}`), 'utf8');
		expect(main).toContain("import { createStarsBanner } from '@wolfstar/start-banner';");
		expect(main).toContain('createStarsBanner({');
		expect(main).not.toContain('logo: [');
	});

	test.each([
		['tsdown', false],
		['vite', false],
		['vite-nitro', true],
		['tsc7', true]
	] as const)('GIVEN a TypeScript %s project THEN src/lib/setup loads the environment by hand: %s', async (buildTool, byHand) => {
		await processTemplate(outputDir, makeContext({ buildTool, autoEnv: true }));

		const setup = await readFile(join(outputDir, 'src/lib/setup/all.ts'), 'utf8');
		expect(setup.includes('envRun()')).toBe(byHand);
		expect(setup).toContain('export function setup()');
	});

	test('GIVEN a manifest written before autoEnv existed THEN src/lib/setup keeps loading the environment by hand', async () => {
		await processTemplate(outputDir, makeContext({ buildTool: 'tsdown' }));

		expect(await readFile(join(outputDir, 'src/lib/setup/all.ts'), 'utf8')).toContain('envRun()');
	});

	test('GIVEN a generated project THEN the manifest records the compatibility version it was generated for', async () => {
		await processTemplate(outputDir, makeContext({ buildTool: 'tsdown', compatibilityVersion: 6 }));

		const manifest = JSON.parse(await readFile(join(outputDir, '.create-http-framework.json'), 'utf8'));
		expect(manifest.compatibilityVersion).toBe(6);
	});

	test('GIVEN a JavaScript project THEN src/lib/setup loads the environment by hand', async () => {
		await processTemplate(outputDir, makeContext({ language: 'js', buildTool: 'tsdown', autoEnv: true }));

		expect(await readFile(join(outputDir, 'src/lib/setup/all.js'), 'utf8')).toContain('envRun()');
	});

	test('GIVEN i18n enabled THEN writes the localized ping command and locale JSON', async () => {
		await processTemplate(outputDir, makeContext({ i18n: true }));

		const localeFile = join(outputDir, 'src', 'locales', 'en-US', 'commands', 'ping.json');
		const pingCommand = join(outputDir, 'src', 'commands', 'ping.ts');

		expect(existsSync(localeFile)).toBe(true);
		expect(existsSync(pingCommand)).toBe(true);

		const content = await readFile(pingCommand, 'utf8');
		expect(content).toContain('applyLocalizedBuilder');
	});

	// `@wolfstar/plugin-i18next` 5 exports `.`, `./plugin` and `./module`: its `./register` entrypoint is gone, so a
	// project importing it does not build.
	test.each([
		['ts', false, false],
		['js', false, false],
		['ts', true, false],
		['js', true, false],
		['ts', true, true],
		['js', true, true]
	] as const)(
		'GIVEN a %s i18n project (gateway: %s, sharder: %s) THEN it imports only subpaths plugin-i18next 5 exports',
		async (language, gateway, sharder) => {
			await processTemplate(outputDir, makeContext({ language, i18n: true, testing: true, gateway, sharder }));

			const files = (await readdir(outputDir, { recursive: true })).filter((file) => /\.(?:ts|js)$/.test(file));
			const subpaths = new Set<string>();
			for (const file of files) {
				const source = await readFile(join(outputDir, file), 'utf8');
				for (const match of source.matchAll(/from '@wolfstar\/plugin-i18next(\/[^']+)?'|import '@wolfstar\/plugin-i18next(\/[^']+)?'/g)) {
					subpaths.add(`.${match[1] ?? match[2] ?? ''}`);
				}
			}

			expect(subpaths.has('./plugin')).toBe(true);
			expect([...subpaths].filter((subpath) => !['.', './plugin', './module'].includes(subpath))).toStrictEqual([]);
		}
	);

	// A generated project typechecks with `noUnusedLocals`. Inside `declare module '@wolfstar/env-utilities'` a name resolves
	// to that module's own export first, so an import of `IntegerString` beside it is never read (TS6196).
	test.each([
		[false, false],
		[true, true]
	] as const)('GIVEN a ts project (redis: %s, sharder: %s) THEN its env augments typecheck with noUnusedLocals', async (redis, sharder) => {
		await processTemplate(outputDir, makeContext({ language: 'ts', redis, sharder }));

		await writeFile(join(outputDir, 'env-utilities.d.ts'), 'export type IntegerString = `${bigint}`;\nexport interface Env {}\n');
		const integerKeys = ['HTTP_PORT', ...(sharder ? ['SHARDER_CLUSTERS'] : [])];
		await writeFile(
			join(outputDir, 'probe.ts'),
			[
				"import type { Env } from '@wolfstar/env-utilities';",
				...integerKeys.map(
					(key) => `// @ts-expect-error ${key} only takes an integer string.\nexport const bad${key}: Env['${key}'] = 'abc';`
				)
			].join('\n')
		);
		await writeFile(
			join(outputDir, 'tsconfig.check.json'),
			JSON.stringify({
				compilerOptions: {
					strict: true,
					noEmit: true,
					noUnusedLocals: true,
					module: 'ESNext',
					moduleResolution: 'Bundler',
					moduleDetection: 'force',
					verbatimModuleSyntax: true,
					types: [],
					paths: { '@wolfstar/env-utilities': ['./env-utilities.d.ts'] }
				},
				files: ['src/lib/types/augments.ts', 'probe.ts']
			})
		);

		// The bin is a Node script: run it with Node, which works on Windows too, where it has no shebang support.
		const tsc = join(dirname(createRequire(import.meta.url).resolve('typescript/package.json')), 'bin', 'tsc');
		const result = await execFileAsync(process.execPath, [tsc, '-p', join(outputDir, 'tsconfig.check.json')]).then(
			() => '',
			(error: Error & { stdout?: string }) => error.stdout || error.message
		);
		expect(result).toBe('');
	});

	test('GIVEN i18n disabled THEN does not write locale files and the ping command has no localization', async () => {
		await processTemplate(outputDir, makeContext({ i18n: false }));

		const localeFile = join(outputDir, 'src', 'locales', 'en-US', 'commands', 'ping.json');
		const pingCommand = join(outputDir, 'src', 'commands', 'ping.ts');

		expect(existsSync(localeFile)).toBe(false);
		expect(existsSync(pingCommand)).toBe(true);

		const content = await readFile(pingCommand, 'utf8');
		expect(content).not.toContain('applyLocalizedBuilder');
	});

	test('GIVEN subcommandsAdvanced enabled THEN writes the settings command with subcommand groups', async () => {
		await processTemplate(outputDir, makeContext({ subcommandsAdvanced: true }));

		const settingsCommand = join(outputDir, 'src', 'commands', 'settings.ts');
		expect(existsSync(settingsCommand)).toBe(true);

		const content = await readFile(settingsCommand, 'utf8');
		expect(content).toContain('RegisterSubcommandGroup');
	});

	test('GIVEN subcommandsAdvanced and i18n enabled THEN writes the localized settings command and locale JSON', async () => {
		await processTemplate(outputDir, makeContext({ subcommandsAdvanced: true, i18n: true }));

		const localeFile = join(outputDir, 'src', 'locales', 'en-US', 'commands', 'settings.json');
		const settingsCommand = join(outputDir, 'src', 'commands', 'settings.ts');

		expect(existsSync(localeFile)).toBe(true);
		expect(existsSync(settingsCommand)).toBe(true);

		const content = await readFile(settingsCommand, 'utf8');
		expect(content).toContain('applyLocalizedBuilder');
	});

	test('GIVEN both subcommands and subcommandsAdvanced enabled THEN only writes the settings command, not math', async () => {
		await processTemplate(outputDir, makeContext({ subcommands: true, subcommandsAdvanced: true }));

		expect(existsSync(join(outputDir, 'src', 'commands', 'settings.ts'))).toBe(true);
		expect(existsSync(join(outputDir, 'src', 'commands', 'math.ts'))).toBe(false);
	});

	test('GIVEN a rerun with i18n and subcommands disabled THEN removes stale feature files and leaves no import of the dropped package', async () => {
		await processTemplate(outputDir, makeContext({ i18n: true, subcommands: true }));
		expect(existsSync(join(outputDir, 'src', 'commands', 'math.ts'))).toBe(true);
		expect(existsSync(join(outputDir, 'src', 'locales', 'en-US', 'commands', 'math.json'))).toBe(true);

		await processTemplate(outputDir, makeContext({ i18n: false, subcommands: false }));

		// The subcommands overlay's math.ts (and its i18n locale JSON) are unique to the disabled
		// features and must be removed, not just left behind with a dangling import.
		expect(existsSync(join(outputDir, 'src', 'commands', 'math.ts'))).toBe(false);
		expect(existsSync(join(outputDir, 'src', 'locales', 'en-US', 'commands', 'math.json'))).toBe(false);

		const pingContent = await readFile(join(outputDir, 'src', 'commands', 'ping.ts'), 'utf8');
		expect(pingContent).not.toContain('@wolfstar/plugin-i18next');
	});

	test('GIVEN a rerun with subcommands disabled and the generated file hand-edited THEN preserves it and reports its path', async () => {
		await processTemplate(outputDir, makeContext({ subcommands: true }));
		const mathCommand = join(outputDir, 'src', 'commands', 'math.ts');
		await writeFile(mathCommand, '// hand-edited by the user\n', 'utf8');

		const preserved = await processTemplate(outputDir, makeContext({ subcommands: false }));

		expect(existsSync(mathCommand)).toBe(true);
		expect(await readFile(mathCommand, 'utf8')).toBe('// hand-edited by the user\n');
		expect(preserved).toContain('src/commands/math.ts');
	});

	test('GIVEN a rerun with the language switched THEN removes the unmodified other-language base file', async () => {
		await processTemplate(outputDir, makeContext({ language: 'ts' }));
		expect(existsSync(join(outputDir, 'src', 'main.ts'))).toBe(true);

		const preserved = await processTemplate(outputDir, makeContext({ language: 'js' }));

		expect(existsSync(join(outputDir, 'src', 'main.ts'))).toBe(false);
		expect(existsSync(join(outputDir, 'src', 'main.js'))).toBe(true);
		expect(preserved).toStrictEqual([]);
	});

	test('GIVEN a rerun with i18n disabled AND a different port THEN still removes the pristine i18n entrypoint', async () => {
		await processTemplate(outputDir, makeContext({ i18n: true, port: 3000 }));
		const mainTs = join(outputDir, 'src', 'main.ts');
		expect(await readFile(mainTs, 'utf8')).toContain('@wolfstar/plugin-i18next');

		// The manifest from the first run records port 3000, so the stale file is compared against
		// an exact render with *that* port, not this run's 4000 — otherwise it would look hand-edited.
		const preserved = await processTemplate(outputDir, makeContext({ i18n: false, port: 4000 }));

		expect(preserved).toStrictEqual([]);
		const content = await readFile(mainTs, 'utf8');
		expect(content).not.toContain('@wolfstar/plugin-i18next');
		expect(content).toContain('4000');
	});

	test('GIVEN a rerun with both language and port switched THEN still removes the pristine i18n entrypoint', async () => {
		await processTemplate(outputDir, makeContext({ i18n: true, language: 'ts', port: 3000 }));
		const mainTs = join(outputDir, 'src', 'main.ts');
		expect(await readFile(mainTs, 'utf8')).toContain('@wolfstar/plugin-i18next');

		const preserved = await processTemplate(outputDir, makeContext({ i18n: false, language: 'js', port: 4000 }));

		expect(preserved).toStrictEqual([]);
		expect(existsSync(mainTs)).toBe(false);
		const mainJs = await readFile(join(outputDir, 'src', 'main.js'), 'utf8');
		expect(mainJs).not.toContain('@wolfstar/plugin-i18next');
		expect(mainJs).toContain('4000');
	});

	test('GIVEN the port slot itself was hand-edited THEN preserves the file instead of deleting it', async () => {
		await processTemplate(outputDir, makeContext({ i18n: true, port: 3000 }));
		const mainTs = join(outputDir, 'src', 'main.ts');
		// Only the interpolated port value changes — everything else stays byte-for-byte generated.
		const original = await readFile(mainTs, 'utf8');
		await writeFile(mainTs, original.replace('3000', '5000'), 'utf8');

		const preserved = await processTemplate(outputDir, makeContext({ i18n: false, language: 'js', port: 4000 }));

		expect(preserved).toContain('src/main.ts');
		expect(existsSync(mainTs)).toBe(true);
		expect(await readFile(mainTs, 'utf8')).toContain('5000');
	});

	test('GIVEN a legacy project with no manifest THEN a rerun still removes the pristine i18n entrypoint (best-effort)', async () => {
		await processTemplate(outputDir, makeContext({ i18n: true, language: 'ts', port: 3000 }));
		await rm(join(outputDir, '.create-http-framework.json'), { force: true });

		const preserved = await processTemplate(outputDir, makeContext({ i18n: false, language: 'js', port: 4000 }));

		expect(preserved).toStrictEqual([]);
		expect(existsSync(join(outputDir, 'src', 'main.ts'))).toBe(false);
		const content = await readFile(join(outputDir, 'src', 'main.js'), 'utf8');
		expect(content).not.toContain('@wolfstar/plugin-i18next');
	});

	test('GIVEN a legacy project with no manifest AND a hand-edited entrypoint THEN preserves it and reports its path', async () => {
		await processTemplate(outputDir, makeContext({ i18n: true, language: 'ts' }));
		const mainTs = join(outputDir, 'src', 'main.ts');
		// Edit away from every `{{variable}}` slot, so the wildcard matchers cannot absorb the difference.
		await writeFile(mainTs, `${await readFile(mainTs, 'utf8')}\n// hand-edited by the user\n`, 'utf8');
		await rm(join(outputDir, '.create-http-framework.json'), { force: true });

		const preserved = await processTemplate(outputDir, makeContext({ i18n: false, language: 'js' }));

		expect(preserved).toContain('src/main.ts');
		expect(await readFile(mainTs, 'utf8')).toContain('// hand-edited by the user');
	});

	test('GIVEN a rerun with i18n disabled THEN removes the generated i18next.d.ts declaration', async () => {
		await processTemplate(outputDir, makeContext({ i18n: true }));
		// `generate:i18n` (not processTemplate) writes this in real usage — simulate its output.
		const declaration = join(outputDir, 'src', '@types', 'i18next.d.ts');
		await mkdir(join(outputDir, 'src', '@types'), { recursive: true });
		await writeFile(declaration, 'declare module "i18next" {}\n', 'utf8');

		await processTemplate(outputDir, makeContext({ i18n: false }));

		expect(existsSync(declaration)).toBe(false);
	});
});

describe('gateway, cache and sharder templates', () => {
	let outputDir: string;

	beforeEach(async () => {
		outputDir = await mkdtemp(join(tmpdir(), 'create-http-framework-template-'));
	});

	afterEach(async () => {
		await rm(outputDir, { recursive: true, force: true });
	});

	function makeContext(overrides: Partial<TemplateContext> = {}): TemplateContext {
		return {
			name: 'test-project',
			port: 3000,
			language: 'ts',
			i18n: false,
			subcommands: false,
			subcommandsAdvanced: false,
			testing: false,
			gateway: false,
			cache: false,
			redis: false,
			sharder: false,
			buildTool: 'tsdown',
			...overrides
		};
	}

	const read = (path: string) => readFile(join(outputDir, path), 'utf8');

	test('GIVEN the gateway feature dirs THEN gateway, cache, redis and sharder layer in that order after i18n', () => {
		const dirs = resolveFeatureDirs({
			i18n: true,
			subcommands: false,
			subcommandsAdvanced: false,
			testing: false,
			gateway: true,
			cache: true,
			redis: true,
			sharder: true
		});

		expect(dirs).toStrictEqual(['i18n', 'gateway', 'cache', 'redis', 'sharder']);
	});

	test.each(['ts', 'js'] as const)('GIVEN a %s gateway project THEN main starts a GatewayClient', async (language) => {
		await processTemplate(outputDir, makeContext({ language, gateway: true }));

		const main = await read(`src/main.${language}`);
		expect(main).toContain("import { GatewayClient } from '@wolfstar/plugin-gateway';");
		expect(main).toContain('await client.start({ listen: { address, port } });');
		expect(main).not.toContain('createCache');
		expect(existsSync(join(outputDir, 'compose.yaml'))).toBe(false);
	});

	test.each(['ts', 'js'] as const)('GIVEN a %s in-memory cache THEN lib/cache uses createInMemoryCache only', async (language) => {
		await processTemplate(outputDir, makeContext({ language, gateway: true, cache: true }));

		const cache = await read(`src/lib/cache.${language}`);
		expect(cache).toContain('createInMemoryCache');
		expect(cache).not.toContain('ioredis');
		expect(await read(`src/main.${language}`)).toContain('cache: createCache(),');
		expect(existsSync(join(outputDir, 'compose.yaml'))).toBe(false);
		expect(await read('.env')).not.toContain('REDIS_URL');
	});

	test.each(['ts', 'js'] as const)(
		'GIVEN a %s Redis cache THEN lib/cache uses ioredis and a compose file and REDIS_URL are written',
		async (language) => {
			await processTemplate(outputDir, makeContext({ language, gateway: true, cache: true, redis: true }));

			const cache = await read(`src/lib/cache.${language}`);
			expect(cache).toContain("import { Redis } from 'ioredis';");
			expect(cache).toContain("prefix: 'test-project'");
			expect(await read('compose.yaml')).toContain('redis:8-alpine');
			expect(await read('compose.yaml')).toContain("'127.0.0.1:6379:6379'");
			expect(await read('.env')).toContain('REDIS_URL=redis://localhost:6379');
		}
	);

	test.each(['ts', 'js'] as const)('GIVEN a %s sharder project THEN main is the manager and shard.* runs the gateway client', async (language) => {
		await processTemplate(outputDir, makeContext({ language, gateway: true, sharder: true }));

		expect(await read(`src/main.${language}`)).toContain('new ShardManager(');
		const shard = await read(`src/shard.${language}`);
		expect(shard).toContain('new GatewayClient({');
		expect(shard).toContain('new ShardClient()');
		expect(await read('.env')).toContain('SHARDER_CLUSTERS=2');
	});

	// The manager spawns the next worker only once this one reports ready and kills one that has not at
	// `spawn.timeout`, so a worker the layout assigned no gateway shard to has to report in on its own.
	test.each(['ts', 'js'] as const)(
		'GIVEN a %s sharder project THEN a worker with no assigned shard reports ready immediately',
		async (language) => {
			await processTemplate(outputDir, makeContext({ language, gateway: true, sharder: true }));

			const shard = await read(`src/shard.${language}`);
			expect(shard).toContain('if (pending === 0) void shard.ready();');
			expect(shard.indexOf('if (pending === 0) void shard.ready();')).toBeLessThan(shard.indexOf("client.on('shardReady'"));
		}
	);

	test('GIVEN i18n and the gateway THEN the GatewayClient gets the i18n options and the plugin is registered', async () => {
		await processTemplate(outputDir, makeContext({ i18n: true, gateway: true }));

		const main = await read('src/main.ts');
		expect(main).toContain('plugins: [i18nPlugin()]');
		expect(main).toContain("defaultName: 'en-US'");
	});

	test('GIVEN vite THEN main loads the commands explicitly and starts without scanning a directory', async () => {
		await processTemplate(outputDir, makeContext({ buildTool: 'vite', subcommands: true }));

		const main = await read('src/main.ts');
		expect(main).toContain("import { PingCommand } from './commands/ping.js';");
		expect(main).toContain("import { MathCommand } from './commands/math.js';");
		expect(main).toContain("await container.stores.loadPiece({ name: 'math', piece: MathCommand, store: 'commands' });");
		expect(main).toContain('await client.load({ baseUserDirectory: null });');
		expect(main).toContain('await client.listen({ address, port });');
	});

	test('GIVEN vite and the advanced subcommands THEN loads the settings command, not math', async () => {
		await processTemplate(outputDir, makeContext({ buildTool: 'vite', subcommandsAdvanced: true }));

		const main = await read('src/main.ts');
		expect(main).toContain("import { SettingsCommand } from './commands/settings.js';");
		expect(main).not.toContain('MathCommand');
	});

	test('GIVEN vite and the gateway THEN start loads no directory', async () => {
		await processTemplate(outputDir, makeContext({ buildTool: 'vite', gateway: true }));

		const main = await read('src/main.ts');
		expect(main).toContain("import { PingCommand } from './commands/ping.js';");
		expect(main).toContain('await client.start({ listen: { address, port }, load: { baseUserDirectory: null } });');
	});

	test('GIVEN vite-nitro THEN main exports the function that makes the client, and imports no command', async () => {
		await processTemplate(outputDir, makeContext({ buildTool: 'vite-nitro' }));

		const main = await read('src/main.ts');
		expect(main).toContain('export default async function start()');
		expect(main).toContain('await client.load();');
		expect(main).toContain('await client.listen({ address, port });');
		expect(main).toContain('createStarsBanner');
		expect(main).not.toContain('PingCommand');
		expect(await read('.env')).toContain('HTTP_PORT=3000');
		expect(await read('.gitignore')).toContain('.output/');
		expect(await read('.gitignore')).not.toContain('.wrangler/');
		expect(await read('README.md')).toContain('`npm start`');
	});

	test('GIVEN vite-nitro and i18n THEN the client gets the i18n options', async () => {
		await processTemplate(outputDir, makeContext({ buildTool: 'vite-nitro', i18n: true }));

		const main = await read('src/main.ts');
		expect(main).toContain('plugins: [i18nPlugin()]');
		expect(main).toContain("defaultLanguageDirectory: new URL('locales', import.meta.url).pathname");
	});

	test('GIVEN the Cloudflare preset THEN the entry prints no banner and the documents explain the deploy', async () => {
		await processTemplate(outputDir, makeContext({ buildTool: 'vite-nitro', preset: 'cloudflare-module' }));

		const main = await read('src/main.ts');
		expect(main).toContain('export default async function start()');
		expect(main).not.toContain('createStarsBanner');
		expect(await read('.gitignore')).toContain('.wrangler/');
		for (const file of ['README.md', 'AGENTS.md']) {
			const content = await read(file);
			expect(content).toContain('npm run deploy');
			expect(content).not.toContain('`npm start`');
		}
	});

	test('GIVEN vite-nitro and the gateway THEN the client starts as a node:http bot does, with no default export', async () => {
		await processTemplate(outputDir, makeContext({ buildTool: 'vite-nitro', gateway: true }));

		const main = await read('src/main.ts');
		expect(main).toContain('await client.start({ listen: { address, port } });');
		expect(main).not.toContain('export default');
		expect(main).not.toContain('PingCommand');
		for (const file of ['README.md', 'AGENTS.md']) expect(await read(file)).not.toContain('`src/main.ts` exports');
	});

	test('GIVEN a JavaScript project THEN the build tool is ignored', async () => {
		await processTemplate(outputDir, makeContext({ language: 'js', buildTool: 'vite-nitro' }));

		const main = await read('src/main.js');
		expect(main).toContain('await client.load();');
		expect(main).not.toContain('export default');
	});

	test('GIVEN a rerun with the gateway disabled THEN removes the pristine shard and cache files', async () => {
		await processTemplate(outputDir, makeContext({ gateway: true, cache: true, redis: true, sharder: true }));
		await processTemplate(outputDir, makeContext());

		expect(existsSync(join(outputDir, 'src', 'shard.ts'))).toBe(false);
		expect(existsSync(join(outputDir, 'src', 'lib', 'cache.ts'))).toBe(false);
		expect(existsSync(join(outputDir, 'compose.yaml'))).toBe(false);
		expect(await read('src/main.ts')).not.toContain('plugin-gateway');
	});
});
