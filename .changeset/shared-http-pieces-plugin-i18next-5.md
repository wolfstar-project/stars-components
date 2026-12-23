---
'@wolfstar/shared-http-pieces': major
---

Support `@wolfstar/plugin-i18next` 5, which removed its `./register` entrypoint.

This package no longer activates the i18next plugin, and `@wolfstar/plugin-i18next` `^5.0.0` is now a peer dependency. To upgrade:

- Add `@wolfstar/plugin-i18next@^5` to your dependencies.
- With the Stars CLI, list `@wolfstar/plugin-i18next/module` in `modules` in `stars.config`.
- Without it, pass `plugins: [i18nPlugin()]` from `@wolfstar/plugin-i18next/plugin` to the `Client`.
