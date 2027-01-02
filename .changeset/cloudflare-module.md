---
'@wolfstar/cloudflare': minor
'@wolfstar/nitro-server': minor
---

Add `@wolfstar/cloudflare`, a module that runs the client in a Durable Object and sets the variables behind a Hyperdrive. With either, a Cloudflare build loads the project with the first request, so the Worker starts faster. `varlock/auto-load` and `zlib-sync` are empty modules in a Cloudflare build
