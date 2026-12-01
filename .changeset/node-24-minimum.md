---
'@wolfstar/cli': major
'@wolfstar/env-utilities': major
'@wolfstar/http-framework': major
'@wolfstar/http-framework-test-utils': major
'@wolfstar/reddit-helpers': major
'@wolfstar/safe-fetch': major
'@wolfstar/shared-http-pieces': major
'@wolfstar/shared-influx-pieces': major
'@wolfstar/twitch-helpers': major
'@wolfstar/weather-helpers': major
'@wolfstar/create-http-framework': minor
---

feat!: require Node.js 24 or newer (`engines.node` is now `>=24`) in the packages that depend on `@sapphire/*`. Node.js 20 and 22 are no longer supported by these packages. `@wolfstar/create-http-framework` now writes `"node": ">=24"` into the `package.json` of the projects it scaffolds (`>=24.17.0` with the gateway, as before).
