<div align="center">
  <picture>
    <img src="https://cdn.wolfstar.rocks/assets/stars-components/wordmark.webp" alt="Stars Components" width="440" />
  </picture>

# @wolfstar/cloudflare

**A Stars module that prepares a bot for Cloudflare Workers.**

[![version](https://npmx.dev/api/registry/badge/version/@wolfstar/cloudflare)](https://npmx.dev/package/@wolfstar/cloudflare)
[![downloads](https://npmx.dev/api/registry/badge/downloads/@wolfstar/cloudflare)](https://npmx.dev/package/@wolfstar/cloudflare)
[![license](https://img.shields.io/github/license/wolfstar-project/stars-components?style=flat-square&color=informational)](https://github.com/wolfstar-project/stars-components/blob/main/LICENSE)

</div>

## Installation

```bash
pnpm add -D @wolfstar/cloudflare nitro vite wrangler
```

## Usage

```typescript
// stars.config.ts
import { defineConfig } from '@wolfstar/http-framework/config';

export default defineConfig({
	modules: ['@wolfstar/cloudflare'],
	nitro: { preset: 'cloudflare-module' },
	cloudflare: {
		durableObject: true,
		hyperdrive: { DATABASE_URL: '<hyperdrive id>' }
	}
});
```

The entry default-exports the function that makes the client, as [`@wolfstar/nitro-server`](../nitro-server#cloudflare-workers)
explains. Then build and deploy:

```bash
pnpm stars build
pnpm exec wrangler deploy -c .output/server/wrangler.json
```

Other presets and `stars dev` ignore these options, so the same project still runs on a server.

## Options

| Option          | Type                     | Default | Description                                                                    |
| --------------- | ------------------------ | ------- | ------------------------------------------------------------------------------ |
| `durableObject` | `boolean`                | `false` | Runs the client in a Durable Object. Turn it on when the bot uses connections. |
| `hyperdrive`    | `Record<string, string>` | `{}`    | The ID of the Hyperdrive behind each environment variable.                     |

To type them in `defineConfig`, add `import type {} from '@wolfstar/cloudflare';` to `stars.config.ts`.

### `durableObject`

A Worker cannot use a connection that another request opened, and may stop what a command does after its reply. A Durable
Object has neither limit. The module declares the binding and the migration of the class Nitro exports. All requests go to
one instance.

If `nitro.cloudflare.wrangler.migrations` has migrations of your own, one of them must create `$DurableObject`, and the
module adds none. Cloudflare skips a migration that is placed before the last one it applied, so the order matters:

- If you turn `durableObject` on for a Worker that has migrations, add `{ tag: 'stars-v1', new_sqlite_classes: ['$DurableObject'] }` last.
- If you add your first migration to a Worker that has `durableObject`, put that same entry first.

### `hyperdrive`

Hyperdrive keeps the connections to your database close to it. The module declares a binding named
`HYPERDRIVE_<variable>`. It sets the variable before your project is loaded, so your code reads `process.env.DATABASE_URL`
as on a server.

With `wrangler dev`, give the address of the local database in
`CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE_DATABASE_URL`.

## Limits

The gateway connection, the sharder and the scheduled tasks need a process that stays alive. Run them on a server, next to
the Worker.
