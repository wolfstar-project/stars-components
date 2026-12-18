---
'@wolfstar/create-http-framework': patch
---

Register `@wolfstar/plugin-i18next` with its `./plugin` factory in the `plugins` option of the client, so a project scaffolded with `--i18n` builds again. Version 5 of the plugin removed the `./register` entrypoint the template imported.

With `--build vite-nitro`, `src/main.ts` also finds the locales when Nitro puts it in a chunk under `.output/server/_chunks`: it takes the nearest `locales` directory.
