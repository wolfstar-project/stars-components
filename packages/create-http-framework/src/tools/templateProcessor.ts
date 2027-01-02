import Handlebars from 'handlebars';
import { existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFile } from './fileSystem.js';
import { isCloudflareBuild, isNitroBuild, isViteBuild, type BuildTool, type Language, type Preset } from './options.js';

const templateDir = join(fileURLToPath(import.meta.url), '../..', 'template');
const baseDir = join(templateDir, 'base');
const featuresDir = join(templateDir, 'features');

/**
 * Records the `TemplateContext` used for the last successful {@link processTemplate} run. Reruns
 * use it to compare a stale file against an *exact* rendering of whatever produced it, so a
 * genuinely pristine file is recognized regardless of what `--port`/name/`--language` changed this
 * run, while a hand-edit — however small, even a single digit inside what would otherwise be a
 * `{{port}}` slot — still fails the comparison and is preserved. See {@link removeStaleGeneratedFiles}
 * for the (deliberately less precise) fallback used when this manifest is missing.
 */
const manifestFilename = '.create-http-framework.json';

function readManifest(outputDir: string): TemplateContext | undefined {
	try {
		return JSON.parse(readFileSync(join(outputDir, manifestFilename), 'utf-8')) as TemplateContext;
	} catch {
		return undefined;
	}
}

function writeManifest(outputDir: string, context: TemplateContext): void {
	writeFile(join(outputDir, manifestFilename), `${JSON.stringify(context, null, '\t')}\n`);
}

/**
 * `@wolfstar/i18next-type-generator` writes this file when the CLI runs it after `processTemplate`
 * (see `index.ts`). It isn't part of the Handlebars template set — its content is derived from the
 * project's own locale keys, not from a static source file — so {@link removeStaleGeneratedFiles}
 * has no candidate to diff it against and would never touch it, manifest or not. Delete it directly
 * whenever i18n is disabled: it's pure `generate:i18n` output, never meant to be hand-edited.
 */
function removeI18nDeclaration(outputDir: string): void {
	const target = join(outputDir, 'src', '@types', 'i18next.d.ts');
	if (!existsSync(target)) return;

	rmSync(target);
	const typesDir = dirname(target);
	if (existsSync(typesDir) && readdirSync(typesDir).length === 0) rmSync(typesDir, { recursive: true });
}

/**
 * The files that describe a project to coding agents, the varlock schema and the types varlock generates from it. A project often has its own already, and
 * unlike the sources they are not something a rerun can merge: an existing one is only replaced when this generator
 * wrote it and nobody edited it since.
 */
const USER_OWNED_FILES = new Set(['AGENTS.md', 'llms.txt', '.env.schema', 'src/@types/env.d.ts']);

/**
 * Owned by a tool, not by the user: varlock overwrites it whenever it loads the schema. It is kept as it is, without the
 * "delete it and run again" report, which would only bring back the stand-in.
 */
const TOOL_GENERATED_FILES = new Set(['src/@types/env.d.ts']);

/** Context for the Handlebars source files. Config files (package.json, tsconfig, …) are generated in projectFiles.ts. */
export interface TemplateContext {
	name: string;
	port: number;
	language: Language;
	i18n: boolean;
	subcommands: boolean;
	subcommandsAdvanced: boolean;
	testing: boolean;
	gateway: boolean;
	cache: boolean;
	redis: boolean;
	sharder: boolean;
	/** Whether to scaffold a varlock `.env.schema` (`--env varlock`) and derive `Env` from it. Optional: older manifests lack it. */
	varlock?: boolean;
	/** Only meaningful when `language === 'ts'`. */
	buildTool: BuildTool;
	/** The Nitro preset the project was generated for. Optional: older manifests lack it. */
	preset?: Preset;
	/** Whether `stars dev` opens a public tunnel (`dev.tunnel` in `stars.config`). Optional: older manifests lack it. */
	tunnel?: boolean;
	/**
	 * Whether the generator relies on `stars` registering `env` in the entry (compatibility version 5). Optional so a
	 * manifest written before it existed renders `src/lib/setup` the way it was generated: loading the env by hand.
	 */
	autoEnv?: boolean;
	/**
	 * The `future.compatibilityVersion` the project was generated for. Optional: a manifest without it was written for
	 * version 5 or below, whose files (a root `tsconfig.json` extending `.stars/tsconfig.json`) stay recognisable as the
	 * generator's own output when a rerun moves the project to 6.
	 */
	compatibilityVersion?: number;
}

/** A command a Vite build imports and loads explicitly, since there is no `commands` directory to scan. */
interface CommandImport {
	className: string;
	file: string;
}

/**
 * What the Handlebars sources see: the persisted {@link TemplateContext} plus values derived from it. Deriving at render
 * time keeps the manifest small and lets manifests written before these fields existed still render.
 */
function toRenderContext(context: TemplateContext): TemplateContext & {
	typescript: boolean;
	vite: boolean;
	nitro: boolean;
	cloudflare: boolean;
	autoImports: boolean;
	registersEnv: boolean;
	typecheckScript: boolean;
	commands: CommandImport[];
} {
	const typescript = context.language === 'ts';
	const commands: CommandImport[] = [{ className: 'PingCommand', file: 'ping' }];
	if (context.subcommandsAdvanced) commands.push({ className: 'SettingsCommand', file: 'settings' });
	else if (context.subcommands) commands.push({ className: 'MathCommand', file: 'math' });

	return {
		...context,
		typescript,
		// Nitro finds the pieces by itself, so only a plain Vite project loads them from its entry.
		vite: typescript && context.buildTool === 'vite',
		nitro: typescript && isNitroBuild(context.buildTool),
		cloudflare: isCloudflareBuild(context),
		// Auto imports run through the bundlers: `tsc` and JavaScript projects import by hand.
		autoImports: typescript && (context.buildTool === 'tsdown' || isViteBuild(context.buildTool)),
		// `stars` registers `env` in the entry of tsdown and Vite builds; Nitro leaves it off by default, and `tsc` or
		// a JavaScript entry never pass through the transform, so those keep loading the environment themselves.
		registersEnv: Boolean(context.autoEnv) && typescript && (context.buildTool === 'tsdown' || context.buildTool === 'vite'),
		// The `typecheck` script of `projectFiles.ts`; a manifest without the version renders as it did before it existed.
		typecheckScript: typescript && (context.buildTool === 'tsdown' || isViteBuild(context.buildTool)) && (context.compatibilityVersion ?? 5) >= 6,
		commands
	};
}

function walkDir(dir: string): string[] {
	const entries = readdirSync(dir);
	const files: string[] = [];

	for (const entry of entries) {
		const fullPath = join(dir, entry);
		if (statSync(fullPath).isDirectory()) {
			files.push(...walkDir(fullPath));
		} else {
			files.push(fullPath);
		}
	}

	return files;
}

/**
 * Resolves which `template/features/*` directories should be layered on top of `template/base/`,
 * in application order. Later entries overwrite earlier ones (and `base/`) on path collisions.
 */
export function resolveFeatureDirs(
	ctx: Pick<TemplateContext, 'i18n' | 'subcommands' | 'subcommandsAdvanced' | 'testing'> &
		Partial<Pick<TemplateContext, 'gateway' | 'cache' | 'redis' | 'sharder' | 'varlock'>>
): string[] {
	const dirs: string[] = [];
	if (ctx.i18n) dirs.push('i18n');
	// `gateway` replaces `main.*` with a `GatewayClient` entry, `sharder` replaces it once more with the manager entry.
	if (ctx.gateway) dirs.push('gateway');
	if (ctx.cache) dirs.push('cache');
	if (ctx.redis) dirs.push('redis');
	if (ctx.sharder) dirs.push('sharder');
	// Replaces `src/lib/types/augments.ts`: `Env` comes from the schema instead of being declared by hand.
	if (ctx.varlock) dirs.push('varlock');
	if (ctx.subcommandsAdvanced) {
		dirs.push(ctx.i18n ? 'subcommands-advanced-i18n' : 'subcommands-advanced');
	} else if (ctx.subcommands) {
		dirs.push(ctx.i18n ? 'subcommands-i18n' : 'subcommands');
	}
	if (ctx.testing) {
		dirs.push('testing');
		// `applyLocalizedBuilder` requires `container.i18n` to be initialized, so the generated
		// `tests/ping.test.*` needs to register the i18next plugin and pass the same `i18n` client
		// option as `src/main.*` — layer that overlay on top of the plain `testing` directory instead
		// of duplicating `vitest.config.*`/`vitest.setup.*`, which don't change with i18n.
		if (ctx.i18n) dirs.push('testing-i18n');
	}
	return dirs;
}

/** The output-relative path a source file under a template root resolves to for the given language, or `null` if the file doesn't apply to that language. */
function toOutputRelative(root: string, absoluteSource: string, language: Language): string | null {
	const relativePath = relative(root, absoluteSource);

	if (language === 'js' && relativePath.endsWith('.ts.hbs')) return null;
	if (language === 'ts' && relativePath.endsWith('.js.hbs')) return null;

	return relativePath.endsWith('.hbs') ? relativePath.slice(0, -'.hbs'.length) : relativePath;
}

/** The set of output-relative paths that writing `root` for `language` would produce. */
function collectOutputPaths(root: string, language: Language): Set<string> {
	const paths = new Set<string>();
	for (const absoluteSource of walkDir(root)) {
		const outputRelative = toOutputRelative(root, absoluteSource, language);
		if (outputRelative !== null) paths.add(outputRelative);
	}
	return paths;
}

function renderSource(absoluteSource: string, context: TemplateContext): string {
	const rawContent = readFileSync(absoluteSource, 'utf-8');
	return absoluteSource.endsWith('.hbs') ? Handlebars.compile(rawContent)(toRenderContext(context)) : rawContent;
}

function escapeRegExp(text: string): string {
	return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** True unless `rawSource` uses a Handlebars block helper (`{{#if}}`, `{{#each}}`, …) — see {@link buildStaleFileMatcher}. */
function isSimpleInterpolationOnly(rawSource: string): boolean {
	return !/\{\{[#/]/.test(rawSource);
}

/**
 * Builds a *legacy-migration-only* fallback matcher for what `absoluteSource` could have rendered
 * to, treating each `{{variable}}` interpolation as an unrestricted wildcard. This is deliberately
 * imprecise — a hand-edit confined to what would otherwise be a `{{port}}` slot (e.g. the user
 * changing just the fallback port number) is indistinguishable from a stale-but-pristine file and
 * gets deleted. It only runs when there's no manifest to compare against exactly (see
 * {@link removeStaleGeneratedFiles}), which is limited to projects generated before the manifest
 * existed — every run after this one writes a manifest, closing the gap for good.
 *
 * `null` for files with block helpers (`{{#if}}`, …), which can't be turned into a simple wildcard
 * pattern this way; the caller compares those against {@link buildLegacyVariantMatchers} instead.
 */
function buildStaleFileMatcher(absoluteSource: string): RegExp | null {
	const rawContent = readFileSync(absoluteSource, 'utf-8');
	if (!absoluteSource.endsWith('.hbs')) return new RegExp(`^${escapeRegExp(rawContent)}$`);
	if (!isSimpleInterpolationOnly(rawContent)) return null;

	const literalChunks = rawContent.split(/\{\{\s*[\w.]+\s*\}\}/g).map(escapeRegExp);
	return new RegExp(`^${literalChunks.join('[\\s\\S]*?')}$`);
}

/**
 * Matchers for a source using block helpers (`main.*` is the one that matters), covering exactly the ways the generator
 * that predated the manifest could have written it: `tsdown`, with or without i18n, and none of the later features.
 * Anything older than that renders differently and is preserved rather than cleaned, which is the safe direction to
 * be wrong in. Like {@link buildStaleFileMatcher} it leaves the interpolated name and port as wildcards, by rendering
 * placeholders there.
 */
function buildLegacyVariantMatchers(absoluteSource: string, context: TemplateContext): RegExp[] {
	const placeholder = '\u0000';
	const legacy = {
		...context,
		name: placeholder,
		port: placeholder as unknown as number,
		gateway: false,
		cache: false,
		redis: false,
		sharder: false,
		autoEnv: false
	};
	return [false, true].map((i18n) => {
		const rendered = renderSource(absoluteSource, { ...legacy, buildTool: 'tsdown', i18n });
		return new RegExp(`^${rendered.split(placeholder).map(escapeRegExp).join('[\\s\\S]*?')}$`);
	});
}

/**
 * Maps every output-relative path `root` could ever produce — for either language — to the source
 * file(s) that render it. Unlike {@link collectOutputPaths} this ignores `context.language`, so it
 * also surfaces paths left behind by a previous run under the *other* language (e.g. `src/main.ts`
 * after rerunning with `--language js`).
 */
function collectCandidateSources(root: string): Map<string, string[]> {
	const candidates = new Map<string, string[]>();
	for (const absoluteSource of walkDir(root)) {
		const relativePath = relative(root, absoluteSource);
		const outputRelative = relativePath.endsWith('.hbs') ? relativePath.slice(0, -'.hbs'.length) : relativePath;
		const sources = candidates.get(outputRelative);
		if (sources) sources.push(absoluteSource);
		else candidates.set(outputRelative, [absoluteSource]);
	}
	return candidates;
}

/**
 * When re-running against a non-empty `outputDir` (`--ignore`), files written by a previous run
 * survive even after the feature that produced them is disabled, or the project's language is
 * switched — `processTemplate` only ever (re)writes the paths the *current* selections produce, it
 * never deletes. Left behind, those files can keep importing packages that `writeProjectFiles` just
 * dropped from `package.json` (e.g. `@wolfstar/plugin-i18next`), breaking install/build.
 *
 * Deletes any known generator output path that isn't produced by `base/` or an active feature this
 * run, but only when the file on disk still matches what the generator would have written for it —
 * i.e. it wasn't hand-edited since. Hand-edited files are left in place (and their paths returned)
 * so the caller can warn instead of silently discarding user work.
 *
 * When a manifest is present, the comparison is an *exact* render of the candidate against the
 * context recorded there — the one that actually produced the file — so it's precise even after
 * `--port`/name/`--language` changed this run, and still catches a hand-edit as small as one digit.
 * When it's missing (a project generated before the manifest existed), falls back to
 * {@link buildStaleFileMatcher}'s wildcard comparison: less precise (a hand-edit confined to a
 * `{{variable}}` slot won't be caught), but still correctly cleans up the common case instead of
 * leaving a dangling import forever. That gap closes after this run, which always writes a manifest.
 */
function removeStaleGeneratedFiles(outputDir: string, context: TemplateContext): string[] {
	const manifestContext = readManifest(outputDir);

	const keepPaths = collectOutputPaths(baseDir, context.language);
	for (const feature of resolveFeatureDirs(context)) {
		for (const path of collectOutputPaths(join(featuresDir, feature), context.language)) keepPaths.add(path);
	}

	const candidates = collectCandidateSources(baseDir);
	for (const feature of readdirSync(featuresDir)) {
		for (const [path, sources] of collectCandidateSources(join(featuresDir, feature))) {
			const existing = candidates.get(path);
			if (existing) existing.push(...sources);
			else candidates.set(path, sources);
		}
	}

	const preserved: string[] = [];
	for (const [path, sources] of candidates) {
		if (keepPaths.has(path)) continue;
		// Whether varlock is on follows the schema on disk (see `processTemplate`), so it is never a leftover to clean up.
		if (path === '.env.schema') continue;

		const target = join(outputDir, path);
		if (!existsSync(target)) continue;

		const actual = readFileSync(target, 'utf-8');
		const isUnmodifiedGeneratorOutput = manifestContext
			? sources.some((source) => renderSource(source, manifestContext) === actual)
			: sources.some((source) => {
					const matcher = buildStaleFileMatcher(source);
					return (matcher ? [matcher] : buildLegacyVariantMatchers(source, context)).some((candidate) => candidate.test(actual));
				});
		if (isUnmodifiedGeneratorOutput) rmSync(target);
		else if (!TOOL_GENERATED_FILES.has(path.split(sep).join('/'))) preserved.push(path);
	}

	return preserved;
}

/**
 * Walks `root` and writes every file into `outputDir`, preserving the relative path.
 *
 * - `*.ts.hbs` / `*.js.hbs` files are skipped unless they match `context.language`.
 * - Other `*.hbs` files (e.g. `.env.hbs`, `.gitignore.hbs`, `README.md.hbs`) are compiled unconditionally.
 * - Non-`.hbs` files (e.g. static locale JSON under a feature's `src/locales/**`) are copied verbatim —
 *   no extension stripped, no Handlebars compilation.
 */
function processDir(root: string, outputDir: string, context: TemplateContext, keep?: (outputRelative: string, content: string) => boolean): void {
	for (const absoluteSource of walkDir(root)) {
		// Source files exist in both `.ts.hbs` and `.js.hbs` variants — keep only the chosen language.
		const outputRelative = toOutputRelative(root, absoluteSource, context.language);
		if (outputRelative === null) continue;

		const rawContent = readFileSync(absoluteSource, 'utf-8');
		const isHandlebars = absoluteSource.endsWith('.hbs');
		const outputPath = join(outputDir, outputRelative);
		const content = isHandlebars ? Handlebars.compile(rawContent)(toRenderContext(context)) : rawContent;
		if (keep?.(outputRelative, content)) continue;
		writeFile(outputPath, content);
	}
}

/**
 * Settles whether the varlock scaffold applies, from the schema that is on disk rather than from the flag alone:
 * - a schema this generator wrote earlier (the manifest says so) keeps varlock on without the flag, so a rerun does not
 *   take `Env` away from a schema that is still there, and deleting the schema is how to turn it off;
 * - a schema somebody else wrote is kept as it is and `Env` stays hand-written, because the types the scaffold derives
 *   `Env` from are only generated when the schema asks for them.
 */
function resolveVarlock(
	outputDir: string,
	context: TemplateContext,
	manifestContext: TemplateContext | undefined,
	onKept: ((path: string) => void) | undefined
): TemplateContext {
	if (!existsSync(join(outputDir, '.env.schema'))) return context;
	if (manifestContext?.varlock) return { ...context, varlock: true };
	if (!context.varlock) return context;

	onKept?.('.env.schema');
	return { ...context, varlock: false };
}

/**
 * Renders `template/base/` into `outputDir`, then layers the feature directories resolved by
 * {@link resolveFeatureDirs} on top, in order — feature files overwrite base files at the same
 * output-relative path (e.g. `features/i18n/src/main.ts.hbs` overwrites `base/src/main.ts.hbs`).
 *
 * @param onKept Called with each of `AGENTS.md`/`llms.txt`/`.env.schema` that was left as it is, because it exists and is not this
 * generator's own unedited output.
 * @returns Output-relative paths that looked stale (belong to a disabled feature or the other
 * language) but were left in place because they'd been hand-edited since the last run.
 */
export async function processTemplate(outputDir: string, requested: TemplateContext, onKept?: (path: string) => void): Promise<string[]> {
	// Read before anything is written: it is what tells a file this generator wrote from one somebody wrote.
	const manifestContext = readManifest(outputDir);
	const context = resolveVarlock(outputDir, requested, manifestContext, onKept);
	const preserved = removeStaleGeneratedFiles(outputDir, context);
	if (!context.i18n) removeI18nDeclaration(outputDir);

	const keepEdited = (root: string) => (outputRelative: string, content: string) => {
		// `relative` yields backslashes on Windows; the set is written with forward slashes.
		const key = outputRelative.split(sep).join('/');
		if (!USER_OWNED_FILES.has(key)) return false;
		const target = join(outputDir, outputRelative);
		if (!existsSync(target)) return false;

		const actual = readFileSync(target, 'utf-8');
		const source = join(root, `${outputRelative}.hbs`);
		const pristine =
			actual === content || (manifestContext !== undefined && existsSync(source) && renderSource(source, manifestContext) === actual);
		if (!pristine && !TOOL_GENERATED_FILES.has(key)) onKept?.(key);
		return !pristine;
	};

	processDir(baseDir, outputDir, context, keepEdited(baseDir));

	for (const feature of resolveFeatureDirs(context)) {
		const root = join(featuresDir, feature);
		processDir(root, outputDir, context, keepEdited(root));
	}

	writeManifest(outputDir, context);

	return preserved;
}
