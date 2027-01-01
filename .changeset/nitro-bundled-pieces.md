---
'@wolfstar/http-framework': minor
'@wolfstar/nitro-server': minor
'@wolfstar/vite-server': patch
---

Put the pieces of a project in the Nitro output. `client.load()` loads them from the bundle instead of scanning `dist/`, with the same names and directories, so a project with a `commands` directory needs no `loadPiece` call.
