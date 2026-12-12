---
'@wolfstar/http-framework': patch
---

Fix a reloaded command losing its route. A hot reload, or a `loadPiece` call that replaced a loaded command, answered `Unknown command name` afterwards, because unloading the previous command removed the mapping the new one had just added.
