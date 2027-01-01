---
'@wolfstar/http-framework': minor
---

Return the response of `Client#fetch` as soon as the command replies, so a deferred reply reaches Discord in time. The rest of the command goes on, kept alive by the new `waitUntil` option or by the `waitUntil` of the request.

A Worker that calls `fetch` itself must now pass `waitUntil: (promise) => ctx.waitUntil(promise)`, or what a command does after its reply may be cancelled. `ClientManager#fetch` takes the option too.
