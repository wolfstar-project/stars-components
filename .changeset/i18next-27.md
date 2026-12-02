---
'@wolfstar/i18next-backend': minor
'@wolfstar/shared-http-pieces': minor
---

Update `i18next` to v27. `Backend` declares `callbackApi = true`, the calling convention i18next 27 reads from a backend instead of guessing it from the number of `read()` parameters, which also works with i18next 25 and 26, and `@wolfstar/shared-http-pieces` depends on `i18next` ^27.2.10. Nothing else in these packages used an option or a type that i18next 27 removed. An application that uses its own `i18next` option gets the i18next 27 defaults (an empty translation falls back, a language code without a region such as `EN` is lower-cased, `t()` types require the options of a string with `{{variables}}`); the [migration guide](https://www.i18next.com/misc/migration-guide#v26.x.x-to-v27.0.0) lists the option that restores each.
