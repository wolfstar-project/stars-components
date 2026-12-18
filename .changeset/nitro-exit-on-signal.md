---
'@wolfstar/nitro-server': patch
---

End a `node-server` build on `SIGINT` and `SIGTERM` as `node:http` does. Nitro's graceful shutdown closed its server and returned, so a gateway connection or a Redis client kept the process alive until `SIGKILL`. Once Nitro closes, the entry now exits with code 130 or 143, unless the project's entry added its own handler for the signal.
