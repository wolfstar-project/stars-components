import { relative } from 'node:path';
import { displayPath } from '@wolfstar/schema';
import { defineCommand } from 'citty';
import { createColors } from 'colorette';
import { createBuilder } from '../builders/index.js';
import { projectArgs, resolveCwd, type ProjectArgs } from '../utils/args.js';
import { cliDiagnostics } from '../utils/diagnostics.js';
import { applyEnvOptions, loadProject } from '../utils/hooks.js';
import { Locales } from '../utils/locales.js';
import { shouldUseColor } from '../utils/output-mode.js';
import { prepareProject, reportWarnings } from './_shared.js';

export interface BuildTaskOptions extends ProjectArgs {
	stdout?: NodeJS.WritableStream;
	/** `--preset`, the Nitro preset to build for. */
	preset?: string;
}

export async function runBuild(options: BuildTaskOptions): Promise<void> {
	const stdout = options.stdout ?? process.stdout;
	const colors = createColors({ useColor: shouldUseColor() });
	const { config: resolved, hooks } = await loadProject({ cwd: resolveCwd(options), configFile: options.config, nitroPreset: options.preset });
	if (options.preset !== undefined && !resolved.experimental.enableNitro) {
		throw cliDiagnostics.PRESET_REQUIRES_NITRO({ preset: options.preset });
	}
	await reportWarnings(resolved, (text) => process.stderr.write(`${text}\n`));

	if (resolved.build.tool === 'none') {
		await prepareProject(resolved, hooks);
		stdout.write(`${colors.dim('stars')} nothing to build, ${displayPath(resolved.root, resolved.entry)} runs as-is (build.tool is 'none')\n`);
		return;
	}

	// Same hook order as `stars dev`: `env:options` and `builder:created` before `prepare:*`.
	const config = await applyEnvOptions(resolved, hooks);
	const builder = await createBuilder(config, hooks);
	await hooks.callHook('builder:created', builder, config);
	await prepareProject(config, hooks);
	builder.on('log', (level, text) => {
		const paint = level === 'error' ? colors.red : level === 'warn' ? colors.yellow : (value: string) => value;
		stdout.write(`${paint(text)}\n`);
	});

	stdout.write(`${colors.dim('stars')} building with ${colors.bold(config.build.tool)}…\n`);
	await hooks.callHook('build:before', config);
	const outcome = await builder.build();
	await hooks.callHook('build:done', outcome, config);
	if (!outcome.ok) {
		throw cliDiagnostics.BUILD_FAILED({ message: outcome.message ?? '' });
	}
	// A Nitro preset may have a directory of its own, and its build has the locales in the bundle:
	const { output } = outcome;
	if (output === undefined || !relative(config.build.outDir, output).startsWith('..')) new Locales(config).copy();

	stdout.write(
		`${colors.dim('stars')} ${colors.green(`built in ${outcome.durationMs}ms`)} → ${displayPath(config.root, output ?? config.build.output)}\n`
	);
}

export default defineCommand({
	meta: {
		name: 'build',
		description: 'Build the project once with the configured build tool'
	},
	args: {
		...projectArgs,
		preset: {
			type: 'string',
			description: 'The Nitro preset to build for (e.g. cloudflare-module). Wins over NITRO_PRESET and `nitro.preset`'
		}
	},
	async run({ args }) {
		await runBuild({ config: args.config, cwd: args.cwd, preset: args.preset });
	}
});
