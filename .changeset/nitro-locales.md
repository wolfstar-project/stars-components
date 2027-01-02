---
'@wolfstar/http-framework': minor
'@wolfstar/nitro-server': minor
'@wolfstar/vite-server': minor
'@wolfstar/cli': minor
'@wolfstar/shared-http-pieces': minor
---

Put the translations of `src/locales` and of `ctx.addLocales` in a Nitro build, and add `getBundledLocales()`, which returns them as the `resources` of i18next. A key the project and a module both translate is now the one of the project, in every build
