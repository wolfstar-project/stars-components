---
'@wolfstar/create-http-framework': minor
---

Scaffold the same entry for `--build vite-nitro` as for the other builds: `src/main.ts` calls `client.listen()` (`client.start()` with `--gateway`) instead of default-exporting the client, and the project reads `HTTP_ADDRESS` and `HTTP_PORT` like the others. Nitro listens on them unless the platform sets `PORT` or `NITRO_PORT`.
