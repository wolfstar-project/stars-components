---
'@wolfstar/nitro-server': minor
'@wolfstar/schema': minor
'@wolfstar/cli': minor
---

Add `cloudflare` to `stars.config`: `durableObject` runs the client in a Durable Object, and `hyperdrive` sets the variables behind a Hyperdrive. With either, a Cloudflare build loads the project with the first request, so the Worker starts faster. `varlock/auto-load` and `zlib-sync` are empty modules in a Cloudflare build
