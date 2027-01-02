# @wolfstar/nitro-server

Nitro server integration for Stars projects.

The Stars CLI loads this integration on demand when `stars.config` has a top-level `nitro`, or `experimental.enableNitro`. Existing `stars.config` options and the CLI commands are unchanged.
Install `vite` and `nitro` in the consuming project; the integration uses the project's own versions and Vite configuration.

## Pieces

Nothing imports the pieces of a project, so Nitro cannot find them by itself. The build puts every module of the
directories next to the entry (`commands/`, `listeners/`, …) in the output, and `client.load()` loads them from there.
It scans no directory, and it does not read an old `dist/`. A piece keeps the name and the directories it has in the
source.

- Call `client.load()` with no `baseUserDirectory`. With one, the client scans that directory.
- A path you register yourself with `stores.registerPath()` is still scanned, so it must exist where the server runs.
- A bundle holds one class for each piece. Do not load the same pieces in a default client and in an isolated one: the
  commands would only be registered by the isolated client.
- A file the code opens at runtime, such as the script of a `node:worker_threads` worker, is not in the output.

## Translations

The build also puts in its output the files of `src/locales` (`<language>/<namespace>.json`) and the ones of the modules
that call `ctx.addLocales`. A key in more than one place is the one of the project. An i18n plugin reads them with
`getBundledLocales()` of `@wolfstar/http-framework`, which resolves to the `resources` of i18next, or to `null` when
there are none.

## Plugins

The entry of a `node:http` bot runs unchanged. The generated server entry registers the listen host of
`@wolfstar/http-framework` before the project's entry runs, so `client.listen()` (and `GatewayClient#start()`, which calls
it) binds no port: the client is handed to Nitro with its `postPath`, and its port and address become Nitro's unless
`NITRO_PORT`/`PORT` and `NITRO_HOST`/`HOST` are set. `listen()` then runs `client.afterListen()`: the `postListen` hooks of the
plugins run, and `commands.register: 'on-start'` registers the commands. An entry that default-exports the loaded client
instead still works, and the server entry runs its `afterListen()` before the first request.

- The plugins that start from that hook (`@wolfstar/plugin-api`, `@wolfstar/plugin-broker`,
  `@wolfstar/plugin-scheduled-tasks`) and the gateway connection of `@wolfstar/plugin-gateway` need a process that stays
  alive. Use a preset that keeps a server running, such as `node-server`.
- `@wolfstar/plugin-sharder` works with its `ClusterStrategy` when the shards run the same script as the manager, with
  the `node-server` preset of Nitro `3.0.261029-rc` or later. Every `node:cluster` worker listens on the same port, and the
  manager opens no server. Build with `stars build` and start `.output/server/index.mjs`. `stars dev` cannot fork the
  shards, so keep the sharder off in development. The other strategies are not supported: the manager would get no client
  and fail on start.

## Cloudflare Workers

Workers refuse timers, random values and I/O while a module is evaluated, and a client starts timers when it is made.
Default-export a function that makes the client. With a `cloudflare-*` preset it runs with the first request. With the
other presets it runs at startup. When the start fails, the Worker logs the error, answers 503 and tries again with the
next request.

```typescript
import { Client } from '@wolfstar/http-framework';

export default async function start() {
	const client = new Client();
	await client.load();
	await client.listen({ port: 3000 }); // Hands the client to Nitro, and binds no port
}
```

Two options of `stars.config` replace the `wrangler` ones. The other presets and `stars dev` ignore them, so the same
project still runs on a server:

```typescript
export default defineConfig({
	nitro: { preset: 'cloudflare-module' },
	cloudflare: {
		durableObject: true,
		hyperdrive: { DATABASE_URL: '<hyperdrive id>' }
	}
});
```

Then build and deploy:

```bash
pnpm stars build
pnpm exec wrangler deploy -c .output/server/wrangler.json
```

### `cloudflare.durableObject`

Without it the client runs in the Worker, which has two limits:

- What a command does after its reply may be cancelled.
- A connection opened by one request (Redis, PostgreSQL) cannot be used by another.

With it the client runs in a Durable Object, and the Worker forwards every request to one instance. The build declares the
binding and the migration of the class Nitro exports.

If `nitro.cloudflare.wrangler.migrations` has migrations of your own, one of them must create `$DurableObject`, and the
build adds none. Cloudflare skips a migration that is placed before the last one it applied, so the order matters:

- If you turn `durableObject` on for a Worker that has migrations, add `{ tag: 'stars-v1', new_sqlite_classes: ['$DurableObject'] }` last.
- If you add your first migration to a Worker that has `durableObject`, put that same entry first.

### `cloudflare.hyperdrive`

Hyperdrive keeps the connections to your database close to it. The build declares a binding named
`HYPERDRIVE_<variable>`. It sets the variable before your project is loaded, so your code reads `process.env.DATABASE_URL`
as on a server.

With `wrangler dev`, give the address of the local database in
`CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE_DATABASE_URL`.

### What the build changes

With a Durable Object or a Hyperdrive in the `wrangler` options, the entry is loaded with the first request. An entry that
fails to load is then a 503 with the error in the logs, and not a deploy that is refused.

`varlock/auto-load` and `zlib-sync` are empty modules in a build for Cloudflare. The first runs a CLI, and the variables
and secrets of a Worker are in `process.env` already. The second is an optional native module.

The modules the entry imports, and the pieces, must do no I/O and start no timer when they are evaluated. Move that work
into the function. The gateway connection, the sharder and the scheduled tasks still need a process that stays alive.

## Programmatic usage

The package exports `NitroBuilder`. Pass a resolved `StarsConfig` and a `BuilderContext` from `@wolfstar/schema`:

```typescript
import { NitroBuilder } from '@wolfstar/nitro-server';
import type { BuilderContext, ResolvedStarsConfig } from '@wolfstar/schema';

export async function build(config: ResolvedStarsConfig, context: BuilderContext) {
	const builder = new NitroBuilder(config, context);
	try {
		return await builder.build();
	} finally {
		await builder.close();
	}
}
```

The host supplies `importFromProject` (project-relative dependency loading with diagnostics) and
`pluginRegistrations` (the entry transform that activates installed plugins). The optional `autoImports` creates the
plugin that injects the auto imports of the project. This explicit boundary keeps the
integration independent of the CLI and framework runtimes. `watch()` and `close()` implement the shared builder
lifecycle; `start`, `success`, `failure`, and `log` events expose build status.

Nitro uses `nitro/vite` with a virtual server entry forwarding requests to the application default export’s `fetch` method. The configured preset and output directory are preserved.

Integration coverage lives in `packages/cli/test/nitro-builder.test.ts`, including real builds through the CLI host.

## Development server

The package also exports `createNitroServer`, a native Nitro development server through the same `nitro/vite`
integration — server routes and Nitro's own HMR reload, without a production build:

```typescript
import { createNitroServer } from '@wolfstar/nitro-server';
import type { ResolvedStarsConfig } from '@wolfstar/schema';

export async function dev(config: ResolvedStarsConfig) {
	const server = await createNitroServer(config);
	await server.listen();
	return server; // { vite, nitro, fetch(request), listen(port?), close() }
}
```

A Nitro instance is created upfront and handed to `nitro/vite` through its `_nitro` option — the same extension
point framework integrations like Nuxt use to own the instance. This is what makes two things possible that a bare
`vite.createServer()` wrapper cannot do on its own:

- `server.fetch(request)` dispatches straight through Nitro's router without a listening socket, useful for tests
  and for embedding the dev server behind another transport.
- `server.close()` also calls `nitro.close()`. Nitro's own file watchers and hooks (registered by its Vite plugin)
  only run when Nitro closes; closing just the Vite server would leak them.

`server.nitro` exposes the underlying `Nitro` instance (`hooks`, `logger`, `routing`, `updateConfig`) for advanced
use. `server.vite` is the underlying `ViteDevServer`.
