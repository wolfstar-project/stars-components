---
'@wolfstar/http-framework': minor
'@wolfstar/nitro-server': patch
---

Add `Client#afterListen()`, which runs what `listen()` runs once its server listens: the `postListen` hooks of the plugins, then the `commands.register: 'on-start'` registration. It runs once per client, and `listen()` calls it. The Nitro server entry now calls it before the first request, so the plugins that start from `postListen` (the API server of `@wolfstar/plugin-api`, the broker consumer, the scheduled tasks) start under `experimental.enableNitro`, where they never did.
