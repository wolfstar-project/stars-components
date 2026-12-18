---
'@wolfstar/create-http-framework': patch
---

Drop the unused `IntegerString` import from the generated `src/lib/types/augments.ts`. Inside `declare module '@wolfstar/env-utilities'` the name already resolves to that module's export, so `stars typecheck` failed with TS6196 under `noUnusedLocals`.
