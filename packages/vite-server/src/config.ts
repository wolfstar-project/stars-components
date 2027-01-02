import { readdir } from 'node:fs/promises';
import { basename, dirname, extname, join } from 'node:path';
import type { BuilderContext, ResolvedStarsConfig } from '@wolfstar/schema';
import type { InlineConfig, Plugin, PluginOption, UserConfig } from 'vite';
import { defaultBuilderContext } from './context.js';

export type ViteModule = typeof import('vite');
export interface ViteHooks {
	configure?(options: InlineConfig, command: 'build' | 'serve'): void | Promise<void>;
}

const TYPESCRIPT_EXTENSIONS = new Set(['.ts', '.mts', '.cts']);
const JAVASCRIPT_EXTENSIONS = new Set(['.js', '.mjs', '.cjs']);
/** The extensions of both languages, for {@link listSources}. */
export const SOURCE_EXTENSIONS: ReadonlySet<string> = new Set([...TYPESCRIPT_EXTENSIONS, ...JAVASCRIPT_EXTENSIONS]);
const SKIPPED_SOURCE = /\.(test|spec)\.[cm]?[jt]s$|\.d\.[cm]?ts$/;

/**
 * Defaults are applied after Vite loads its config, so explicit project options win.
 *
 * A project that names no input of its own is built the way `tsdown` builds it: every source file next to the entry
 * (minus tests and declarations) is an input, and the modules are kept one-to-one under `build.outDir`. The stores
 * load pieces from `dist/commands` and friends at runtime, and a worker is started from its own file, so a single
 * bundle would leave them out. A project that sets `build.ssr` or `build.rollupOptions.input` gets what it asked for.
 */
export function createViteConfig(config: ResolvedStarsConfig, context: BuilderContext = defaultBuilderContext): InlineConfig {
	const defaults: Plugin = {
		name: 'stars:server-defaults',
		enforce: 'pre',
		async config(options) {
			options.build ??= {};
			options.build.outDir ??= config.build.outDir;
			options.build.sourcemap ??= true;
			options.build.rollupOptions ??= {};
			const rollup = options.build.rollupOptions;
			const unbundle = options.build.ssr === undefined && rollup.input === undefined;
			if (unbundle) {
				options.build.ssr = true;
				rollup.input = await listSources(config.entry);
				// As `tsdown`'s `deps.neverBundle`: the dependencies stay in `node_modules`, linked workspace packages
				// included, which Vite would otherwise copy under `build.outDir` next to the sources.
				options.ssr ??= {};
				options.ssr.external ??= true;
			} else {
				options.build.ssr ??= config.entry;
			}
			const output = rollup.output;
			if (!Array.isArray(output)) rollup.output = { ...outputDefaults(config, unbundle), ...output };
			options.resolve ??= {};
			options.resolve.tsconfigPaths ??= true;
		}
	};
	const inline = copyOptions(config.vite) as UserConfig;
	return {
		...inline,
		root: config.root,
		configFile: config.build.configFile ?? false,
		plugins: [defaults, context.pluginRegistrations(config) as Plugin, autoImportsPlugin(config, context), ...toArray(inline.plugins)]
	};
}

/** Vite awaits a promise in `plugins` and skips `null`, so the configuration stays synchronous. */
export function autoImportsPlugin(config: ResolvedStarsConfig, context: BuilderContext): PluginOption {
	return (context.autoImports?.(config) ?? null) as PluginOption;
}

function outputDefaults(config: ResolvedStarsConfig, unbundle: boolean) {
	if (!unbundle) return { entryFileNames: basename(config.build.output) };
	return {
		preserveModules: true,
		preserveModulesRoot: dirname(config.entry),
		entryFileNames: `[name]${extname(config.build.output)}`
	};
}

/** The source files next to the entry, in the entry's language unless `extensions` says otherwise, the way `tsdown`'s default `entry` glob picks them. */
export async function listSources(
	entry: string,
	extensions: ReadonlySet<string> = TYPESCRIPT_EXTENSIONS.has(extname(entry)) ? TYPESCRIPT_EXTENSIONS : JAVASCRIPT_EXTENSIONS
): Promise<string[]> {
	const directory = dirname(entry);
	const files = await readdir(directory, { recursive: true });
	return files
		.filter((file) => extensions.has(extname(file)) && !SKIPPED_SOURCE.test(file) && !file.split(/[/\\]/).includes('node_modules'))
		.map((file) => join(directory, file))
		.sort();
}

export function toArray<T>(value: T | T[] | undefined): T[] {
	return value === undefined ? [] : Array.isArray(value) ? value : [value];
}

/**
 * Copies the objects and the lists of a configuration, at any depth, so a hook that changes them in place does not change
 * `stars.config`, which the next build of a watch reads again. What a list holds, and an object with a function (a plugin,
 * a logger), is the same one.
 */
export function copyOptions<T>(value: T): T {
	if (Array.isArray(value)) return [...value] as T;
	if (!isOptions(value)) return value;
	return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, copyOptions(entry)])) as T;
}

function isOptions(value: unknown): value is Record<string, unknown> {
	if (typeof value !== 'object' || value === null || Object.getPrototypeOf(value) !== Object.prototype) return false;
	return !Object.values(value).some((entry) => typeof entry === 'function');
}
