---
'@wolfstar/vite-server': patch
---

Import the runtime plugin of a module by its package name when the package exports the file, so `stars build` leaves it in `node_modules`. A module that gave its plugin as a path (`new URL('./pieces.js', import.meta.url)`, as `@wolfstar/shared-http-pieces` does) was copied into `dist` with the files it imports, so the bot held two copies of the package: what the bot set on one (the invite link of `/info`, the repository, Sentry) the pieces read from the other.
