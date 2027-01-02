---
'@wolfstar/cli': minor
'@wolfstar/nitro-server': minor
---

`stars commands diff`, `stars commands deploy` and the command types of `stars codegen` work in a Nitro project, whatever its preset is. `stars` builds the project for Node.js in `.stars/commands` to read its commands, so they no longer need `stars build` first
