import { readdir } from 'node:fs/promises';
import { dirname, extname, join, relative, resolve } from 'node:path';
import type { BuilderContext, ResolvedStarsConfig } from '@wolfstar/schema';
import type { Nitro, NitroConfig } from 'nitro/types';
import type { InlineConfig, PluginOption, UserConfig } from 'vite';
import {
	autoImportsPlugin,
	copyOptions,
	defaultBuilderContext,
	listSources,
	SOURCE_EXTENSIONS,
	toArray,
	type ViteModule
} from '@wolfstar/vite-server/internal';
import { configureCloudflare, isCloudflarePreset } from './cloudflare.js';

export const NITRO_ENTRY_ID = '#stars/nitro-entry';
export const NITRO_PIECES_ID = '#stars/nitro-pieces';
export const NITRO_LOCALES_ID = '#stars/nitro-locales';
export const NITRO_ERROR_HANDLER_ID = '#stars/nitro-error-handler';
export type NitroViteModule = typeof import('nitro/vite');
export interface NitroHooks {
	configureNitro?(options: NitroConfig): void | Promise<void>;
	/** Nitro exists, with its options resolved (the preset it detected, its output directories), and has not built yet. */
	initNitro?(nitro: Nitro): void | Promise<void>;
	configureVite?(options: InlineConfig, command: 'build' | 'serve'): void | Promise<void>;
}

/** Type-check all upstream Nitro options without adding Nitro to the shared schema runtime. */
export function defineNitroConfig(config: NitroConfig): NitroConfig {
	return config;
}

export function createNitroConfig(config: ResolvedStarsConfig, hooks: Pick<NitroHooks, 'initNitro'> = {}): NitroConfig {
	const { preset, ...raw } = copyOptions(config.experimental.nitro) as Omit<NitroConfig, 'preset'> & { preset: string | null };
	// Known once Nitro is created, when it detected the host:
	let resolved: Nitro['options'] | undefined;
	const options: NitroConfig = {
		...raw,
		rootDir: config.root,
		...(preset === null ? {} : { preset: preset as NitroConfig['preset'] }),
		// Nitro would pick the runtime that builds otherwise, and `stars build` may run on Bun:
		defaultPreset: raw.defaultPreset ?? 'node-server',
		modules: [
			...(raw.modules ?? []),
			{
				name: 'stars:preset',
				setup(nitro) {
					resolved = nitro.options;
					configureCloudflare(nitro.options, config.cloudflare);
					return hooks.initNitro?.(nitro);
				}
			}
		],
		output: outputOf(config, raw.output),
		serverEntry: NITRO_ENTRY_ID,
		// A Stars app has no HTML renderer, so Nitro's default content negotiation (which favors
		// an HTML error page) is not useful here; always answer errors as JSON instead.
		errorHandler: raw.errorHandler ?? NITRO_ERROR_HANDLER_ID,
		virtual: {
			...raw.virtual,
			// Read when Nitro asks for it: by then it resolved the preset, which `configureNitro` may have changed.
			[NITRO_ENTRY_ID]: () => {
				const { preset, cloudflare } = resolved ?? options;
				if (!isCloudflarePreset(preset)) return createNitroEntry(config.entry);
				return createNitroEntry(config.entry, { startOnRequest: true, loadOnRequest: isLoadedOnRequest(cloudflare?.wrangler) });
			},
			[NITRO_PIECES_ID]: () => createNitroPieces(config),
			[NITRO_LOCALES_ID]: () => createNitroLocales(config),
			[NITRO_ERROR_HANDLER_ID]: () =>
				[
					'export default async function starsErrorHandler(error, event, { defaultHandler }) {',
					'  const result = await defaultHandler(error, event, { json: true });',
					'  const status = result.status ?? error.status ?? 500;',
					'  const body = typeof result.body === "string" ? result.body : JSON.stringify(result.body ?? { message: error.message, status });',
					'  return new Response(body, { status, statusText: result.statusText, headers: { "content-type": "application/json; charset=utf-8", ...result.headers } });',
					'}'
				].join('\n')
		}
	};
	return options;
}

/**
 * Some presets have a directory of their own (`.vercel/output`, `.netlify`), which their host reads, so `output.dir` is
 * only given when the project set `build.outDir`. A `dir` in the Nitro options is dropped: `build.outDir` is the one the
 * rest of `stars` knows.
 */
function outputOf(config: ResolvedStarsConfig, { dir: _dir, ...output }: NonNullable<NitroConfig['output']> = {}): NitroConfig['output'] {
	return resolve(config.build.outDir) === join(config.root, '.output') ? output : { ...output, dir: config.build.outDir };
}

/** The name of the instance of Nitro's `$DurableObject` class that runs the client, the one Nitro uses for WebSockets. */
const DURABLE_INSTANCE = 'server';

/**
 * Whether the project is only loaded by a request. With a Durable Object, the Worker in front forwards every request and
 * never needs it, and what Cloudflare measures at upload (a Worker has to start within a second of CPU) stays small. With
 * a Hyperdrive, a module of the project may read the address of its database, which only a request can.
 */
function isLoadedOnRequest(wrangler: NonNullable<NitroConfig['cloudflare']>['wrangler']): boolean {
	return (wrangler?.durable_objects?.bindings ?? []).some(({ name }) => name === '$DurableObject') || (wrangler?.hyperdrive ?? []).length > 0;
}

/**
 * Modules a Worker cannot run and does not need, which every build for Cloudflare replaces with an empty one:
 * `varlock/auto-load` runs a CLI, where the variables and the secrets of a Worker are in `process.env` already, and
 * `zlib-sync` is an optional native module of a gateway connection.
 */
const CLOUDFLARE_STUBS: ReadonlySet<string> = new Set(['varlock/auto-load', 'zlib-sync']);
const EMPTY_MODULE_ID = '\0stars:empty';

function cloudflareStubsPlugin(getPreset: () => string | undefined): object {
	return {
		name: 'stars:cloudflare-stubs',
		enforce: 'pre',
		resolveId: (id: string) => (CLOUDFLARE_STUBS.has(id) && isCloudflarePreset(getPreset()) ? EMPTY_MODULE_ID : null),
		load: (id: string) => (id === EMPTY_MODULE_ID ? { code: 'export default undefined;', moduleSideEffects: false } : null)
	};
}

export async function createNitroViteConfig(
	config: ResolvedStarsConfig,
	context: BuilderContext = defaultBuilderContext,
	hooks: NitroHooks = {},
	command: 'build' | 'serve' = 'build'
): Promise<{ vite: ViteModule; options: InlineConfig }> {
	const [vite, nitro] = await Promise.all([
		context.importFromProject<ViteModule>(config.root, 'vite', 'Install it with `pnpm add -D vite`.'),
		context.importFromProject<NitroViteModule>(config.root, 'nitro/vite', 'Install it with `pnpm add -D nitro`.')
	]);
	let preset: string | undefined;
	const nitroConfig = createNitroConfig(config, {
		initNitro(nitro) {
			({ preset } = nitro.options);
			return hooks.initNitro?.(nitro);
		}
	});
	await hooks.configureNitro?.(nitroConfig);
	const inline = copyOptions(config.vite) as UserConfig;
	const options: InlineConfig = {
		...inline,
		root: config.root,
		configFile: config.build.configFile ?? false,
		resolve: { tsconfigPaths: true, ...inline.resolve },
		plugins: [
			context.pluginRegistrations(config),
			autoImportsPlugin(config, context),
			cloudflareStubsPlugin(() => preset),
			...toArray(inline.plugins),
			...nitro.nitro(nitroConfig)
		] as unknown as PluginOption[]
	};
	await hooks.configureVite?.(options, command);
	return { vite, options };
}

/**
 * The modules of the directories next to the entry, which the stores of `@wolfstar/http-framework` load their pieces
 * from. Nitro bundles what the entry imports, and nothing imports a piece, so without this module `client.load()` finds
 * an old `dist/`, or no directory at all.
 *
 * Every directory is listed, since a plugin or the project may register a store of any name. A module is only evaluated
 * when a store loads it.
 */
export async function createNitroPieces(config: Pick<ResolvedStarsConfig, 'entry' | 'build'>): Promise<string> {
	const directory = dirname(config.entry);
	const output = relative(directory, resolve(config.build.outDir)).replaceAll('\\', '/');
	const sources = new Map<string, string>();
	for (const { file, path } of (await listSources(config.entry, SOURCE_EXTENSIONS))
		.map((file) => ({ file, path: relative(directory, file).replaceAll('\\', '/') }))
		// A file next to the entry is in no store, and an output directory may be there when the entry is at the root:
		.filter(({ path }) => path.includes('/') && !path.startsWith('.') && !path.startsWith(`${output}/`))) {
		const extension = extname(path);
		// `ping.js` comes before `ping.ts`, which it may be the output of, so the TypeScript source takes its place:
		sources.set(`${path.slice(0, -extension.length)}${extension.replace('ts', 'js')}`, file);
	}
	const modules = [...sources].map(([name, file]) => `	${JSON.stringify(name)}: () => import(${JSON.stringify(file)}),`);
	return ['export default {', ...modules, '};'].join('\n');
}

/**
 * The translations of the project (`src/locales/<language>/<namespace>.json`) and of the modules that called
 * `ctx.addLocales`, as the `resources` of i18next. A namespace in more than one place is merged by its top-level keys, and
 * the one of the project wins. `null` when there are none.
 */
export async function createNitroLocales(config: Pick<ResolvedStarsConfig, 'root' | 'runtime'>): Promise<string> {
	const imports: string[] = [];
	const languages = new Map<string, Map<string, string[]>>();
	// The last one wins:
	for (const directory of [...(config.runtime?.locales ?? []).map(({ path }) => path), join(config.root, 'src', 'locales')]) {
		for (const path of await listLocales(directory)) {
			const [language, ...rest] = path.slice(0, -'.json'.length).split('/');
			if (rest.length === 0) continue;
			const namespaces = languages.get(language) ?? new Map<string, string[]>();
			languages.set(language, namespaces);
			const name = `l${imports.length}`;
			imports.push(`import ${name} from ${JSON.stringify(join(directory, path).replaceAll('\\', '/'))};`);
			namespaces.set(rest.join('/'), [...(namespaces.get(rest.join('/')) ?? []), name]);
		}
	}
	if (imports.length === 0) return 'export default null;';

	const lines = [...languages].map(([language, namespaces]) => {
		const entries = [...namespaces].map(
			([namespace, [first, ...others]]) =>
				`${JSON.stringify(namespace)}: ${others.length === 0 ? first : `{ ${[first, ...others].map((name) => `...${name}`).join(', ')} }`}`
		);
		return `	${JSON.stringify(language)}: { ${entries.join(', ')} },`;
	});
	return [...imports, 'export default {', ...lines, '};'].join('\n');
}

/** The JSON files below `directory`, by their path in it written with `/`. None when it does not exist. */
async function listLocales(directory: string): Promise<string[]> {
	const files = await readdir(directory, { recursive: true }).catch((error: NodeJS.ErrnoException) => {
		if (error.code === 'ENOENT') return [];
		throw error;
	});
	return files
		.map((file) => file.replaceAll('\\', '/'))
		.filter((file) => file.endsWith('.json'))
		.sort();
}

/**
 * The server entry Nitro serves. It registers the listen host of `@wolfstar/http-framework` before the project's entry
 * runs, so a `main.ts` written for `node:http` runs unchanged: its `client.listen()` binds no port and hands the client
 * here, with its path, and its port and address become Nitro's when `NITRO_PORT`/`PORT` and `NITRO_HOST`/`HOST` are not
 * set. An entry that default-exports the client (or any object with `fetch(request)`) still works, and gets its
 * `afterListen()` run, since it never calls `listen()`.
 *
 * An entry may default-export a function that makes the client, and returns it or calls its `listen()`. The function runs
 * at startup, or with the first request when `startOnRequest` is set. The Cloudflare presets need that: Workers refuse
 * timers, random values and I/O while a module is evaluated, even one a handler imports, and a client starts timers when
 * it is made. A start that fails is logged, answered with a 503 that
 * does not say why (the signature of the request is not verified yet), and tried again by the next request. When the
 * Worker has a binding to Nitro's `$DurableObject` class, its requests are forwarded to one instance, and the client is
 * made there: a Worker cannot use a connection (Redis, PostgreSQL) that another request opened, a Durable Object can.
 * With `loadOnRequest` the entry itself is imported by the request that starts the client, whatever it exports.
 *
 * The host carries the pieces of the project too (`#stars/nitro-pieces`), which `client.load()` loads when it is given no
 * directory, and its translations (`#stars/nitro-locales`), which `getBundledLocales()` gives to an i18n plugin.
 *
 * Started by `stars commands` or `stars codegen` (`STARS_COMMANDS_DUMP`), it reports the commands of the client over IPC
 * and exits before anything listens. The bridge those preload into a bot cannot: this build has its own copy of the
 * framework.
 *
 * The project's entry is imported dynamically: a static import is evaluated before the host is registered.
 *
 * On `node:http`, `SIGINT` and `SIGTERM` end the process unless the project handles them. Nitro's `node-server` handles
 * both to close its server gracefully, then returns, so a gateway connection or a Redis client kept the process alive.
 * The entry notes the signal, and once Nitro's `close` hook runs it exits with the code the signal would give, unless the
 * project's entry added its own handler for that signal, which then decides. When nothing else handles the signal (Nitro
 * turns its graceful shutdown off under `CI` or `TEST`), the entry raises it again, so Node ends the process as before.
 *
 * A shard manager that forks the same script into `node:cluster` workers (the `ClusterStrategy` of
 * `@wolfstar/plugin-sharder`) runs under Nitro too. The entry asks srvx for a shared handle (`exclusive: false`, as
 * Nitro's `node-cluster` preset does), so the workers listen on one port and the primary balances the connections. A
 * cluster primary that forked workers and has no client serves nothing: its entry never settles, so Nitro never opens a
 * server there, and the process exits with its own code once nothing is left to run. An entry with no client and no
 * worker still gets the `TypeError`.
 *
 * `nitro/app` is imported dynamically: Nitro's routing imports this entry, so a static import is a cycle. In the
 * `cloudflare-module` preset the routing then reads the entry before it exists, and every request gets a 404.
 */
export function createNitroEntry(
	entry: string,
	{ startOnRequest = false, loadOnRequest = false }: { startOnRequest?: boolean; loadOnRequest?: boolean } = {}
): string {
	return [
		`import pieces from ${JSON.stringify(NITRO_PIECES_ID)};`,
		// Not awaited, or the cycle would never settle. Loaded at startup, so a signal handler never has to read a file.
		'const nitroApp = import("nitro/app");',
		'const exitSignals = { SIGINT: 2, SIGTERM: 15 };',
		'const proc = typeof globalThis.process?.on === "function" ? globalThis.process : null;',
		'let ownedSignals = new Set();',
		'let exitOnClose = false;',
		'const onExitSignal = (signal) => {',
		'	if (proc.listenerCount(signal) === 1) {',
		'		proc.off(signal, onExitSignal);',
		'		proc.kill(proc.pid, signal);',
		'		return;',
		'	}',
		'	if (exitOnClose || ownedSignals.has(signal)) return;',
		'	exitOnClose = true;',
		'	void nitroApp.then(({ useNitroHooks }) => useNitroHooks().hook("close", () => proc.exit(128 + exitSignals[signal])));',
		'};',
		'const listenersBefore = new Map();',
		'if (proc) for (const signal of Object.keys(exitSignals)) listenersBefore.set(signal, new Set(proc.listeners(signal)));',
		'const isReport = proc?.env.STARS_COMMANDS_DUMP === "1" && typeof proc.send === "function";',
		'const reportCommands = async (client) => {',
		'	const { registry } = client;',
		'	const commands = { global: registry.getLoadedGlobalCommands(), guilds: Object.fromEntries(registry.getLoadedGuildCommands()) };',
		'	proc.send({ source: "stars:bridge", type: "commands", ...commands }, () => proc.exit(0));',
		'	await new Promise(() => {});',
		'};',
		'const host = {',
		'	client: null,',
		'	postPath: undefined,',
		'	pieces: { root: "/stars-pieces", modules: pieces },',
		`	locales: async () => (await import(${JSON.stringify(NITRO_LOCALES_ID)})).default,`,
		'	adopt(client, options) {',
		'		if (isReport) return reportCommands(client);',
		'		host.client = client;',
		'		host.postPath = options.postPath;',
		'		const env = globalThis.process?.env;',
		'		if (!env) return;',
		'		if (options.port !== undefined && env.NITRO_PORT === undefined && env.PORT === undefined) env.NITRO_PORT = String(options.port);',
		'		if (options.address !== undefined && env.NITRO_HOST === undefined && env.HOST === undefined) env.NITRO_HOST = options.address;',
		'	}',
		'};',
		'globalThis[Symbol.for("stars:listen-host")] = host;',
		`const load = async () => (await import(${JSON.stringify(entry)})).default;`,
		'const isStartFunction = (exported) => host.client === null && typeof exported === "function" && typeof exported.fetch !== "function";',
		...(loadOnRequest ? [] : ['const exported = await load();', 'const isStart = isStartFunction(exported);']),
		'const serve = (client, request) => (host.client === null ? client.fetch(request) : client.fetch(request, { postPath: host.postPath }));',
		'const adopted = async (client) => {',
		'	if (typeof client?.fetch !== "function") throw new TypeError("The Stars Nitro entry must call client.listen(), or default-export an object with fetch(request) or a function that returns one.");',
		'	if (isReport) await reportCommands(client);',
		'	if (host.client === null && typeof client.afterListen === "function") await client.afterListen();',
		'	return client;',
		'};',
		...(startOnRequest || loadOnRequest ? onRequest(loadOnRequest) : ['const fetchOnRequest = null;']),
		// The project is not loaded yet, and there is nothing else to run at startup:
		...(loadOnRequest ? ['export default { fetch: fetchOnRequest };'] : AT_STARTUP)
	].join('\n');
}

/** Makes the client while the server starts, unless a request does, and handles the signals that end the process. */
const AT_STARTUP = [
	'let client;',
	'if (!fetchOnRequest) {',
	'	const made = isStart ? await exported() : exported;',
	'	client = host.client ?? made;',
	'	const cluster = proc?.getBuiltinModule?.("node:cluster");',
	'	if (typeof client?.fetch !== "function" && cluster?.isPrimary && Object.keys(cluster.workers ?? {}).length > 0) {',
	'		proc.once("beforeExit", (code) => proc.exit(code));',
	'		await new Promise(() => {});',
	'	}',
	'	await adopted(client);',
	'	if (proc) {',
	'		const projectHandles = (signal) => proc.listeners(signal).some((listener) => !listenersBefore.get(signal).has(listener));',
	'		ownedSignals = new Set(Object.keys(exitSignals).filter(projectHandles));',
	'		for (const signal of Object.keys(exitSignals)) proc.on(signal, onExitSignal);',
	'	}',
	'}',
	'export default { node: { exclusive: false }, fetch: fetchOnRequest ?? ((request) => serve(client, request)) };'
];

/** Makes the client with the first request, and loads the project with it when `load` is set. */
const onRequest = (load: boolean): string[] => [
	'let starting;',
	...(load
		? [
				'const make = async () => {',
				'	const exported = await load();',
				'	return isStartFunction(exported) ? exported() : exported;',
				'};',
				'const start = () => (starting ??= make().then((made) => adopted(host.client ?? made)).catch((error) => {'
			]
		: ['const start = () => (starting ??= Promise.resolve().then(exported).then((made) => adopted(host.client ?? made)).catch((error) => {']),
	'	starting = undefined;',
	'	host.client = null;',
	'	throw error;',
	'}));',
	`const fetchOnRequest = ${load ? '' : 'isStart && '}(async (request) => {`,
	'	const { env, context } = request.runtime?.cloudflare ?? {};',
	'	const objects = env?.$DurableObject;',
	// The context of a request in the Durable Object itself is its state, which has the storage:
	`	if (objects && !context?.storage) return objects.get(objects.idFromName(${JSON.stringify(DURABLE_INSTANCE)})).fetch(request);`,
	'	const client = await start().catch((error) => {',
	'		console.error("[stars] The client could not start:", error);',
	'		return null;',
	'	});',
	'	if (client === null) return Response.json({ message: "Service Unavailable" }, { status: 503 });',
	'	return serve(client, request);',
	`})${load ? '' : ' || null'};`
];
