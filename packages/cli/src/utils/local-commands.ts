import type { ResolvedStarsConfig, StarsViteConfig } from '@wolfstar/schema';
import { displayPath } from '@wolfstar/schema';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { createBuilder } from '../builders/index.js';
import { prepareProject } from '../commands/_shared.js';
import {
	BRIDGE_FRAMEWORK_VERSION,
	bridgeImportArgs,
	bridgeModuleSource,
	DUMP_ENV,
	FRAMEWORK,
	hasBridgeFramework,
	parseBridgeMessage,
	type CommandSnapshot
} from '../dev/bridge.js';
import { cliDiagnostics } from './diagnostics.js';
import { envImportArgs, moduleImportArgs } from './env-import.js';
import type { StarsHookable } from './hooks.js';

export interface ReadLocalCommandsOptions {
	/** Milliseconds the bot gets to load its pieces. */
	timeout?: number;
	/** The hooks of the project, for the build a Nitro project needs. */
	hooks?: StarsHookable;
}

/**
 * The application commands the project defines, as the bot itself would register them.
 *
 * Commands are declared with builders and decorators that only exist once the bot's modules ran, so nothing short of
 * running them knows the answer. This starts the built bot with the dev bridge in its "dump" mode: it loads its
 * pieces, reports its registry over IPC and exits before it listens or talks to Discord.
 *
 * A Nitro project is built here first: its own build may be for a host Node cannot run (a Worker).
 *
 * It is a plain start of the bot, not a `stars dev` session: `STARS_DEV` is not set, so commands a project only
 * registers while developing are not part of what `stars commands deploy` deploys.
 */
export async function readLocalCommands(config: ResolvedStarsConfig, options: ReadLocalCommandsOptions = {}): Promise<CommandSnapshot> {
	if (config.experimental.enableNitro && !config.experimental.enableExternalVite) {
		if (!hasBridgeFramework(config)) throw frameworkMissing(config);
		// The bridge is in this build, so nothing is preloaded.
		return dumpCommands(await keepEnvironment(() => buildForNode(config, options.hooks)), [], options);
	}

	if (!existsSync(config.build.output)) {
		throw cliDiagnostics.LOCAL_COMMANDS_UNAVAILABLE({
			reason: `${displayPath(config.root, config.build.output)} does not exist`,
			fix: 'Run `stars build` first: the commands are read from the built bot.'
		});
	}

	const bridge = bridgeImportArgs(config);
	if (bridge.length === 0) throw frameworkMissing(config);

	return dumpCommands(config, bridge, options);
}

function frameworkMissing(config: ResolvedStarsConfig): Error {
	return cliDiagnostics.LOCAL_COMMANDS_UNAVAILABLE({
		reason: `@wolfstar/http-framework ${BRIDGE_FRAMEWORK_VERSION} or later is not installed in ${config.root}`,
		fix: `Install @wolfstar/http-framework@^${BRIDGE_FRAMEWORK_VERSION} in the project.`
	});
}

const BRIDGE_ID = 'virtual:stars/commands-bridge';

/**
 * Imports the bridge at the top of the entry. A Nitro build has its own copy of the framework, which a preloaded module
 * cannot reach, so the bridge has to be part of it.
 */
function bridgePlugin(entry: string): object {
	const path = entry.replaceAll('\\', '/');
	return {
		name: 'stars:commands-bridge',
		enforce: 'pre',
		// Nitro writes `production` in its place, and the bot runs in the `NODE_ENV` of the caller:
		configEnvironment: () => ({ define: { 'process.env.NODE_ENV': 'process.env.NODE_ENV' } }),
		resolveId: (id: string) => (id === BRIDGE_ID ? `\0${BRIDGE_ID}` : null),
		load: (id: string) => (id === `\0${BRIDGE_ID}` ? { code: bridgeModuleSource(FRAMEWORK), moduleSideEffects: true } : null),
		// On the first line, so the lines of the entry stay where they are:
		transform: (code: string, id: string) =>
			id.split('?', 1)[0] === path ? { code: `import ${JSON.stringify(BRIDGE_ID)}; ${code}`, map: null } : null
	};
}

/** Builds a Nitro project as a Node server, in a directory of its own so the output of `stars build` stays. */
async function buildForNode(config: ResolvedStarsConfig, hooks?: StarsHookable): Promise<ResolvedStarsConfig> {
	const outDir = join(config.root, '.stars', 'commands');
	const { plugins = [] } = config.vite as StarsViteConfig;
	const node: ResolvedStarsConfig = {
		...config,
		build: { ...config.build, outDir, output: join(outDir, 'server', 'index.mjs') },
		// Only errors are logged: `--json` prints to the same output.
		vite: { ...config.vite, logLevel: 'error', plugins: [bridgePlugin(config.entry), plugins] },
		experimental: { ...config.experimental, nitro: { ...config.experimental.nitro, preset: 'node-server', logLevel: 1 } }
	};
	const builder = await createBuilder(node, hooks);
	// The steps of `stars build`: a project may import what they write.
	await hooks?.callHook('builder:created', builder, node);
	// With its own configuration, or the generated tsconfig would name the directory of this build:
	await prepareProject(config, hooks);
	await hooks?.callHook('build:before', node);
	const outcome = await builder.build();
	await hooks?.callHook('build:done', outcome, node);
	if (!outcome.ok) {
		throw cliDiagnostics.LOCAL_COMMANDS_UNAVAILABLE({
			reason: `the project could not be built for Node.js (${outcome.message ?? 'unknown error'})`,
			fix: 'Check that `stars build --preset node-server` works.'
		});
	}
	return node;
}

/**
 * Runs `task` and puts `process.env` back: Vite sets `NODE_ENV` to `production` while it builds, and Nitro loads the env
 * files of the project, which are not what the bot is started with.
 */
async function keepEnvironment<T>(task: () => Promise<T>): Promise<T> {
	const environment = { ...process.env };
	try {
		return await task();
	} finally {
		for (const name of Object.keys(process.env)) if (!(name in environment)) delete process.env[name];
		Object.assign(process.env, environment);
	}
}

function dumpCommands(config: ResolvedStarsConfig, bridge: readonly string[], options: ReadLocalCommandsOptions): Promise<CommandSnapshot> {
	const child = spawn(
		process.execPath,
		[...envImportArgs(config), ...moduleImportArgs(config), ...bridge, ...config.dev.nodeArgs, config.build.output, ...config.dev.args],
		{
			cwd: config.root,
			// The environment the commands are read under is the caller's: `NODE_ENV=production stars commands deploy`
			// deploys what a production start registers. Unset, it is development, like the project's env files.
			env: { ...process.env, ...config.dev.env, NODE_ENV: process.env.NODE_ENV ?? 'development', [DUMP_ENV]: '1' },
			stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
			windowsHide: true
		}
	);

	return new Promise<CommandSnapshot>((resolve, reject) => {
		let stderr = '';
		let settled = false;
		const finish = (action: () => void) => {
			if (settled) return;
			settled = true;
			clearTimeout(timer);
			action();
		};
		const unavailable = (reason: string) =>
			cliDiagnostics.LOCAL_COMMANDS_UNAVAILABLE({
				reason,
				fix: 'Check that the bot starts with `stars dev`: it has to construct its `Client` and call `client.load()`.'
			});

		const timer = setTimeout(() => {
			child.kill('SIGKILL');
			finish(() => reject(unavailable('the bot did not load its commands in time')));
		}, options.timeout ?? 30_000);

		child.stderr?.on('data', (chunk: Buffer) => (stderr = `${stderr}${chunk.toString()}`.slice(-2000)));
		let snapshot: CommandSnapshot | null = null;
		child.on('message', (message) => {
			const parsed = parseBridgeMessage(message);
			if (parsed?.type !== 'commands' || snapshot !== null) return;
			snapshot = { global: parsed.global, guilds: parsed.guilds };
			// The bot exits on its own once the message is flushed. The answer waits for that: until then the process
			// still holds the project directory (its working directory), which Windows refuses to let go of.
			setTimeout(() => child.kill('SIGKILL'), 2000).unref();
		});
		child.once('error', (error) => finish(() => reject(unavailable(error.message))));
		child.once('exit', (code) => {
			if (snapshot !== null) {
				const commands = snapshot;
				finish(() => resolve(commands));
				return;
			}

			const detail = stderr.trim().split('\n').at(-1);
			finish(() => reject(unavailable(`the bot exited with code ${code} before loading its commands${detail ? ` (${detail})` : ''}`)));
		});
	});
}
