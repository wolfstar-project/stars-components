# with-nitro

An HTTP bot built and served by **Nitro**, turned on by the `nitro` key of the `stars` CLI's configuration.

## What it shows

- [`stars.config.ts`](./stars.config.ts) — `nitro: {}`, which is all it takes
- [`src/main.ts`](./src/main.ts) — the entry exports the function that makes the client, so it also runs on Cloudflare
  Workers, which refuse timers and I/O while a module loads. It calls `client.listen()` as on `node:http`. Under Nitro it binds no port:
  the generated server entry takes the client and forwards every request to `client.fetch(request)`, the Fetch-based
  counterpart of `listen()`. An entry that default-exports the loaded `Client` instead still works
- `stars build` writes `.output/` (not `dist/`), or the directory the host reads (`.vercel/output` on Vercel); `stars dev` rebuilds and restarts on changes
- `client.load()` loads the pieces of `src/commands` from the bundle: `stars build` puts them in the output

## Setup

```bash
cp .env.example .env
# fill DISCORD_TOKEN, DISCORD_PUBLIC_KEY, DISCORD_CLIENT_ID
pnpm --filter with-nitro build
pnpm --filter with-nitro start   # node .output/server/index.mjs
```

## Deploy

The same bot builds for a serverless or edge platform with that platform's
[preset](https://nitro.build/deploy), and no change to its code:

```bash
pnpm exec stars build --preset cloudflare-module
```

`NITRO_PRESET` and `nitro.preset` do the same. With none of them, Nitro detects the host in its own builds (Vercel,
Netlify, Cloudflare and others), and makes a Node server elsewhere. `client.fetch()` also works directly with `Bun.serve`, `Deno.serve`, or a Worker's `fetch` handler without Nitro.
