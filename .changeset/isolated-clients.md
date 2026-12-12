---
'@wolfstar/http-framework': minor
---

Add `isolated: true` to `ClientOptions`. An isolated client gets its own container with its own REST instance, logger, stores and application command registry, so several Discord applications can share one process. Add `ClientManager` to route each path to one client through `fetch` or `listen`, and `Client#destroy` to stop one client without touching the others. Interactions now expose the `client` that received them and its `rest`.
