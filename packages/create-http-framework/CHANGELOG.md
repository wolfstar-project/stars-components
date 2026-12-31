# Changelog

## 2.12.2

### Patch Changes

- [#491](https://github.com/wolfstar-project/stars-components/pull/491) [`b83f3f1`](https://github.com/wolfstar-project/stars-components/commit/b83f3f1d5b7850703f4ffcff3fa285d1160b651b) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

- [#493](https://github.com/wolfstar-project/stars-components/pull/493) [`090b2bb`](https://github.com/wolfstar-project/stars-components/commit/090b2bbb4c3f448c88489cb5856cd9248266320e) - fix(deps): update dependency @vercel/detect-agent to v2 Thanks [@renovate](https://github.com/apps/renovate)!

## 2.12.1

### Patch Changes

- [#477](https://github.com/wolfstar-project/stars-components/pull/477) [`502c79d`](https://github.com/wolfstar-project/stars-components/commit/502c79d0058af5fb96add75e606d390dcde1bbcc) - Drop the unused `IntegerString` import from the generated `src/lib/types/augments.ts`. Inside `declare module '@wolfstar/env-utilities'` the name already resolves to that module's export, so `stars typecheck` failed with TS6196 under `noUnusedLocals`. Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.12.0

### Minor Changes

- [#475](https://github.com/wolfstar-project/stars-components/pull/475) [`6c1ec80`](https://github.com/wolfstar-project/stars-components/commit/6c1ec807105ea975bc72dc52f3aa405877fde480) - Scaffold the same entry for `--build vite-nitro` as for the other builds: `src/main.ts` calls `client.listen()` (`client.start()` with `--gateway`) instead of default-exporting the client, and the project reads `HTTP_ADDRESS` and `HTTP_PORT` like the others. Nitro listens on them unless the platform sets `PORT` or `NITRO_PORT`. Thanks [@RedStar071](https://github.com/RedStar071)!

### Patch Changes

- [#476](https://github.com/wolfstar-project/stars-components/pull/476) [`323e19f`](https://github.com/wolfstar-project/stars-components/commit/323e19f86c14aa317b1427d3dc9651a85a2fc678) - Register `@wolfstar/plugin-i18next` with its `./plugin` factory in the `plugins` option of the client, so a project scaffolded with `--i18n` builds again. Version 5 of the plugin removed the `./register` entrypoint the template imported. Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.11.6

### Patch Changes

- [#454](https://github.com/wolfstar-project/stars-components/pull/454) [`2c8071c`](https://github.com/wolfstar-project/stars-components/commit/2c8071cde47fd443c946307cef2d74e7dc38c8e6) - fix(deps): update all non-major dependencies Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.11.5

### Patch Changes

- [#440](https://github.com/wolfstar-project/stars-components/pull/440) [`90af87c`](https://github.com/wolfstar-project/stars-components/commit/90af87c70806079963564b44e3a7b17a8b15e10e) - fix: the generated Redis `compose.yaml` listens on `127.0.0.1` only and has a healthcheck Thanks [@lorypelli](https://github.com/lorypelli)!

## 2.11.4

### Patch Changes

- [#426](https://github.com/wolfstar-project/stars-components/pull/426) [`8e7a738`](https://github.com/wolfstar-project/stars-components/commit/8e7a73803aac6d85296c0a169b3f56cb062a62e1) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 2.11.3

### Patch Changes

- [#428](https://github.com/wolfstar-project/stars-components/pull/428) [`f81e876`](https://github.com/wolfstar-project/stars-components/commit/f81e8767e628a84aa0347e410fe2b823391b295b) - fix(deps): update dependency cross-spawn to v8 Thanks [@renovate](https://github.com/apps/renovate)!

## 2.11.2

### Patch Changes

- [#389](https://github.com/wolfstar-project/stars-components/pull/389) [`9a2833f`](https://github.com/wolfstar-project/stars-components/commit/9a2833fda309135ba580375b1a1896640db85829) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 2.11.1

### Patch Changes

- [#410](https://github.com/wolfstar-project/stars-components/pull/410) [`00ebc7c`](https://github.com/wolfstar-project/stars-components/commit/00ebc7c9c5b3a0092024743e20f8ccce8a22e400) - fix(deps): update all non-major dependencies Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.11.0

### Minor Changes

- [#407](https://github.com/wolfstar-project/stars-components/pull/407) [`4378c5b`](https://github.com/wolfstar-project/stars-components/commit/4378c5bcfc3b6d94e32df0c44c35936b067b2921) - feat!: require Node.js 24 or newer (`engines.node` is now `>=24`) in the packages that depend on `@sapphire/*`. Node.js 20 and 22 are no longer supported by these packages. `@wolfstar/create-http-framework` now writes `"node": ">=24"` into the `package.json` of the projects it scaffolds (`>=24.17.0` with the gateway, as before). Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.10.1

### Patch Changes

- [#317](https://github.com/wolfstar-project/stars-components/pull/317) [`595a252`](https://github.com/wolfstar-project/stars-components/commit/595a2520c6bfbeb28c71247869194c7476aa49a2) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 2.10.0

### Minor Changes

- [#310](https://github.com/wolfstar-project/stars-components/pull/310) [`ac1a29b`](https://github.com/wolfstar-project/stars-components/commit/ac1a29b9230e89d3ead7be6bc539ff6d6462b83b) - Scaffold varlock projects. `--env varlock` (or the **Environment schema** feature in the prompt) adds a starter `.env.schema` with the bot's variables, the `varlock` dependency, and derives `Env` from the schema (`@generateTsTypes` plus `EnvFromVarlock`) instead of declaring it by hand. For `tsdown` and `vite` projects `stars.config.ts` also sets `env: { loader: 'varlock' }`. A target directory that already has a `.env.schema` or depends on `varlock` is detected without the flag: `varlock` stays a dependency and `stars.config.ts` sets the loader, and an existing `.env.schema` is never overwritten. Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.9.0

### Minor Changes

- [#284](https://github.com/wolfstar-project/stars-components/pull/284) [`c71eb0f`](https://github.com/wolfstar-project/stars-components/commit/c71eb0fca8b4dc54aa080d2b9e96854c918c2c40) - Scaffold the solution-style root `tsconfig.json` of compatibility version 6 for `tsdown`, `vite` and `vite-nitro` projects.

    The generated `tsconfig.json` is `{ "files": [], "references": [...] }` pointing at the `.stars/tsconfig.app.json` and `.stars/tsconfig.node.json` that `stars prepare` writes, instead of extending `./.stars/tsconfig.json` and repeating `include`/`exclude`/`rootDir`/`outDir` per build tool, and the project gets a `typecheck` script running `stars typecheck`. The manifest records the `compatibilityVersion` the project was generated for. A rerun replaces the root `tsconfig.json` only when it is what the generator wrote before (this version's or the old `extends` one, compared as JSON so a formatter does not matter) and keeps, and warns about, a hand-edited one. The generated `AGENTS.md` and `README.md` document the script. The `tsc` branch is unchanged. Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.8.1

### Patch Changes

- [#253](https://github.com/wolfstar-project/stars-components/pull/253) [`05a8443`](https://github.com/wolfstar-project/stars-components/commit/05a8443cf6ba64950c9e2fed5ebdd13c03b6cc06) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 2.8.0

### Minor Changes

- [#258](https://github.com/wolfstar-project/stars-components/pull/258) [`62e40b1`](https://github.com/wolfstar-project/stars-components/commit/62e40b144ac552476eaf00d00e73a8e6f6350f6b) - feat(create-http-framework): scaffold `AGENTS.md`, `llms.txt`, the framework lint rules and an optional dev tunnel ([#252](https://github.com/wolfstar-project/stars-components/issues/252))

    Every project now gets an `AGENTS.md` (its commands, layout and the rules that are easy to get wrong) and an
    `llms.txt` (the upstream documentation by topic), both describing only the features it was created with. With a
    linter, the generated `.oxlintrc.json` or `eslint.config.mjs` enables the rules of
    `@wolfstar/eslint-plugin-http-framework`. `--tunnel` (or the **Dev tunnel** feature in the prompt) writes
    `dev: { tunnel: true }` to `stars.config`, so `stars dev` opens a cloudflared quick tunnel. Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.7.0

### Minor Changes

- [#243](https://github.com/wolfstar-project/stars-components/pull/243) [`19e6bf6`](https://github.com/wolfstar-project/stars-components/commit/19e6bf62dfbf2dba11644d08bbc2570179f0c177) - Add an `env` option to `stars.config` that mirrors `@wolfstar/env-utilities`' setup options and is registered
  automatically as the first import of the built entry, before plugin registrations and the bot's own modules. Add
  Nuxt-style lifecycle `hooks` (`config:resolved`, `env:options`, `prepare:*`, `builder:created`, `tsdown:options`,
  `build:*`, `dev:*`) run with `hookable`.

    `future.compatibilityVersion: 5` is now the default: it is version 4 plus the automatic `env` registration, which
    turns on when the project depends on `@wolfstar/env-utilities` (and stays off with Nitro). Version 4 is still
    supported. Version 3 is end-of-life: it still works, now reports a `COMPATIBILITY_VERSION_EOL` warning, and will be
    removed in the next major.

    Projects generated by `@wolfstar/create-http-framework` with the `tsdown` or `vite` build no longer call `setup()`
    from `@wolfstar/env-utilities` by hand; `tsc` and JavaScript projects keep it and set `env: false`. Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.6.1

### Patch Changes

- [#227](https://github.com/wolfstar-project/stars-components/pull/227) [`ae15eef`](https://github.com/wolfstar-project/stars-components/commit/ae15eef45d0f85c630b8563b5436b9cd6379e64d) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 2.6.0

### Minor Changes

- [#225](https://github.com/wolfstar-project/stars-components/pull/225) [`f77580a`](https://github.com/wolfstar-project/stars-components/commit/f77580a27f5f678461cb82b13f3f31007fbf6f61) - Add the `vite` and `vite-nitro` build tools to `--build`, and scaffolding for `@wolfstar/plugin-gateway`, `@wolfstar/plugin-cache` (in memory or Redis) and `@wolfstar/plugin-sharder` through the new `--gateway`, `--cache`, `--redis` and `--sharder` options. Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.5.2

### Patch Changes

- [#210](https://github.com/wolfstar-project/stars-components/pull/210) [`7f15974`](https://github.com/wolfstar-project/stars-components/commit/7f159741397a26412ba4cd7f0b5b1d5324326335) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 2.5.1

### Patch Changes

- [#178](https://github.com/wolfstar-project/stars-components/pull/178) [`6d63859`](https://github.com/wolfstar-project/stars-components/commit/6d63859d5eede5367868daa8e9ab89a739407de1) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

- [#191](https://github.com/wolfstar-project/stars-components/pull/191) [`baf401e`](https://github.com/wolfstar-project/stars-components/commit/baf401e7e2857edc2b2b860349898802ac91d15f) - Generate an extendable .stars/tsconfig.json during prepare, dev and build with TypeScript paths matching tsdown aliases, and extend it in scaffolded projects.

    Include Sapphire base, extra-strict, and decorators compiler options in the generated configuration, with ESNext/Bundler and noEmit for bundler builds.

    Align bundler compiler options with Nitro: isolated modules, verbatim syntax, JavaScript sources, explicit TypeScript extensions, package imports, and web API types. Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.5.0

### Minor Changes

- [#182](https://github.com/wolfstar-project/stars-components/pull/182) [`93544d5`](https://github.com/wolfstar-project/stars-components/commit/93544d53776cb46aa3126996435388a80834335b) - Make the Stars workflow convention-first: compatibility version 4 is now the default, `stars dev` forces development mode, `src/locales` is copied and watched automatically, and environment files are discovered under both `src/` and the project root.

    The interactive dev UI now supports `t` to open or close a public quick tunnel without configuring `dev.tunnel`. Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.4.1

### Patch Changes

- [#167](https://github.com/wolfstar-project/stars-components/pull/167) [`6836885`](https://github.com/wolfstar-project/stars-components/commit/6836885e5998f7af6d346fd30286ecede047389c) - feat: add a compact, replaceable default Stars banner

    `createStarsBanner()` uses a small built-in Stars logo, accepts a custom `logo` array as a replacement, and supports
    `logo: false` for text-only output. Newly scaffolded projects and the runnable examples use this helper instead of
    embedding the default artwork in every entry file. Thanks [@RedStar071](https://github.com/RedStar071)!

- [#169](https://github.com/wolfstar-project/stars-components/pull/169) [`f9bc134`](https://github.com/wolfstar-project/stars-components/commit/f9bc134f5161b4757fc254febf85df6bacb6a9f9) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 2.4.0

### Minor Changes

- [#164](https://github.com/wolfstar-project/stars-components/pull/164) [`05fca34`](https://github.com/wolfstar-project/stars-components/commit/05fca3434124f40a41f9af5dc4e6d083f570acc0) - feat: scaffold the build inside `stars.config`

    Generated TypeScript projects no longer ship a `tsdown.config.ts`: the build lives in `stars.config.ts` alongside
    everything else the `stars` CLI reads, and `future: { compatibilityVersion: 4 }` opts them into the next major's
    defaults — auto imports wired into the build, and `stars.config` as the only build configuration.

    The generated `tsconfig.json` includes `.stars/*.d.ts` so the auto imports are typed and declares the `paths` for the
    built-in `~`/`@`/`~~`/`@@` aliases, and the generated `.gitignore` covers `.stars/`. Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.3.0

### Minor Changes

- [#158](https://github.com/wolfstar-project/stars-components/pull/158) [`f513392`](https://github.com/wolfstar-project/stars-components/commit/f51339281ad17ae83ef779a4fe97d4502551f59c) - feat: scaffold projects on top of the `stars` CLI

    Generated projects now depend on `@wolfstar/cli`, ship a `stars.config.ts` (or `stars.config.js`) file that imports
    `defineConfig` from `@wolfstar/http-framework/config`, and use `stars dev` / `stars build` as their `dev` and `build`
    scripts for every language and build tool, replacing the per-tool `watch`, `watch:start` and `tsc-watch` wiring. The
    `generate:i18n` script now runs `stars codegen`. Thanks [@RedStar071](https://github.com/RedStar071)!

### Patch Changes

- [#159](https://github.com/wolfstar-project/stars-components/pull/159) [`214a6aa`](https://github.com/wolfstar-project/stars-components/commit/214a6aa40aa1925baa149924612c499d9bffba50) - Drop the generated `src/lib/setup/logger` module and the `@wolfstar/logger` dependency from scaffolded projects: `container.logger` is now provided by `@wolfstar/http-framework` out of the box. Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.2.0

### Minor Changes

- [#150](https://github.com/wolfstar-project/stars-components/pull/150) [`cdf6bf9`](https://github.com/wolfstar-project/stars-components/commit/cdf6bf9b91cef1ed50f9a788449e26bcbed2b647) - feat: revamp the generated project template to match the monorepo's `examples/basic` reference
  (env/logger/banner setup, `@wolfstar/env-utilities` typed env augmentation), replace i18n
  scaffolding with `@wolfstar/plugin-i18next` (dropping the deprecated
  `@wolfstar/http-framework-i18n`), and add `--subcommands` / `--subcommands-advanced` / `--testing`
  toggles for a subcommand example command (flat, or with subcommand groups) and a vitest +
  `@wolfstar/http-framework-test-utils` testing setup.

    BREAKING (for scripted `--i18n --no-interactive` callers): the i18n toggle now installs and
    scaffolds against `@wolfstar/plugin-i18next` instead of the deprecated
    `@wolfstar/http-framework-i18n`. Thanks [@RedStar071](https://github.com/RedStar071)!

### Patch Changes

- [#152](https://github.com/wolfstar-project/stars-components/pull/152) [`ce8f77a`](https://github.com/wolfstar-project/stars-components/commit/ce8f77a11a3eb825c77d021807827f400affa232) - fix: rerunning the generator with `--ignore` against an existing project (e.g. to toggle a feature
  or switch `--language`) now removes stale files left behind by the previous run — e.g.
  `src/commands/math.ts` after disabling `--subcommands`, or the previous language's `src/main.*`
  after switching `--language` — instead of leaving them with imports for packages `package.json` no
  longer declares. Hand-edited files are detected and left in place with a warning rather than being
  deleted. Thanks [@RedStar071](https://github.com/RedStar071)!

- [#151](https://github.com/wolfstar-project/stars-components/pull/151) [`e32aea1`](https://github.com/wolfstar-project/stars-components/commit/e32aea17e3b2bd29fdfeacd4efe169ed901ff5c8) - build: replace tsc with golar as typechecker, bump typescript to 7.0.2

    `typecheck` scripts now run `golar tsc` instead of `tsc` directly. This is a dev-tooling-only change with no effect on published output. Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.1.4

### Patch Changes

- [#126](https://github.com/wolfstar-project/stars-components/pull/126) [`abf7f77`](https://github.com/wolfstar-project/stars-components/commit/abf7f77462ae91c9840a08e273899e4027f2253a) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 2.1.3

### Patch Changes

- [#102](https://github.com/wolfstar-project/stars-components/pull/102) [`2d38bab`](https://github.com/wolfstar-project/stars-components/commit/2d38bab7745fb898809cd65de3337b9bcf42d976) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

- [#122](https://github.com/wolfstar-project/stars-components/pull/122) [`a1dc4e9`](https://github.com/wolfstar-project/stars-components/commit/a1dc4e9cfb8c2b8aa34d65223b8c82f800d47e2e) - Fixed scaffolded projects never loading their commands. `client.load()` locates the `commands` directory relative to `package.json`'s `main` field (falling back to the working directory when `main` is unset), not relative to the file that calls it — but the generated `package.json` had no `main` field, so `client.load()` resolved to the project root instead of `dist/commands` (or `src/commands` for the JavaScript template). Combined with the entry point previously passing `baseUserDirectory: join(dirname(fileURLToPath(import.meta.url)), 'commands')`, which doubled the `commands` segment, scaffolded bots never registered any commands.

    The generated `package.json` now sets `main` to the file the `start` script actually runs (`dist/index.js` for TypeScript, `src/index.js` for JavaScript), and the entry point calls `client.load()` with no arguments, matching the convention used by `examples/basic` and the production bots `staryl`/`ring`. Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.1.2

### Patch Changes

- [#107](https://github.com/wolfstar-project/stars-components/pull/107) [`dd057a9`](https://github.com/wolfstar-project/stars-components/commit/dd057a9096cbbaa0d80a69de6b4f10a838cdfadf) - Restore npm provenance attestation on publish for all packages Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.1.1

### Patch Changes

- [#93](https://github.com/wolfstar-project/stars-components/pull/93) [`adce4cb`](https://github.com/wolfstar-project/stars-components/commit/adce4cb983e7f60d23bbd6d13f66adba4e2a08f5) - chore: upgrade tsdown to 0.22.14 and migrate `deps.skipNodeModulesBundle` to `deps.neverBundle` Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.1.0

### Minor Changes

- [#73](https://github.com/wolfstar-project/stars-components/pull/73) [`028e842`](https://github.com/wolfstar-project/stars-components/commit/028e84269c7be8b01cdf1f31caeb3c48d0f1fe72) - Add interactive and CLI options for language (TS/JS), build tool, linter, and formatter when scaffolding new projects. Thanks [@RedStar071](https://github.com/RedStar071)!

### Patch Changes

- [#75](https://github.com/wolfstar-project/stars-components/pull/75) [`5204d33`](https://github.com/wolfstar-project/stars-components/commit/5204d338fc16e9f7768730f613ba4f21d44de31a) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

- [#74](https://github.com/wolfstar-project/stars-components/pull/74) [`17f7e95`](https://github.com/wolfstar-project/stars-components/commit/17f7e9510cda542f29dcd1dc75d63b7b0d99c008) - Address scaffold review follow-ups: standardize non-interactive mode on `--no-interactive` (drop the `--yes` / `-y` alias) and update the README and `--help` output to match, make the generated tsdown `watch:start` script actually pass `--watch`, warn when `--build` is supplied alongside `--language js`, drop the redundant build-tool initializer, and omit the oxlint `typescript` plugin from `.oxlintrc.json` for JavaScript projects. Thanks [@blacksmith-sh](https://github.com/apps/blacksmith-sh)!

- [#72](https://github.com/wolfstar-project/stars-components/pull/72) [`dda5fa7`](https://github.com/wolfstar-project/stars-components/commit/dda5fa743162aab58582538438dd8d275b30b939) - Add package READMEs documenting installation, usage, and exports. A patch release publishes them to npm so both packages render proper documentation on their package pages. Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.0.1

### Patch Changes

- [#59](https://github.com/wolfstar-project/stars-components/pull/59) [`b9be51e`](https://github.com/wolfstar-project/stars-components/commit/b9be51ef038beaa1169cf43e4507b1ad2f3ad9db) - Add provenance attestation to publishConfig for all packages

## 2.0.0

### Major Changes

- [#54](https://github.com/wolfstar-project/stars-components/pull/54) [`5f631d0`](https://github.com/wolfstar-project/stars-components/commit/5f631d045151b29f11915c88c81e893c5a0f37e7) - Improve CLI with Vite-inspired argument parsing (`--yes`, `--overwrite`, `--interactive`, `--help`), automatic AI agent detection via `@vercel/detect-agent`, parallel npm version fetching, and directory overwrite handling.
