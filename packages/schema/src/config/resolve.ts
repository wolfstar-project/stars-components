import { existsSync, readFileSync, statSync } from 'node:fs';
import * as nodeUtil from 'node:util';
import { basename, dirname, extname, isAbsolute, join, relative, resolve } from 'node:path';
import type { Diagnostic } from 'nostics';
import type {
	StarsBuildTool,
	StarsCodegenConfig,
	StarsConfig,
	StarsDevConfig,
	StarsExperimentalConfig,
	StarsLogLevel,
	StarsTunnelProvider,
	StarsTypechecker
} from '../types/config.js';
import { EMPTY_MODULES_RUNTIME, type ModulesRuntime, type ResolvedModuleEntry } from '../types/modules.js';
import {
	LEGACY_COMPATIBILITY_VERSION,
	SPLIT_TSCONFIG_VERSION,
	STARS_CONFIG_TSDOWN_VERSION,
	resolveFuture,
	type ResolvedFutureConfig
} from './compatibility.js';
import { resolveEnv, type ResolvedEnvConfig } from './env.js';
import { configDiagnostics } from './errors.js';
import { resolveHooks, type ResolvedHooksConfig } from './hooks.js';
import { pickModuleOptions } from './module-options.js';
import { resolveModules } from './modules.js';
import { Validator } from './validator.js';

export type { ResolvedFutureConfig } from './compatibility.js';

export interface PackageJsonLike {
	name?: string;
	/** `tsdown` reads its options from here as well as from a `tsdown.config.*`. */
	tsdown?: unknown;
	version?: string;
	main?: string;
	type?: string;
	scripts?: Record<string, string>;
	dependencies?: Record<string, string>;
	devDependencies?: Record<string, string>;
}

export interface ResolvedBuildConfig {
	readonly tool: StarsBuildTool;
	/** Absolute output directory. */
	readonly outDir: string;
	/**
	 * Absolute `tsconfig` used by `tsc` and `tsdown`, `null` for the other tools. From `future.compatibilityVersion` 6
	 * the `tsdown` default is the generated {@link DEFAULT_APP_TSCONFIG}, which `stars prepare` writes before a build.
	 */
	readonly tsconfig: string | null;
	/** Absolute path of the file `node` runs, i.e. the built entry (or the entry itself when `tool` is `none`). */
	readonly output: string;
	/**
	 * Absolute path of the build tool's own configuration file (`tsdown.config.*`, `vite.config.*`), `null` when the
	 * tool has none — which is always the case for `tsdown` from `future.compatibilityVersion` 4 on, where the build is
	 * configured from `stars.config` alone.
	 */
	readonly configFile: string | null;
}

export interface ResolvedTypecheckConfig {
	readonly enabled: boolean;
	/** Absolute `tsconfig.json` the dev type checker runs against, `null` when it could not be found. */
	readonly tsconfig: string | null;
	/**
	 * Every project `stars typecheck` checks. From `future.compatibilityVersion` 6 that is the generated app and node
	 * configs of a `tsdown` or `vite` project, and the project's own tsconfig plus the node config for `tsc` and `none`;
	 * a configured `tsconfig` is checked alone, and below 6 the single tsconfig is.
	 */
	readonly projects: readonly string[];
	/** The type checker to run, with `'auto'` already resolved. */
	readonly checker: StarsTypechecker;
}

export type ResolvedTunnelConfig =
	| { readonly mode: 'off' }
	/** A tunnel the CLI opens through `provider`, whose hostname is only known once it is up unless `domain` reserves one. */
	| {
			readonly mode: 'quick';
			readonly provider: StarsTunnelProvider;
			/** The ngrok domain to bind, `null` for the provider's own hostname. */
			readonly domain: string | null;
			readonly path: string;
			readonly updateEndpoint: boolean;
	  }
	/** An https URL the user already serves. */
	| { readonly mode: 'url'; readonly url: string; readonly path: string; readonly updateEndpoint: boolean };

export interface ResolvedDevLogsConfig {
	/** The channels shown at start, `null` for every channel. */
	readonly channels: readonly string[] | null;
	readonly levels: readonly StarsLogLevel[];
	/** Absolute directory of the per-run log files, `null` when disabled. */
	readonly dir: string | null;
	readonly keep: number;
}

export interface ResolvedDevCommandsConfig {
	readonly refresh: 'prompt' | 'auto' | 'off';
}

export interface ResolvedTuiConfig {
	readonly style: 'nuxt-style' | 'dashboard' | 'none' | null;
}

export interface ResolvedDevConfig {
	readonly banner: readonly string[] | false | null;
	readonly layout: 'auto' | 'dashboard' | 'panel';
	readonly portConflict: 'prompt' | 'next' | 'error' | 'continue';
	readonly mouse: boolean;
	readonly logs: ResolvedDevLogsConfig;
	readonly commands: ResolvedDevCommandsConfig;
	readonly hmr: boolean;
	readonly watch: readonly string[];
	readonly ignore: readonly string[];
	readonly debounce: number;
	readonly env: Readonly<Record<string, string>>;
	readonly nodeArgs: readonly string[];
	readonly args: readonly string[];
	readonly url: string | null;
	/** Explicit URLs are for display/health and may point at a proxy rather than the bot listener. */
	readonly urlSource: 'explicit' | 'inferred';
	/** Raw listener port; stars dev validates it at startup, other commands can still inspect/build the project. */
	readonly listener: { readonly port: string; readonly source: 'dev.env' | 'environment' | 'project' | 'default' };
	readonly health: string | null;
	readonly killTimeout: number;
	readonly typecheck: ResolvedTypecheckConfig;
	readonly tunnel: ResolvedTunnelConfig;
	/** Absolute path of the file the dev session's logs are mirrored into, `null` when disabled. */
	readonly logFile: string | null;
}

export interface ResolvedNitroConfig {
	readonly [option: string]: unknown;
	/** The preset to build for, `null` to let Nitro detect the host (`node-server` when it finds none). */
	readonly preset: string | null;
}

export interface ResolvedCloudflareConfig {
	readonly durableObject: boolean;
	/** The ID of the Hyperdrive behind each environment variable. */
	readonly hyperdrive: Readonly<Record<string, string>>;
}

export interface ResolvedExperimentalConfig {
	readonly enableVite: boolean;
	readonly enableExternalVite: boolean;
	readonly enableNitro: boolean;
	readonly nitro: ResolvedNitroConfig;
}

export interface ResolvedImportsConfig {
	readonly enabled: boolean;
	/** Directory glob patterns, relative to the project root (the way `unimport` scans them). */
	readonly dirs: readonly string[];
	readonly presets: readonly string[];
	readonly exclude: readonly string[];
	/** Absolute path of the generated declaration file. */
	readonly dts: string;
}

export interface ResolvedI18nCodegenConfig {
	readonly locales: string;
	readonly output: string;
}

export interface ResolvedCommandsCodegenConfig {
	/** Absolute path of the generated declaration file. */
	readonly output: string;
}

export interface ResolvedCodegenConfig {
	readonly i18n: ResolvedI18nCodegenConfig | null;
	readonly commands: ResolvedCommandsCodegenConfig | null;
}

export interface ResolvedStarsConfig {
	/** Absolute path of the configuration file, `null` when running on defaults. */
	readonly configFile: string | null;
	/** The directory the CLI was invoked from. */
	readonly cwd: string;
	/** Absolute project root. */
	readonly root: string;
	readonly packageJson: PackageJsonLike | null;
	/** Absolute source entry. */
	readonly entry: string;
	readonly build: ResolvedBuildConfig;
	readonly dev: ResolvedDevConfig;
	readonly tui: ResolvedTuiConfig;
	readonly codegen: ResolvedCodegenConfig;
	readonly imports: ResolvedImportsConfig;
	readonly env: ResolvedEnvConfig;
	/** The `hooks` block, flattened to full hook names (`build:done`). */
	readonly hooks: ResolvedHooksConfig;
	/** The `modules` block, normalised. */
	readonly modules: readonly ResolvedModuleEntry[];
	/**
	 * The top-level keys of `stars.config` that are not built in, as written. They belong to the modules that claim
	 * them with `meta.configKey`, which the schema cannot know yet, so nothing is validated here: the host reports the
	 * keys no installed module claimed with `assertModuleOptionsClaimed`.
	 */
	readonly moduleOptions: Readonly<Record<string, unknown>>;
	/** What the installed modules contributed. Empty until the CLI ran their `setup`. */
	readonly runtime: ModulesRuntime;
	readonly experimental: ResolvedExperimentalConfig;
	readonly cloudflare: ResolvedCloudflareConfig;
	readonly future: ResolvedFutureConfig;
	/** Raw options merged into `vite.config.*`. */
	readonly vite: Readonly<Record<string, unknown>>;
	/** The `tsdown` build's options: merged over `tsdown.config.*` at compatibility version 3, the whole build from 4 on. */
	readonly tsdown: Readonly<Record<string, unknown>>;
	/** Non-fatal diagnostics (e.g. an end-of-life compatibility version), for the host to report. */
	readonly warnings: readonly Diagnostic[];
}

export interface ResolveConfigOptions {
	cwd: string;
	configFile: string | null;
	config: StarsConfig;
	env?: NodeJS.ProcessEnv;
	/**
	 * The variables the bot will load, when the host resolved them itself (e.g. through `varlock load`). Used instead
	 * of the project's env files for the defaults read from them, such as the `dev.url` port.
	 */
	projectEnv?: Readonly<Record<string, string>>;
	/** The Nitro preset the host asks for (`stars build --preset`). It wins over the environment and the configuration. */
	nitroPreset?: string;
}

export const DEFAULT_ENTRIES = ['src/main.ts', 'src/main.js', 'src/index.ts', 'src/index.js'] as const;
export const DEFAULT_IGNORE = ['**/node_modules/**', '**/dist/**', '**/.git/**'] as const;
export const DEFAULT_DEBOUNCE = 150;
export const DEFAULT_KILL_TIMEOUT = 5000;
export const DEFAULT_NODE_ARGS = ['--enable-source-maps'] as const;
export const DEFAULT_DEV_PORT = 3000;
export const DEFAULT_I18N_LOCALES = 'src/locales/en-US';
export const DEFAULT_I18N_OUTPUT = 'src/@types/i18next.d.ts';
export const DEFAULT_COMMANDS_OUTPUT = 'src/@types/commands.d.ts';
export const DEFAULT_IMPORTS_DIRS = ['src/lib/**', 'src/utils/**'] as const;
export const DEFAULT_IMPORTS_PRESETS = ['@wolfstar/http-framework', '@wolfstar/decorators', '@wolfstar/env-utilities'] as const;
export const DEFAULT_IMPORTS_DTS = '.stars/imports.d.ts';
export const DEFAULT_DEV_LOG_FILE = '.stars/dev.log';
/** The generated tsconfig of the bot sources, written from `future.compatibilityVersion` 6 on. */
export const DEFAULT_APP_TSCONFIG = '.stars/tsconfig.app.json';
/** The generated tsconfig of the project root files that run in Node, written from `future.compatibilityVersion` 6 on. */
export const DEFAULT_NODE_TSCONFIG = '.stars/tsconfig.node.json';
export const DEFAULT_TUNNEL_PATH = '/';
/** Every service `dev.tunnel.provider` accepts. */
export const TUNNEL_PROVIDERS = ['cloudflared', 'ngrok'] as const satisfies readonly StarsTunnelProvider[];
export const DEFAULT_TUNNEL_PROVIDER = 'cloudflared' satisfies StarsTunnelProvider;
/** Every level `dev.logs.levels` accepts, from the most verbose to the most severe. */
export const LOG_LEVELS = ['trace', 'debug', 'info', 'warn', 'error'] as const satisfies readonly StarsLogLevel[];
/** `trace` is the per-request noise: it starts hidden, and the dev UI turns it on. */
export const DEFAULT_LOG_LEVELS = ['error', 'warn', 'info', 'debug'] as const satisfies readonly StarsLogLevel[];
export const DEFAULT_LOGS_KEEP = 10;

const BUILD_TOOLS = new Set<string>(['tsdown', 'tsc', 'none', 'vite', 'auto']);
const TYPECHECKERS = new Set<string>(['tsc', 'golar', 'tsz', 'auto']);
const DEV_LAYOUTS = ['auto', 'dashboard', 'panel'] as const;
const COMMAND_REFRESH_MODES = ['prompt', 'auto', 'off'] as const;
const VITE_CONFIG_FILES = ['vite.config.ts', 'vite.config.mts', 'vite.config.cts', 'vite.config.js', 'vite.config.mjs', 'vite.config.cjs'];
const TSDOWN_CONFIG_FILES = [
	'tsdown.config.ts',
	'tsdown.config.mts',
	'tsdown.config.cts',
	'tsdown.config.js',
	'tsdown.config.mjs',
	'tsdown.config.cjs',
	'tsdown.config.json'
];
const TYPESCRIPT_EXTENSIONS = new Set(['.ts', '.mts', '.cts']);

/**
 * Applies defaults, validates every option and resolves all paths to absolute ones.
 *
 * @throws {Diagnostic} (from `nostics`, via {@link configDiagnostics}) with an actionable `fix` on the first invalid option.
 */
export function resolveStarsConfig(options: ResolveConfigOptions): ResolvedStarsConfig {
	const cwd = resolve(options.cwd);
	const env = options.env ?? process.env;
	const file = options.configFile;
	const config = options.config;
	const validator = new Validator(file);
	const warnings: Diagnostic[] = [];

	const moduleOptions = pickModuleOptions(config);
	const baseDirectory = file ? dirname(file) : cwd;

	const root = resolve(baseDirectory, validator.string(config.root, 'root') ?? '.');
	if (!isDirectory(root)) {
		throw validator.error(configDiagnostics.ROOT_NOT_FOUND, { root });
	}

	const packageJson = readPackageJson(root, validator);
	const experimental = resolveExperimental(config.experimental ?? {}, config.nitro, options.nitroPreset, env, validator);
	const cloudflare = resolveCloudflare(config.cloudflare, experimental.enableNitro, validator);
	const future = resolveFuture(config.future ?? {}, validator, warnings);
	const entry = resolveEntry(root, validator.string(config.entry, 'entry'), validator);
	// The tool-specific blocks are read before the build so a project that only declares `tsdown: {}` still resolves
	// `build.tool: 'auto'` to `tsdown`: configuring a tool is as clear a signal as depending on it.
	const vite = validator.plainObject(config.vite, 'vite') ?? {};
	const tsdown = validator.plainObject(config.tsdown, 'tsdown') ?? {};
	const build = resolveBuild(root, entry, packageJson, config.build ?? {}, experimental, future, Object.keys(tsdown).length > 0, validator);
	const hooks = resolveHooks(config.hooks, validator);
	const modules = resolveModules(config.modules, validator);
	const envConfig = resolveEnv(config.env, packageJson, future, experimental, validator, root);
	const dev = resolveDev(
		root,
		entry,
		packageJson,
		build.tool,
		future,
		experimental.enableNitro,
		config.dev ?? {},
		env,
		envConfig,
		options.projectEnv,
		validator
	);
	const tui = validator.plainObject(config.tui, 'tui') ?? {};
	validator.knownKeys(tui, 'tui', ['style']);
	const tuiStyle = oneOf(validator.string(tui.style, 'tui.style'), 'tui.style', ['nuxt-style', 'dashboard', 'none'], validator) ?? null;
	const codegen = resolveCodegen(root, config.codegen ?? {}, validator);
	const imports = resolveImports(root, build.tool, experimental, future, config.imports, validator);

	if (Object.keys(tsdown).length > 0 && build.tool !== 'tsdown') {
		throw validator.error(configDiagnostics.TSDOWN_OPTIONS_REQUIRE_TSDOWN, { tool: build.tool });
	}

	if (Object.keys(vite).length > 0 && build.tool !== 'vite') {
		throw validator.error(configDiagnostics.VITE_OPTIONS_REQUIRE_VITE, { tool: build.tool });
	}

	return {
		configFile: file,
		cwd,
		root,
		packageJson,
		entry,
		build,
		dev,
		tui: { style: tuiStyle },
		codegen,
		imports,
		env: envConfig,
		hooks,
		modules,
		moduleOptions,
		runtime: EMPTY_MODULES_RUNTIME,
		experimental,
		cloudflare,
		future,
		vite,
		tsdown,
		warnings
	};
}

/**
 * Presents an absolute path relative to `root` when possible, for display purposes.
 */
export function displayPath(root: string, path: string): string {
	const rel = relative(root, path);
	if (!rel) return '.';
	return rel.startsWith('..') || isAbsolute(rel) ? path : rel;
}

function resolveEntry(root: string, configured: string | undefined, validator: Validator): string {
	if (configured !== undefined) {
		const entry = resolve(root, configured);
		if (!isFile(entry)) {
			throw validator.error(configDiagnostics.ENTRY_NOT_FOUND, { entry });
		}
		return entry;
	}

	for (const candidate of DEFAULT_ENTRIES) {
		const entry = join(root, candidate);
		if (isFile(entry)) return entry;
	}

	throw validator.error(configDiagnostics.ENTRY_DEFAULT_NOT_FOUND, { root, defaults: DEFAULT_ENTRIES.join(', ') });
}

function resolveBuild(
	root: string,
	entry: string,
	packageJson: PackageJsonLike | null,
	config: NonNullable<StarsConfig['build']>,
	experimental: ResolvedExperimentalConfig,
	future: ResolvedFutureConfig,
	hasTsdownOptions: boolean,
	validator: Validator
): ResolvedBuildConfig {
	validator.knownKeys(config, 'build', ['tool', 'outDir', 'tsconfig']);

	const requested = validator.string(config.tool, 'build.tool') ?? 'auto';
	if (!BUILD_TOOLS.has(requested)) {
		throw validator.error(configDiagnostics.INVALID_BUILD_TOOL, { tool: requested });
	}

	if (requested === 'vite' && !experimental.enableVite) {
		throw validator.error(configDiagnostics.EXPERIMENTAL_BUILD_TOOL, { tool: 'vite', flag: 'experimental.enableVite' });
	}

	const isTypeScriptEntry = TYPESCRIPT_EXTENSIONS.has(extname(entry));
	const tool: StarsBuildTool =
		requested === 'auto'
			? detectBuildTool(root, packageJson, isTypeScriptEntry, experimental, future, hasTsdownOptions)
			: (requested as StarsBuildTool);

	if (tool === 'none' && isTypeScriptEntry) {
		throw validator.error(configDiagnostics.BUILD_TOOL_REQUIRED, { entry: displayPath(root, entry) });
	}

	// Nitro owns its own output layout; anything else keeps the plain `dist` convention.
	const defaultOutDir = experimental.enableNitro ? '.output' : 'dist';
	const outDir = resolve(root, validator.string(config.outDir, 'build.outDir') ?? defaultOutDir);

	let tsconfig: string | null = null;
	const configuredTsconfig = validator.string(config.tsconfig, 'build.tsconfig');
	if (configuredTsconfig !== undefined) {
		tsconfig = resolve(root, configuredTsconfig);
		if (!isFile(tsconfig)) {
			throw validator.error(configDiagnostics.TSCONFIG_EXPLICIT_NOT_FOUND, { tsconfig, path: 'build.tsconfig' });
		}
	} else if (tool === 'tsdown' && future.compatibilityVersion >= SPLIT_TSCONFIG_VERSION) {
		// The root `tsconfig.json` is a solution-style file with no compiler options of its own, so the bundler gets the
		// generated config of the bot sources: it carries the target, the decorator options and the `paths`.
		tsconfig = join(root, DEFAULT_APP_TSCONFIG);
	} else if (tool === 'tsc' || tool === 'tsdown') {
		// `tsdown` only looks for a `tsconfig.json` next to the project root, so a bot keeping its sources' one in
		// `src/` (the layout both the scaffold and the examples use) would silently build without its paths and
		// target. Resolving it here is what makes the `tsdown` build need no configuration of its own.
		tsconfig = [join(root, 'src', 'tsconfig.json'), join(root, 'tsconfig.json')].find((candidate) => isFile(candidate)) ?? null;
		if (!tsconfig && tool === 'tsc') {
			throw validator.error(configDiagnostics.TSCONFIG_NOT_FOUND, { root, suggestion: 'build.tsconfig' });
		}
	}

	// Nitro always writes its server entry to `<outDir>/server/index.mjs`, regardless of the project's own entry
	// file name or `package.json#main` — it is Nitro's output, not a build of the project's own entry file.
	const output = experimental.enableNitro
		? join(outDir, 'server', 'index.mjs')
		: tool === 'none'
			? entry
			: resolveBuildOutput(root, entry, outDir, packageJson);

	let configFile = findConfigFile(root, tool === 'tsdown' ? TSDOWN_CONFIG_FILES : tool === 'vite' ? VITE_CONFIG_FILES : []);
	// `tsdown` reads `package.json#tsdown` when no configuration file is around, so it counts as one here.
	if (tool === 'tsdown' && configFile === null && packageJson?.tsdown !== undefined) configFile = join(root, 'package.json');

	// Compatibility version 4 builds `tsdown` from this file alone. A `tsdown.config.*` left behind would keep the
	// plugins and entry points it declares out of the build, so it is reported rather than quietly ignored.
	if (tool === 'tsdown' && configFile !== null && future.compatibilityVersion >= STARS_CONFIG_TSDOWN_VERSION) {
		throw validator.error(configDiagnostics.TSDOWN_CONFIG_FILE_UNSUPPORTED, {
			file: displayPath(root, configFile),
			version: future.compatibilityVersion,
			legacyVersion: LEGACY_COMPATIBILITY_VERSION
		});
	}

	return { tool, outDir, tsconfig, output, configFile };
}

function findConfigFile(root: string, names: readonly string[]): string | null {
	for (const name of names) {
		const candidate = join(root, name);
		if (isFile(candidate)) return candidate;
	}

	return null;
}

function detectBuildTool(
	root: string,
	packageJson: PackageJsonLike | null,
	isTypeScriptEntry: boolean,
	experimental: ResolvedExperimentalConfig,
	future: ResolvedFutureConfig,
	hasTsdownOptions: boolean
): StarsBuildTool {
	// Nitro is a Vite plugin, whatever else the project depends on:
	if (experimental.enableNitro) return 'vite';

	// Vite only wins the detection once the project opted into it; without the flag a `vite.config.*` is somebody
	// else's (a dashboard, a docs site) and must not take the bot's build over.
	if (experimental.enableVite) {
		const hasVite = VITE_CONFIG_FILES.some((name) => isFile(join(root, name))) || hasDependency(packageJson, 'vite');
		if (hasVite) return 'vite';
	}

	if (hasTsdownOptions) return 'tsdown';

	// From compatibility version 4 on, `tsdown` is the build of a TypeScript project rather than one of the options:
	// there is no `tsdown.config.*` left to detect it from, and a missing dependency is reported by the builder with
	// an install hint instead of silently falling back to `tsc`.
	if (future.compatibilityVersion >= STARS_CONFIG_TSDOWN_VERSION) return isTypeScriptEntry ? 'tsdown' : 'none';

	const hasTsdown = TSDOWN_CONFIG_FILES.some((name) => isFile(join(root, name))) || hasDependency(packageJson, 'tsdown');
	if (hasTsdown) return 'tsdown';
	if (isTypeScriptEntry) return 'tsc';
	return 'none';
}

/**
 * Resolves the `experimental` block. Every flag is a boolean defaulting to `false`, the way Nuxt's own experimental
 * flags are declared, and the ones that build on each other are checked here rather than surfacing later as a
 * confusing runtime failure.
 *
 * A top-level `nitro` is the same block without the flags: writing it turns on Nitro, and the Vite build it runs on.
 */
function resolveExperimental(
	config: StarsExperimentalConfig,
	nitro: unknown,
	hostPreset: string | undefined,
	env: NodeJS.ProcessEnv,
	validator: Validator
): ResolvedExperimentalConfig {
	if (config === null || typeof config !== 'object' || Array.isArray(config)) {
		throw validator.typeError('experimental', 'an object', config, 'Use `{ enableVite, enableExternalVite, enableNitro, nitro }`.');
	}

	validator.knownKeys(config, 'experimental', ['enableVite', 'enableExternalVite', 'enableNitro', 'nitro']);
	const hasNitro = nitro !== undefined;
	const enableVite = (validator.boolean(config.enableVite, 'experimental.enableVite') ?? false) || hasNitro;
	const enableExternalVite = validator.boolean(config.enableExternalVite, 'experimental.enableExternalVite') ?? false;
	const enableNitro = (validator.boolean(config.enableNitro, 'experimental.enableNitro') ?? false) || hasNitro;

	if (enableExternalVite && !enableVite) {
		throw validator.error(configDiagnostics.EXPERIMENT_REQUIRED, {
			path: 'experimental.enableExternalVite',
			requires: 'experimental.enableVite',
			drop: 'enableExternalVite'
		});
	}

	if (enableNitro && !enableVite) {
		throw validator.error(configDiagnostics.EXPERIMENT_REQUIRED, {
			path: 'experimental.enableNitro',
			requires: 'experimental.enableVite',
			drop: 'enableNitro'
		});
	}

	const experimentalNitro: unknown = 'nitro' in config ? config.nitro : undefined;
	if (experimentalNitro !== undefined && hasNitro) {
		throw validator.error(configDiagnostics.NITRO_CONFIG_DUPLICATED, {});
	}
	if (experimentalNitro !== undefined && !enableNitro) {
		throw validator.error(configDiagnostics.EXPERIMENT_REQUIRED, {
			path: 'experimental.nitro',
			requires: 'experimental.enableNitro',
			drop: 'nitro'
		});
	}
	const path = hasNitro ? 'nitro' : 'experimental.nitro';
	const options = validator.plainObject(hasNitro ? nitro : experimentalNitro, path);
	const configured = validator.string(options?.preset, `${path}.preset`);

	return {
		enableVite,
		enableExternalVite,
		enableNitro,
		// The order of `nuxt build`. An empty variable counts as unset, as in Nitro itself:
		nitro: { ...options, preset: hostPreset || env.NITRO_PRESET || env.SERVER_PRESET || configured || null }
	};
}

function resolveCloudflare(config: unknown, enableNitro: boolean, validator: Validator): ResolvedCloudflareConfig {
	const options = validator.plainObject(config, 'cloudflare');
	if (options === undefined) return { durableObject: false, hyperdrive: {} };

	validator.knownKeys(options, 'cloudflare', ['durableObject', 'hyperdrive']);
	if (!enableNitro) throw validator.error(configDiagnostics.CLOUDFLARE_OPTIONS_REQUIRE_NITRO, {});
	return {
		durableObject: validator.boolean(options.durableObject, 'cloudflare.durableObject') ?? false,
		hyperdrive: validator.stringRecord(options.hyperdrive, 'cloudflare.hyperdrive') ?? {}
	};
}

function resolveBuildOutput(root: string, entry: string, outDir: string, packageJson: PackageJsonLike | null): string {
	if (packageJson?.main) return resolve(root, packageJson.main);

	const extension = extname(entry);
	const outputExtension = extension === '.mts' ? '.mjs' : extension === '.cts' ? '.cjs' : '.js';
	return join(outDir, `${basename(entry, extension)}${outputExtension}`);
}

/**
 * Reads the project's environment layers from `src/.env*` and `.env*` into a plain object, the way `stars dev` and
 * `stars commands` need it:
 * these files are only loaded into `process.env` by the bot itself once it starts (see `@wolfstar/env-utilities`),
 * so by the time the CLI runs they are not there yet. Parsing and expansion stay local to this object: reading
 * configuration never writes to process.env. Earlier files win, matching the runtime loader's precedence.
 */
export function readProjectEnvFiles(
	root: string,
	environment = 'development',
	options: { path?: string; env?: NodeJS.ProcessEnv } = {}
): Record<string, string> {
	return expandEnvFile(readProjectEnvFileValues(root, environment, options.path), options.env ?? process.env);
}

function readProjectEnvFileValues(root: string, environment: string, customPath?: string): Record<string, string> {
	const result: Record<string, string> = {};
	const suffixes = [`.${environment}.local`, ...(environment === 'test' ? [] : ['.local']), `.${environment}`, ''];
	// A custom `env.path` replaces both default locations, the way it does in `@wolfstar/env-utilities`.
	const bases = customPath ? [customPath] : [join('src', '.env'), '.env'];
	const files = suffixes.flatMap((suffix) => bases.map((base) => `${base}${suffix}`));

	for (const file of files) {
		// `resolve`, not `join`: an absolute `env.path` is used as-is, as `@wolfstar/env-utilities` itself does.
		const path = resolve(root, file);
		if (!isFile(path)) continue;

		let contents: string;
		try {
			contents = readFileSync(path, 'utf-8');
		} catch {
			continue;
		}

		for (const [key, value] of Object.entries(parseEnvFile(contents))) {
			if (!(key in result)) result[key] = value;
		}
	}

	return result;
}

/** Node's dotenv parser is available from 20.12; keep configuration loading usable on earlier Node 20 releases. */
function parseEnvFile(contents: string): Record<string, string> {
	// Node's parser returns string values; older @types/node declarations describe only the object boundary.
	if ('parseEnv' in nodeUtil) return nodeUtil.parseEnv(contents) as Record<string, string>;
	const result: Record<string, string> = {};
	const assignments = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(?:"((?:\\.|[^"\\])*)"|'([^']*)'|`([^`]*)`|([^\r\n]*))/gm;
	for (const match of contents.matchAll(assignments)) {
		result[match[1]!] =
			match[2] !== undefined ? match[2].replace(/\\n/g, '\n').replace(/\\r/g, '\r') : (match[3] ?? match[4] ?? match[5]!.split('#')[0]!.trim());
	}
	return result;
}

/** Expand the runtime loader's variable/default/alternate syntax, with cycle detection and no global mutation. */
function expandEnvFile(parsed: Record<string, string>, env: NodeJS.ProcessEnv): Record<string, string> {
	const resolved: Record<string, string> = {};
	const cyclic = new Set<string>();
	const resolveValue = (key: string, visiting: ReadonlySet<string>): string => {
		if (env[key]) return env[key]!;
		if (resolved[key] !== undefined) return resolved[key]!;
		if (visiting.size >= 100) throw configDiagnostics.ENV_EXPANSION_FAILED({ key });
		if (visiting.has(key)) {
			const path = [...visiting];
			const members = path.slice(path.indexOf(key));
			// Like the runtime loader, clear every participant in a multi-variable cycle, including its prefixes.
			// A self-reference keeps the runtime loader's usual fallback handling.
			if (members.length > 1) for (const member of members) cyclic.add(member);
			return '';
		}
		const next = new Set([...visiting, key]);
		let value = parsed[key] ?? '';
		const seen = new Set<string>();
		const reference = /(?<!\\)\$\{([^{}]+)\}|(?<!\\)\$([A-Za-z_][A-Za-z0-9_]*)/;
		let match: RegExpExecArray | null;
		while ((match = reference.exec(value)) !== null) {
			if (seen.has(value)) return '';
			seen.add(value);
			const expression = /^(\w+)(:\+|\+|:-|-)?([\s\S]*)$/.exec((match[1] ?? match[2])!);
			if (!expression) return value;
			const [, target, operator, fallback = ''] = expression;
			const found = resolveValue(target!, next);
			const replacement = operator === ':+' || operator === '+' ? (found ? fallback : '') : found || fallback;
			if (value.length + replacement.length > 1_048_576) throw configDiagnostics.ENV_EXPANSION_FAILED({ key });
			value = value.slice(0, match.index) + replacement + value.slice(match.index + match[0].length);
		}
		resolved[key] = cyclic.has(key) ? '' : value;
		return resolved[key];
	};
	for (const key of Object.keys(parsed)) resolved[key] = resolveValue(key, new Set());
	// Keep memoized values escaped until aliases have finished substituting them.
	return Object.fromEntries(Object.keys(parsed).map((key) => [key, resolved[key]!.replace(/\\\$/g, '$')]));
}

function readDevEnvironment(
	root: string,
	environment: string,
	envConfig: ResolvedEnvConfig,
	projectEnv: Readonly<Record<string, string>> | undefined,
	env: NodeJS.ProcessEnv,
	nitro: boolean
): Readonly<Record<string, string>> {
	// Without values resolved by varlock, a dotenv file is not what the application will load.
	if (projectEnv !== undefined) return projectEnv;
	if (envConfig.loader === 'varlock') return {};
	const parsed = readProjectEnvFileValues(root, environment, envConfig.options.path);
	const expanded = expandEnvFile(parsed, env);
	if (nitro || parsed.PORT === undefined) return expanded;
	// HTTP_PORT may explicitly reference the shell's PORT. Only a direct generic fallback ignores that value.
	const { PORT: _ambientPort, ...withoutAmbientPort } = env;
	return { ...expanded, PORT: expandEnvFile(parsed, withoutAmbientPort).PORT! };
}

function resolveDev(
	root: string,
	entry: string,
	packageJson: PackageJsonLike | null,
	buildTool: StarsBuildTool,
	future: ResolvedFutureConfig,
	nitro: boolean,
	config: NonNullable<StarsConfig['dev']>,
	env: NodeJS.ProcessEnv,
	envConfig: ResolvedEnvConfig,
	projectEnv: Readonly<Record<string, string>> | undefined,
	validator: Validator
): ResolvedDevConfig {
	validator.knownKeys(config, 'dev', [
		'banner',
		'layout',
		'portConflict',
		'mouse',
		'logs',
		'commands',
		'hmr',
		'watch',
		'ignore',
		'debounce',
		'env',
		'nodeArgs',
		'args',
		'url',
		'health',
		'killTimeout',
		'typecheck',
		'tunnel',
		'logFile'
	]);

	const watch = (validator.stringArray(config.watch, 'dev.watch') ?? [displayPath(root, dirname(entry))]).map((path) => resolve(root, path));
	const ignore = validator.stringArray(config.ignore, 'dev.ignore') ?? [...DEFAULT_IGNORE];
	const debounce = validator.nonNegativeNumber(config.debounce, 'dev.debounce') ?? DEFAULT_DEBOUNCE;
	const devEnv = validator.stringRecord(config.env, 'dev.env') ?? {};
	const nodeArgs = validator.stringArray(config.nodeArgs, 'dev.nodeArgs') ?? [...DEFAULT_NODE_ARGS];
	const args = validator.stringArray(config.args, 'dev.args') ?? [];
	const killTimeout = validator.nonNegativeNumber(config.killTimeout, 'dev.killTimeout') ?? DEFAULT_KILL_TIMEOUT;
	const health = validator.string(config.health, 'dev.health') ?? null;

	const configuredPort = nitro ? (devEnv.NITRO_PORT ?? devEnv.PORT ?? devEnv.HTTP_PORT) : (devEnv.HTTP_PORT ?? devEnv.PORT);
	const primaryKey = nitro ? 'NITRO_PORT' : 'HTTP_PORT';
	const environmentPort = env[primaryKey] || undefined;
	// Ambient generic PORT is relevant to Nitro, but not to the framework's HTTP_PORT listener.
	const fileEnv = { ...env, ...devEnv };
	const projectValues =
		configuredPort === undefined && environmentPort === undefined
			? readDevEnvironment(root, envConfig.options.env ?? env.NODE_ENV ?? 'development', envConfig, projectEnv, fileEnv, nitro)
			: {};
	const projectPort = projectValues[primaryKey] || undefined;
	const genericEnvironmentPort = nitro ? env.PORT || undefined : undefined;
	const genericProjectPort = nitro || config.url === undefined ? projectValues.PORT || undefined : undefined;
	const listener: ResolvedDevConfig['listener'] = {
		port: configuredPort ?? environmentPort ?? projectPort ?? genericEnvironmentPort ?? genericProjectPort ?? String(DEFAULT_DEV_PORT),
		source:
			configuredPort !== undefined
				? 'dev.env'
				: environmentPort !== undefined
					? 'environment'
					: projectPort !== undefined
						? 'project'
						: genericEnvironmentPort !== undefined
							? 'environment'
							: genericProjectPort !== undefined
								? 'project'
								: 'default'
	};
	const urlSource = config.url === undefined ? 'inferred' : 'explicit';
	let url = validator.string(config.url, 'dev.url') ?? null;
	if (url !== null) {
		try {
			const parsed = new URL(url);
			if (!['http:', 'https:'].includes(parsed.protocol) || parsed.port === '0') throw new Error('Expected an HTTP(S) endpoint');
		} catch {
			throw validator.error(configDiagnostics.INVALID_URL, {
				url,
				fix: 'Use an absolute http(s) URL with a port from 1 to 65535, such as http://localhost:3000.'
			});
		}
	} else {
		// A display default must not prevent build/info/doctor from running because of an irrelevant shell value.
		const port =
			/^\d+$/.test(listener.port) && Number(listener.port) >= 1 && Number(listener.port) <= 65535 ? Number(listener.port) : DEFAULT_DEV_PORT;
		url = `http://localhost:${port}`;
	}

	const typecheck = resolveTypecheck(root, packageJson, buildTool, future, config.typecheck, validator);
	const tunnel = resolveTunnel(config.tunnel, validator);
	const logFile = config.logFile === false ? null : resolve(root, validator.string(config.logFile, 'dev.logFile') ?? DEFAULT_DEV_LOG_FILE);
	const banner =
		config.banner === false
			? false
			: typeof config.banner === 'string'
				? config.banner.split('\n')
				: (validator.stringArray(config.banner, 'dev.banner') ?? null);

	const layout = oneOf(validator.string(config.layout, 'dev.layout'), 'dev.layout', DEV_LAYOUTS, validator) ?? 'auto';
	const portConflict =
		oneOf(validator.string(config.portConflict, 'dev.portConflict'), 'dev.portConflict', ['prompt', 'next', 'error', 'continue'], validator) ??
		'prompt';
	const mouse = validator.boolean(config.mouse, 'dev.mouse') ?? true;
	const logs = resolveDevLogs(root, config.logs, validator);
	const commands = resolveDevCommands(config.commands, validator);
	const hmr = validator.boolean(config.hmr, 'dev.hmr') ?? true;

	return {
		watch,
		ignore,
		debounce,
		env: devEnv,
		nodeArgs,
		args,
		url,
		urlSource,
		listener,
		health,
		killTimeout,
		typecheck,
		tunnel,
		logFile,
		banner,
		layout,
		portConflict,
		mouse,
		logs,
		commands,
		hmr
	};
}

/** A string option limited to a fixed set of values. */
function oneOf<const Value extends string>(
	value: string | undefined,
	path: string,
	allowed: readonly Value[],
	validator: Validator
): Value | undefined {
	if (value === undefined) return undefined;
	if ((allowed as readonly string[]).includes(value)) return value as Value;
	throw validator.error(configDiagnostics.INVALID_CHOICE, { path, value, allowed: allowed.map((item) => `'${item}'`).join(', ') });
}

/**
 * Resolves `dev.logs`: which channels and levels the dev UI starts with (the log file is never filtered), and the
 * optional directory of per-run log files.
 */
function resolveDevLogs(root: string, config: StarsDevConfig['logs'], validator: Validator): ResolvedDevLogsConfig {
	if (config === undefined) return { channels: null, levels: [...DEFAULT_LOG_LEVELS], dir: null, keep: DEFAULT_LOGS_KEEP };
	if (config === null || typeof config !== 'object' || Array.isArray(config)) {
		throw validator.typeError('dev.logs', 'an object', config, 'Use `{ channels, levels, dir, keep }`.');
	}

	validator.knownKeys(config, 'dev.logs', ['channels', 'levels', 'dir', 'keep']);
	const channels = validator.stringArray(config.channels, 'dev.logs.channels') ?? null;
	const levels = (validator.stringArray(config.levels, 'dev.logs.levels') ?? [...DEFAULT_LOG_LEVELS]).map((level, index) =>
		oneOf(level, `dev.logs.levels[${index}]`, LOG_LEVELS, validator)!
	);
	const dir = config.dir === false || config.dir === undefined ? null : resolve(root, validator.string(config.dir, 'dev.logs.dir')!);
	// A count of files, the one of the current run included: a fraction or zero has no meaning.
	const keep = validator.nonNegativeNumber(config.keep, 'dev.logs.keep') ?? DEFAULT_LOGS_KEEP;
	if (!Number.isInteger(keep) || keep < 1) throw validator.typeError('dev.logs.keep', 'a positive integer', config.keep);

	return { channels, levels, dir, keep };
}

function resolveDevCommands(config: StarsDevConfig['commands'], validator: Validator): ResolvedDevCommandsConfig {
	if (config === undefined) return { refresh: 'prompt' };
	if (config === null || typeof config !== 'object' || Array.isArray(config)) {
		throw validator.typeError('dev.commands', 'an object', config, "Use `{ refresh: 'prompt' | 'auto' | 'off' }`.");
	}

	validator.knownKeys(config, 'dev.commands', ['refresh']);
	return {
		refresh: oneOf(validator.string(config.refresh, 'dev.commands.refresh'), 'dev.commands.refresh', COMMAND_REFRESH_MODES, validator) ?? 'prompt'
	};
}

/**
 * Resolves `dev.typecheck`. The tsconfig is looked up the same way the `tsc` build tool looks up its own, so a
 * project building with `tsdown` still gets `tsc --watch --noEmit` on the right project file.
 */
function resolveTypecheck(
	root: string,
	packageJson: PackageJsonLike | null,
	buildTool: StarsBuildTool,
	future: ResolvedFutureConfig,
	config: StarsDevConfig['typecheck'],
	validator: Validator
): ResolvedTypecheckConfig {
	// From version 6 `stars prepare` writes the node config whatever the build tool is. A `tsdown`/`vite` project's root
	// `tsconfig.json` only references the generated projects, so checking it alone would check nothing: the bot sources
	// are the dev checker's target and `stars typecheck` runs both. A `tsc` or `none` project keeps its own tsconfig
	// for the bot sources and gets the node config on top.
	const generated = future.compatibilityVersion >= SPLIT_TSCONFIG_VERSION;
	const bundled = generated && buildTool !== 'tsc' && buildTool !== 'none';
	const appProject = join(root, DEFAULT_APP_TSCONFIG);
	const nodeProject = join(root, DEFAULT_NODE_TSCONFIG);
	const projectsOf = (found: string | null): string[] =>
		bundled ? [appProject, nodeProject] : [...(found ? [found] : []), ...(generated ? [nodeProject] : [])];
	if (config === undefined || config === false) {
		return {
			enabled: false,
			tsconfig: null,
			projects: projectsOf(bundled ? null : findProjectTsconfig(root)),
			checker: detectTypechecker(packageJson)
		};
	}

	let configured: string | undefined;
	let requestedChecker = 'auto';
	if (config !== true) {
		if (config === null || typeof config !== 'object' || Array.isArray(config)) {
			throw validator.typeError(
				'dev.typecheck',
				'a boolean or an object',
				config,
				'Use `true` to type-check with the project tsconfig, `{ tsconfig }` to pick one, or `false` to disable it.'
			);
		}

		validator.knownKeys(config, 'dev.typecheck', ['tsconfig', 'checker']);
		configured = validator.string(config.tsconfig, 'dev.typecheck.tsconfig');
		requestedChecker = validator.string(config.checker, 'dev.typecheck.checker') ?? 'auto';
		if (!TYPECHECKERS.has(requestedChecker)) {
			throw validator.error(configDiagnostics.INVALID_TYPECHECKER, { checker: requestedChecker });
		}
	}

	const checker: StarsTypechecker = requestedChecker === 'auto' ? detectTypechecker(packageJson) : (requestedChecker as StarsTypechecker);

	if (configured !== undefined) {
		const tsconfig = resolve(root, configured);
		if (!isFile(tsconfig)) {
			throw validator.error(configDiagnostics.TSCONFIG_EXPLICIT_NOT_FOUND, { tsconfig, path: 'dev.typecheck.tsconfig' });
		}
		return { enabled: true, tsconfig, projects: [tsconfig], checker };
	}

	if (bundled) return { enabled: true, tsconfig: appProject, projects: projectsOf(null), checker };

	const found = findProjectTsconfig(root);
	if (!found) {
		throw validator.error(configDiagnostics.TSCONFIG_NOT_FOUND, { root, suggestion: 'dev.typecheck.tsconfig' });
	}

	return { enabled: true, tsconfig: found, projects: projectsOf(found), checker };
}

function findProjectTsconfig(root: string): string | null {
	return [join(root, 'src', 'tsconfig.json'), join(root, 'tsconfig.json')].find((candidate) => isFile(candidate)) ?? null;
}

/**
 * Picks the type checker when `dev.typecheck.checker` is `auto`: `golar` when the project already depends on it
 * (it wraps TypeScript and is what this repository's own `typecheck` scripts run), `tsc` otherwise. `tsz` is never
 * picked automatically — it is an early, tsc-compatible alternative a project opts into.
 */
function detectTypechecker(packageJson: PackageJsonLike | null): StarsTypechecker {
	return hasDependency(packageJson, 'golar') ? 'golar' : 'tsc';
}

/**
 * Resolves `dev.tunnel`: `true` (or `{}`) opens a quick tunnel through `cloudflared` (or `provider`), a string (or
 * `{ url }`) is an https URL the user already serves and the CLI only checks.
 */
function resolveTunnel(config: StarsDevConfig['tunnel'], validator: Validator): ResolvedTunnelConfig {
	if (config === undefined || config === false) return { mode: 'off' };

	let url: string | undefined;
	let updateEndpoint = false;
	let path = DEFAULT_TUNNEL_PATH;
	let provider: StarsTunnelProvider | undefined;
	let domain: string | undefined;

	if (typeof config === 'string') {
		url = config;
	} else if (config !== true) {
		if (config === null || typeof config !== 'object' || Array.isArray(config)) {
			throw validator.typeError(
				'dev.tunnel',
				'a boolean, an https URL or an object',
				config,
				'Use `true` for a quick tunnel, an https URL you already serve, or `false` to disable it.'
			);
		}

		validator.knownKeys(config, 'dev.tunnel', ['url', 'provider', 'domain', 'updateEndpoint', 'path']);
		url = validator.string(config.url, 'dev.tunnel.url');
		provider = oneOf(validator.string(config.provider, 'dev.tunnel.provider'), 'dev.tunnel.provider', TUNNEL_PROVIDERS, validator);
		domain = validator.string(config.domain, 'dev.tunnel.domain');
		updateEndpoint = validator.boolean(config.updateEndpoint, 'dev.tunnel.updateEndpoint') ?? false;
		path = validator.string(config.path, 'dev.tunnel.path') ?? DEFAULT_TUNNEL_PATH;
	}

	if (url === undefined) {
		if (domain !== undefined && (provider ?? DEFAULT_TUNNEL_PROVIDER) !== 'ngrok') {
			throw validator.error(configDiagnostics.TUNNEL_OPTION_CONFLICT, {
				option: 'dev.tunnel.domain',
				reason: 'only the ngrok provider can bind a reserved domain',
				fix: "Set `dev.tunnel.provider` to 'ngrok', or remove `domain`."
			});
		}

		return { mode: 'quick', provider: provider ?? DEFAULT_TUNNEL_PROVIDER, domain: domain ?? null, path, updateEndpoint };
	}

	for (const [option, value] of [
		['dev.tunnel.provider', provider],
		['dev.tunnel.domain', domain]
	] as const) {
		if (value !== undefined) {
			throw validator.error(configDiagnostics.TUNNEL_OPTION_CONFLICT, {
				option,
				reason: 'a URL you already serve has no tunnel provider',
				fix: `Remove \`${option.slice('dev.tunnel.'.length)}\`, or remove \`url\` to let the CLI open a tunnel.`
			});
		}
	}

	// Discord only accepts an https interactions endpoint.
	let parsed: URL;
	try {
		parsed = new URL(url);
	} catch {
		throw validator.error(configDiagnostics.INVALID_URL, { url, fix: 'Use an absolute https URL such as https://bot.example.com.' });
	}

	if (parsed.protocol !== 'https:') {
		throw validator.error(configDiagnostics.TUNNEL_URL_NOT_HTTPS, { url });
	}

	return { mode: 'url', url, path, updateEndpoint };
}

function resolveCodegen(root: string, config: NonNullable<StarsConfig['codegen']>, validator: Validator): ResolvedCodegenConfig {
	validator.knownKeys(config, 'codegen', ['i18n', 'commands']);
	return { i18n: resolveI18nCodegen(root, config.i18n, validator), commands: resolveCommandsCodegen(root, config.commands, validator) };
}

function resolveI18nCodegen(root: string, config: StarsCodegenConfig['i18n'], validator: Validator): ResolvedI18nCodegenConfig | null {
	if (config === false) return null;

	if (config === undefined) {
		const locales = join(root, DEFAULT_I18N_LOCALES);
		return isDirectory(locales) ? { locales, output: join(root, DEFAULT_I18N_OUTPUT) } : null;
	}

	if (config === null || typeof config !== 'object') {
		throw validator.typeError(
			'codegen.i18n',
			'an object or `false`',
			config,
			'Use `{ locales, output }` to configure it or `false` to disable it.'
		);
	}

	validator.knownKeys(config, 'codegen.i18n', ['locales', 'output']);
	const locales = resolve(root, validator.string(config.locales, 'codegen.i18n.locales') ?? DEFAULT_I18N_LOCALES);
	if (!isDirectory(locales)) {
		throw validator.error(configDiagnostics.LOCALES_NOT_FOUND, { locales });
	}

	const output = resolve(root, validator.string(config.output, 'codegen.i18n.output') ?? DEFAULT_I18N_OUTPUT);
	return { locales, output };
}

function resolveCommandsCodegen(root: string, config: StarsCodegenConfig['commands'], validator: Validator): ResolvedCommandsCodegenConfig | null {
	if (config === undefined || config === false) return null;
	if (config === true) return { output: join(root, DEFAULT_COMMANDS_OUTPUT) };

	if (config === null || typeof config !== 'object') {
		throw validator.typeError('codegen.commands', 'a boolean or an object', config, 'Use `true` to enable it or `{ output }` to configure it.');
	}

	validator.knownKeys(config, 'codegen.commands', ['output']);
	return { output: resolve(root, validator.string(config.output, 'codegen.commands.output') ?? DEFAULT_COMMANDS_OUTPUT) };
}

/**
 * The transform that injects auto imports (`@wolfstar/http-framework/auto-imports`) runs in the bundler `stars` drives:
 * `tsdown`, Vite, or Nitro on top of it. `tsc` and `none` have no transform step to hook into, and with
 * `enableExternalVite` the project runs Vite itself, without the plugins of `stars`.
 *
 * They are on by default from compatibility version 4 on, where `stars` wires the plugin into the build itself. At 3
 * the plugin is the project's to add, so defaulting them on would promise imports that never get injected.
 */
function resolveImports(
	root: string,
	buildTool: StarsBuildTool,
	experimental: ResolvedExperimentalConfig,
	future: ResolvedFutureConfig,
	config: StarsConfig['imports'],
	validator: Validator
): ResolvedImportsConfig {
	const defaultDirs = DEFAULT_IMPORTS_DIRS.map((dir) => resolve(root, dir));
	const defaultPresets = [...DEFAULT_IMPORTS_PRESETS];
	const defaultDts = resolve(root, DEFAULT_IMPORTS_DTS);

	if (config === false) {
		return { enabled: false, dirs: defaultDirs, presets: defaultPresets, exclude: [], dts: defaultDts };
	}

	const forcedOn = config === true;
	const options = forcedOn || config === undefined ? {} : config;
	if (typeof options !== 'object' || options === null || Array.isArray(options)) {
		throw validator.typeError(
			'imports',
			'an object, `true` or `false`',
			options,
			'Use `{ dirs, presets, exclude, dts }`, `true` to enable with defaults, or `false` to disable.'
		);
	}

	validator.knownKeys(options, 'imports', ['enabled', 'dirs', 'presets', 'exclude', 'dts']);

	const requestedOn = forcedOn || validator.boolean(options.enabled, 'imports.enabled');
	const bundled = (buildTool === 'tsdown' || buildTool === 'vite') && !experimental.enableExternalVite;
	if (requestedOn && !bundled) {
		throw validator.error(configDiagnostics.IMPORTS_REQUIRE_TSDOWN, {});
	}

	const dirs = (validator.stringArray(options.dirs, 'imports.dirs') ?? [...DEFAULT_IMPORTS_DIRS]).map((dir) => resolve(root, dir));
	const presets = validator.stringArray(options.presets, 'imports.presets') ?? defaultPresets;
	const exclude = validator.stringArray(options.exclude, 'imports.exclude') ?? [];
	const dts = resolve(root, validator.string(options.dts, 'imports.dts') ?? DEFAULT_IMPORTS_DTS);

	const enabledByDefault = bundled && future.compatibilityVersion >= STARS_CONFIG_TSDOWN_VERSION;
	return { enabled: requestedOn ?? enabledByDefault, dirs, presets, exclude, dts };
}

export function hasDependency(packageJson: PackageJsonLike | null, name: string): boolean {
	return Boolean(packageJson?.dependencies?.[name] ?? packageJson?.devDependencies?.[name]);
}

function readPackageJson(root: string, validator: Validator): PackageJsonLike | null {
	const file = join(root, 'package.json');
	if (!isFile(file)) return null;

	try {
		const parsed: unknown = JSON.parse(readFileSync(file, 'utf-8'));
		return parsed !== null && typeof parsed === 'object' ? (parsed as PackageJsonLike) : null;
	} catch (error) {
		throw validator.error(configDiagnostics.PACKAGE_JSON_INVALID, {
			file,
			message: error instanceof Error ? error.message : String(error),
			cause: error
		});
	}
}

function isFile(path: string): boolean {
	try {
		return existsSync(path) && statSync(path).isFile();
	} catch {
		return false;
	}
}

function isDirectory(path: string): boolean {
	try {
		return existsSync(path) && statSync(path).isDirectory();
	} catch {
		return false;
	}
}
