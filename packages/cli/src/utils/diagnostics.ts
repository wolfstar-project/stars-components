import { defineDiagnostics } from 'nostics';

/**
 * Structured, stable diagnostic codes for everything `@wolfstar/cli` itself rejects (as opposed to `stars.config.*`
 * validation, which is `@wolfstar/http-framework`'s own {@link import('@wolfstar/schema').configDiagnostics}).
 *
 * `reporters` stays empty: `runMain` (`src/run.ts`) is the single place that renders a caught `Diagnostic` to the
 * terminal (`formatError`) and picks its exit code (`exitCodeOf`), so nothing here should print on its own — a
 * command that calls e.g. `runBuild` directly (as the test suite does) gets a plain thrown value instead of stray
 * console output.
 *
 * `why` and `fix` are always given the same, fully-typed params object, even when one of them ignores part of it or
 * neither takes any: a bare `() => value` next to a typed sibling loses nostics' param-type inference (a zero-arg
 * function widens to `unknown` params, erasing the sibling's fields from the merged type).
 */
export const cliDiagnostics = defineDiagnostics({
	docsBase: (code) => `https://stars-components.js.org/docs/cli/errors#${code.toLowerCase()}`,
	reporters: [],
	codes: {
		PREPARE_OUTDATED: {
			why: (_p: {}) => 'The generated project files are out of date, run `stars prepare` to update it.'
		},
		TSCONFIG_LEGACY_EXTENDS: {
			why: (p: { file: string }) =>
				`${p.file} extends ./.stars/tsconfig.json, which \`stars prepare\` no longer writes from compatibility version 6`,
			fix: (_p: { file: string }) =>
				'Replace it with `{ "files": [], "references": [{ "path": "./.stars/tsconfig.app.json" }, { "path": "./.stars/tsconfig.node.json" }] }`, or set `future.compatibilityVersion` to 5.'
		},
		TYPECHECK_FAILED: {
			why: (p: { projects: string }) => `Type errors in ${p.projects}`
		},
		TYPECHECK_NO_PROJECT: {
			why: (p: { root: string }) => `No tsconfig to type-check in ${p.root}`,
			fix: (_p: { root: string }) => 'Create src/tsconfig.json or tsconfig.json, or set `dev.typecheck.tsconfig`.'
		},
		DISCORD_TOKEN_MISSING: {
			why: (_p: {}) => 'DISCORD_TOKEN is not set',
			fix: (_p: {}) => 'Set DISCORD_TOKEN in the environment or in the project .env file.'
		},
		DISCORD_APPLICATION_ID_MISSING: {
			why: (_p: {}) => 'The Discord application id is not set',
			fix: (_p: {}) => 'Set DISCORD_APPLICATION_ID (or APPLICATION_ID) in the environment or in the project .env file.'
		},
		NGROK_AUTHTOKEN_MISSING: {
			why: (_p: {}) => 'NGROK_AUTHTOKEN is not set',
			fix: (_p: {}) =>
				'Set NGROK_AUTHTOKEN in the environment or in the project .env file (get one at https://dashboard.ngrok.com/get-started/your-authtoken).'
		},
		DISCORD_REQUEST_FAILED: {
			why: (p: { status: number; detail: string }) => `Discord answered ${p.status}${p.detail ? `: ${p.detail}` : ''}`,
			fix: (p: { status: number; detail: string }) =>
				p.status === 401 ? 'Check DISCORD_TOKEN.' : 'Check the application id and the bot permissions.'
		},
		PRESET_REQUIRES_NITRO: {
			why: (p: { preset: string }) => `\`--preset ${p.preset}\` needs a Nitro build`,
			fix: (_p: { preset: string }) => 'Add `nitro: {}` to stars.config.'
		},
		BUILD_FAILED: {
			why: (p: { message: string }) => `Build failed${p.message ? `: ${p.message}` : ''}`
		},
		COMMAND_NOT_FOUND: {
			why: (p: { names: string }) => `No deployed command, subcommand or group is named ${p.names}`,
			fix: (_p: { names: string }) => 'Run `stars commands list` to see what is deployed.'
		},
		ABORTED: {
			why: (_p: {}) => 'Aborted'
		},
		CONFIRMATION_REQUIRED: {
			why: (_p: {}) => 'Refusing to delete commands without a confirmation',
			fix: (_p: {}) => 'Pass --yes to delete them, or --name to pick one, from a script.'
		},
		DEPLOY_CONFIRMATION_REQUIRED: {
			why: (_p: {}) => 'Refusing to overwrite the deployed commands without a confirmation',
			fix: (_p: {}) => 'Pass --yes to deploy from a script, or with --json.'
		},
		COMMANDS_DIFFER: {
			why: (p: { count: number }) => `${p.count} deployed command(s) differ from the ones the project defines`,
			fix: (_p: { count: number }) => 'Run `stars commands deploy` to deploy them.'
		},
		LOCAL_COMMANDS_UNAVAILABLE: {
			why: (p: { reason: string; fix: string }) => `Could not read the commands the project defines: ${p.reason}`,
			fix: (p: { reason: string; fix: string }) => p.fix
		},
		DOCTOR_FAILED: {
			why: (p: { count: number }) => `${p.count} check(s) failed`
		},
		UNKNOWN_SHELL: {
			why: (p: { shell: string }) => `No completions for the shell \`${p.shell}\`.`,
			fix: (_p: { shell: string }) => 'Use one of: bash, zsh, fish.'
		},
		INVALID_THEME: {
			why: (p: { theme: string; themes: string }) => `Unknown theme \`${p.theme}\`.`,
			fix: (p: { theme: string; themes: string }) => `Use one of: ${p.themes}.`
		},
		PORT_IN_USE: {
			why: (p: { url: string }) => `The development port is already occupied: ${p.url}`,
			fix: (_p: { url: string }) =>
				'Stop the other server, choose --port <1..65535>, or set --port-conflict next|continue (dev.portConflict in stars.config).'
		},
		PORT_CHECK_FAILED: {
			why: (p: { host: string; port: number; reason: string }) => `Cannot check ${p.host}:${p.port}: ${p.reason}`,
			fix: (_p: { host: string; port: number; reason: string }) =>
				'Check the local address and permission to bind it, or choose another --port.'
		},
		NO_AVAILABLE_PORT: {
			why: (p: { first: number; last: number }) => `No free port between ${p.first} and ${p.last}`,
			fix: (_p: { first: number; last: number }) => 'Stop an unused server, or choose another starting port with --port.'
		},
		DEV_DIRECTORY_UNWRITABLE: {
			why: (p: { path: string; reason: string }) => `Cannot write development files to ${p.path}: ${p.reason}`,
			fix: (_p: { path: string; reason: string }) =>
				'Use a writable directory, grant write/search access, or remove the file blocking this directory.'
		},
		INVALID_OPTION: {
			why: (p: { option: string; value: string; allowed: string }) => `Unknown value \`${p.value}\` for ${p.option}.`,
			fix: (p: { option: string; value: string; allowed: string }) => `Use one of: ${p.allowed}.`
		},
		CODEGEN_OUTDATED: {
			why: (_p: {}) => 'Generated files are out of date, run `stars codegen` to update them.'
		},
		CODEGEN_GENERATOR_DISABLED: {
			why: (p: { generator: string }) => `\`--only ${p.generator}\` was given, but \`codegen.${p.generator}\` is off in stars.config`,
			fix: (p: { generator: string }) => `Turn \`codegen.${p.generator}\` on, or leave ${p.generator} out of \`--only\`.`
		},
		DEPENDENCY_MISSING: {
			why: (p: { name: string; root: string; hint: string }) => `"${p.name}" is not installed in ${p.root}`,
			fix: (p: { name: string; root: string; hint: string }) => p.hint
		},
		MODULE_FAILED: {
			why: (p: { module: string; reason: string; message: string }) => p.message,
			fix: (p: { module: string; reason: string; message: string }) => {
				switch (p.reason) {
					case 'MODULE_LOAD_FAILED':
						return `Install "${p.module}" in the project, or fix its specifier in \`modules\` in stars.config.`;
					case 'MODULE_INCOMPATIBLE':
						return 'Update the module or @wolfstar/http-framework so their versions match.';
					case 'MODULE_INVALID':
						return 'Export the module with `defineModule` from @wolfstar/kit as the default export, and give its `meta` a `name` and, if it has a `configKey`, one that is not a built-in key of stars.config or used by another module.';
					case 'MODULE_PLUGIN_INVALID':
						return 'Pass `ctx.addPlugin` a package specifier, an absolute path or a `file:` URL, and JSON-serialisable options.';
					case 'MODULE_PIECES_INVALID':
						return "Pass `ctx.addPiecesDir` an absolute path or a `file:` URL, e.g. `new URL('./pieces', import.meta.url)`.";
					case 'MODULE_LOCALES_INVALID':
						return "Pass `ctx.addLocales` an absolute path or a `file:` URL to an existing directory laid out as <language>/<namespace>.json, e.g. `new URL('./locales', import.meta.url)`.";
					case 'MODULE_HOOK_INVALID':
						return 'Give each `client:*` hook of a module once, by source: a package specifier, an absolute path or a `file:` URL, or `{ from, export }`.';
					default:
						return 'Fix the error the module threw (see the cause), or remove it from `modules` in stars.config.';
				}
			}
		},
		MODULES_PRELOAD_REQUIRED: {
			why: (p: { tool: string; modules: string }) =>
				`The runtime plugins and pieces directories added by modules (${p.modules}) are registered through \`node --import\` with build.tool "${p.tool}", which only \`stars dev\` does for you`,
			fix: (_p: { tool: string; modules: string }) =>
				'Start the production bot with `node --import ./.stars/modules.mjs <entry>`; `stars prepare` (and `stars build`) writes that file.'
		},
		PLUGINS_NOT_REGISTERED: {
			why: (p: { plugins: string }) =>
				`future.compatibilityVersion 7 registers only the modules in \`modules\`, so the installed plugins ${p.plugins} are not registered by their name any more and will not run`,
			fix: (_p: { plugins: string }) =>
				'List the plugin in `modules` once its package exports a module, import it in the bot yourself, or set `future.compatibilityVersion` back to 6.'
		},
		VARLOCK_LOADER_IMPLICIT: {
			why: (_p: {}) =>
				'A varlock schema is found, so @wolfstar/env-utilities loads the environment through varlock, but stars.config does not say so',
			fix: (_p: {}) => "Run `stars doctor --fix` to set `env: { loader: 'varlock' }`, or add it to stars.config by hand."
		},
		VARLOCK_NOT_INSTALLED: {
			why: (_p: {}) => 'A varlock schema is found, but `varlock` is not installed, so the bot loads the dotenv files instead',
			fix: (_p: {}) => 'Install varlock (for example `pnpm add varlock`), or remove the .env.schema.'
		},
		CODEGEN_FAILED: {
			why: (p: { code: number | null; stderr: string }) => `i18next-type-generator exited with code ${p.code}${p.stderr ? `: ${p.stderr}` : ''}`
		}
	}
});

export type CliDiagnosticCode = keyof typeof cliDiagnostics;
