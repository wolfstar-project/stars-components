---
'@wolfstar/create-http-framework': patch
---

Register `@wolfstar/plugin-i18next` with its `./plugin` factory in the `plugins` option of the client, so a project scaffolded with `--i18n` builds again. Version 5 of the plugin removed the `./register` entrypoint the template imported.
