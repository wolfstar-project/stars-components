---
'@wolfstar/vite-server': minor
---

Build like `tsdown` when the project names no input of its own: every source file next to the entry is an input (tests and declaration files left out), each module is emitted to its own file under `build.outDir`, and the dependencies stay in `node_modules`, linked workspace packages included. The stores load pieces from `dist/commands` and friends, and a worker starts from its own file, which a single bundle left out. A project that sets `build.ssr` or `build.rollupOptions.input` still gets only that input.
