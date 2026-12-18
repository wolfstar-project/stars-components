---
'@wolfstar/http-framework': minor
'@wolfstar/nitro-server': minor
---

Run the same entry on `node:http` and on Nitro. `Client#listen()` binds no port when a listen host is registered on `globalThis[ListenHostKey]`: it hands the client, its `postPath`, its port and its address to the host, then runs `afterListen()`. The Nitro server entry registers one before the project's entry runs, so a `main.ts` that calls `client.listen()` (or `GatewayClient#start()`) needs no default export, and Nitro listens on the port and address it gave unless `NITRO_PORT`/`PORT` and `NITRO_HOST`/`HOST` are set. An entry that default-exports the client still works.
