---
'@wolfstar/http-framework': minor
---

Return the response of `Client#fetch` as soon as the command replies, so a deferred reply reaches Discord in time. The rest of the command goes on, kept alive by the new `waitUntil` option or by the `waitUntil` of the request.
