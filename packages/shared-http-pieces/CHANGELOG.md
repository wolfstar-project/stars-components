# Changelog

## 4.0.1

### Patch Changes

- [#491](https://github.com/wolfstar-project/stars-components/pull/491) [`b83f3f1`](https://github.com/wolfstar-project/stars-components/commit/b83f3f1d5b7850703f4ffcff3fa285d1160b651b) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`b83f3f1`](https://github.com/wolfstar-project/stars-components/commit/b83f3f1d5b7850703f4ffcff3fa285d1160b651b)]:
    - @wolfstar/env-utilities@3.0.5
    - @wolfstar/http-framework@7.3.2

## 4.0.0

### Major Changes

- [#495](https://github.com/wolfstar-project/stars-components/pull/495) [`4b7129e`](https://github.com/wolfstar-project/stars-components/commit/4b7129ebb34772736985ead140d528969bc81786) - Support `@wolfstar/plugin-i18next` 5, which removed its `./register` entrypoint.

    This package no longer activates the i18next plugin, and `@wolfstar/plugin-i18next` `^5.0.0` is now a peer dependency. To upgrade:

    - Add `@wolfstar/plugin-i18next@^5` to your dependencies.
    - With the Stars CLI, list `@wolfstar/plugin-i18next/module` in `modules` in `stars.config`.
    - Without it, pass `plugins: [i18nPlugin()]` from `@wolfstar/plugin-i18next/plugin` to the `Client`. Thanks [@wolfstarbot](https://github.com/wolfstarbot)!

## 3.1.5

### Patch Changes

- [#483](https://github.com/wolfstar-project/stars-components/pull/483) [`1f25e98`](https://github.com/wolfstar-project/stars-components/commit/1f25e98079bbe1d7e1570fc3dd408fe15a9531de) - Give `/info` explicit contexts (servers, direct messages with the bot, other private channels) and integration types (server and user install). Without them, Discord kept the contexts the command was first deployed with, and the command registry updated `/info` at every start. Thanks [@wolfstarbot](https://github.com/wolfstarbot)!

## 3.1.4

### Patch Changes

- [#454](https://github.com/wolfstar-project/stars-components/pull/454) [`2c8071c`](https://github.com/wolfstar-project/stars-components/commit/2c8071cde47fd443c946307cef2d74e7dc38c8e6) - fix(deps): update all non-major dependencies Thanks [@RedStar071](https://github.com/RedStar071)!
- Updated dependencies [[`2c8071c`](https://github.com/wolfstar-project/stars-components/commit/2c8071cde47fd443c946307cef2d74e7dc38c8e6), [`e31d72f`](https://github.com/wolfstar-project/stars-components/commit/e31d72f2d357f6b5cfdc9aa6584f370bd63ee3a5), [`34801e6`](https://github.com/wolfstar-project/stars-components/commit/34801e6e1a835a1c066888ebe07330293fcc9701)]:
    - @wolfstar/env-utilities@3.0.4
    - @wolfstar/http-framework@7.1.0

## 3.1.3

### Patch Changes

- [#426](https://github.com/wolfstar-project/stars-components/pull/426) [`8e7a738`](https://github.com/wolfstar-project/stars-components/commit/8e7a73803aac6d85296c0a169b3f56cb062a62e1) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`8e7a738`](https://github.com/wolfstar-project/stars-components/commit/8e7a73803aac6d85296c0a169b3f56cb062a62e1)]:
    - @wolfstar/env-utilities@3.0.3
    - @wolfstar/http-framework@7.0.4

## 3.1.2

### Patch Changes

- [#420](https://github.com/wolfstar-project/stars-components/pull/420) [`4adfada`](https://github.com/wolfstar-project/stars-components/commit/4adfada283403be3a2dd54694652cc677c9b5c94) - Show a single average CPU usage in `/info` instead of one value per core, which was unreadable on hosts with many cores. The value is now the share of time the cores spent busy rather than busy time divided by idle time. Thanks [@RedStar071](https://github.com/RedStar071)!

## 3.1.1

### Patch Changes

- [#414](https://github.com/wolfstar-project/stars-components/pull/414) [`5da5cd1`](https://github.com/wolfstar-project/stars-components/commit/5da5cd129e183fd9972cda0444b4c1d6dcb93e4f) - Depend on `@wolfstar/plugin-i18next` 4.0.0, which builds on i18next 27, so the shared pieces and the plugin use a single copy of i18next. Thanks [@RedStar071](https://github.com/RedStar071)!
- Updated dependencies [[`8734d46`](https://github.com/wolfstar-project/stars-components/commit/8734d4645a5e2a28839a0b822f016270536c4560)]:
    - @wolfstar/http-framework@7.0.2

## 3.1.0

### Minor Changes

- [#412](https://github.com/wolfstar-project/stars-components/pull/412) [`17e09c9`](https://github.com/wolfstar-project/stars-components/commit/17e09c9bfb858c46b564d169bdc380d9665cdf18) - Update `i18next` to v27. `Backend` declares `callbackApi = true`, the calling convention i18next 27 reads from a backend instead of guessing it from the number of `read()` parameters, which also works with i18next 25 and 26, and `@wolfstar/shared-http-pieces` depends on `i18next` ^27.2.10. Nothing else in these packages used an option or a type that i18next 27 removed. An application that uses its own `i18next` option gets the i18next 27 defaults (an empty translation falls back, a language code without a region such as `EN` is lower-cased, `t()` types require the options of a string with `{{variables}}`); the [migration guide](https://www.i18next.com/misc/migration-guide#v26.x.x-to-v27.0.0) lists the option that restores each. Thanks [@RedStar071](https://github.com/RedStar071)!

## 3.0.1

### Patch Changes

- [#410](https://github.com/wolfstar-project/stars-components/pull/410) [`00ebc7c`](https://github.com/wolfstar-project/stars-components/commit/00ebc7c9c5b3a0092024743e20f8ccce8a22e400) - fix(deps): update all non-major dependencies Thanks [@RedStar071](https://github.com/RedStar071)!
- Updated dependencies [[`00ebc7c`](https://github.com/wolfstar-project/stars-components/commit/00ebc7c9c5b3a0092024743e20f8ccce8a22e400)]:
    - @wolfstar/env-utilities@3.0.1
    - @wolfstar/http-framework@7.0.1

## 3.0.0

### Major Changes

- [#407](https://github.com/wolfstar-project/stars-components/pull/407) [`4378c5b`](https://github.com/wolfstar-project/stars-components/commit/4378c5bcfc3b6d94e32df0c44c35936b067b2921) - feat!: require Node.js 24 or newer (`engines.node` is now `>=24`) in the packages that depend on `@sapphire/*`. Node.js 20 and 22 are no longer supported by these packages. `@wolfstar/create-http-framework` now writes `"node": ">=24"` into the `package.json` of the projects it scaffolds (`>=24.17.0` with the gateway, as before). Thanks [@RedStar071](https://github.com/RedStar071)!

### Patch Changes

- [#403](https://github.com/wolfstar-project/stars-components/pull/403) [`3e33ed8`](https://github.com/wolfstar-project/stars-components/commit/3e33ed883188a62d6b4aee964f7172a8eebd854a) - fix(deps): update dependency @sapphire/pieces to v5 Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`3e33ed8`](https://github.com/wolfstar-project/stars-components/commit/3e33ed883188a62d6b4aee964f7172a8eebd854a), [`4378c5b`](https://github.com/wolfstar-project/stars-components/commit/4378c5bcfc3b6d94e32df0c44c35936b067b2921)]:
    - @wolfstar/env-utilities@3.0.0
    - @wolfstar/http-framework@7.0.0

## 2.2.3

### Patch Changes

- [#385](https://github.com/wolfstar-project/stars-components/pull/385) [`5cf6a5b`](https://github.com/wolfstar-project/stars-components/commit/5cf6a5b870755cfaae4bc66adc43ea1d00d3da5f) - Add the Japanese translation of the `info` command and sync the other locales from Tolgee. Thanks [@wolfstarbot](https://github.com/wolfstarbot)!

## 2.2.2

### Patch Changes

- [#317](https://github.com/wolfstar-project/stars-components/pull/317) [`595a252`](https://github.com/wolfstar-project/stars-components/commit/595a2520c6bfbeb28c71247869194c7476aa49a2) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`595a252`](https://github.com/wolfstar-project/stars-components/commit/595a2520c6bfbeb28c71247869194c7476aa49a2), [`8ca3c7b`](https://github.com/wolfstar-project/stars-components/commit/8ca3c7b110711cd93062f27e024a20029e38008e), [`5a78eba`](https://github.com/wolfstar-project/stars-components/commit/5a78eba7f4a47e2cbf9e05d035cf949c986d4f05)]:
    - @wolfstar/env-utilities@2.3.2
    - @wolfstar/http-framework@6.6.1

## 2.2.1

### Patch Changes

- [#367](https://github.com/wolfstar-project/stars-components/pull/367) [`39313c4`](https://github.com/wolfstar-project/stars-components/commit/39313c48843141c99167291ea4f57be0d655064d) - fix(deps): update dependency @wolfstar/plugin-i18next to v3 Thanks [@renovate](https://github.com/apps/renovate)!

## 2.2.0

### Minor Changes

- [#375](https://github.com/wolfstar-project/stars-components/pull/375) [`097d648`](https://github.com/wolfstar-project/stars-components/commit/097d6480525cd5b8794598a8168af3b359bc481e) - The module sets `meta.configKey` to `httpPieces`, so the `httpPieces` key of `stars.config` belongs to it (no options yet) and is typed in `defineConfig` through a `StarsConfig` augmentation. `@wolfstar/schema` is a new optional peer, needed only for that type. Refs wolfstar-project/plugins#258. Thanks [@RedStar071](https://github.com/RedStar071)!

### Patch Changes

- [#380](https://github.com/wolfstar-project/stars-components/pull/380) [`15ea3ca`](https://github.com/wolfstar-project/stars-components/commit/15ea3cac4144cb5c5e48d1924c941cae95257977) - Point the `/info` support server button to the WolfStar Discord server instead of the old Skyra invite. Thanks [@RedStar071](https://github.com/RedStar071)!
- Updated dependencies [[`8ff3f45`](https://github.com/wolfstar-project/stars-components/commit/8ff3f450c853efd294ae7815ec4137cc6fe699db), [`f9af4de`](https://github.com/wolfstar-project/stars-components/commit/f9af4deb25a8ddd56339f91baef621d1ab1e192b), [`35240ae`](https://github.com/wolfstar-project/stars-components/commit/35240ae9c31f93dabe3898eee4a8740910109b3c), [`c553cfb`](https://github.com/wolfstar-project/stars-components/commit/c553cfba9cca7e29bdd72541958170ed9f82b9ec), [`a64551c`](https://github.com/wolfstar-project/stars-components/commit/a64551ce145c638e2bd3f7348c12d6cd115ce25d)]:
    - @wolfstar/http-framework@6.6.0

## 2.1.1

### Patch Changes

- [#362](https://github.com/wolfstar-project/stars-components/pull/362) [`6d8345d`](https://github.com/wolfstar-project/stars-components/commit/6d8345d619d1668234f074c1bd35ed0f3008f205) - Keep `/info` and the shared listeners in the bots that bundle the package: `sideEffects` now lists the `dist/_load-*.js` chunk that registers them, so a bundler no longer drops it from `dist/pieces.js` and `dist/register.js`. Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.1.0

### Minor Changes

- [#341](https://github.com/wolfstar-project/stars-components/pull/341) [`f1969c0`](https://github.com/wolfstar-project/stars-components/commit/f1969c00b773ebc711b0bbaa5321f2cef6dd373f) - Add a `@wolfstar/shared-http-pieces/module` entry, so the package can be listed in `modules` in `stars.config` instead of importing `/register`. It adds the bundled locales with `ctx.addLocales` and registers a `@wolfstar/shared-http-pieces/pieces` plugin that loads the shared commands and listeners. `@wolfstar/kit` is an optional peer dependency. Thanks [@RedStar071](https://github.com/RedStar071)!

### Patch Changes

- [#332](https://github.com/wolfstar-project/stars-components/pull/332) [`847fba8`](https://github.com/wolfstar-project/stars-components/commit/847fba8205c9622f04552c2e0dcbb5686e9cfd6f) - Raise the `@wolfstar/http-framework` range to `^6.4.0`. The packages already declare it as `workspace:^`, but `onlyUpdatePeerDependentsWhenOutOfRange` kept them from being republished after the framework's minor releases, so the ranges on npm were still `^6.0.0` (and `^6.3.0` for `@wolfstar/decorators`). Thanks [@RedStar071](https://github.com/RedStar071)!
- Updated dependencies [[`cda12c2`](https://github.com/wolfstar-project/stars-components/commit/cda12c27a2ccf313d78a84d55f9114228d0b1689)]:
    - @wolfstar/http-framework@6.5.0

## 2.0.12

### Patch Changes

- [#229](https://github.com/wolfstar-project/stars-components/pull/229) [`9d40129`](https://github.com/wolfstar-project/stars-components/commit/9d40129da57632753ba336f076c61dbe4a84131d) - fix(deps): update dependency @sentry/node to v11 Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`ec3fa97`](https://github.com/wolfstar-project/stars-components/commit/ec3fa97e8e64403fcc89f7cb0efff4183241697c)]:
    - @wolfstar/http-framework@6.3.2

## 2.0.11

### Patch Changes

- [#298](https://github.com/wolfstar-project/stars-components/pull/298) [`4391191`](https://github.com/wolfstar-project/stars-components/commit/4391191deaf0d35ef729f6df3b6a1f954d3d2700) - Stop reporting a `UserError` to Sentry from the `error` listener. With `@wolfstar/http-framework` 6.3.0 a `UserError` is also emitted as a `*Denied` event, and the `commandError`, `autocompleteError`, and `interactionHandlerError` listeners no longer receive it. Thanks [@RedStar071](https://github.com/RedStar071)!
- Updated dependencies [[`d09da7d`](https://github.com/wolfstar-project/stars-components/commit/d09da7d89aecbd263ac9d678adbf9adeac5dbf16), [`4391191`](https://github.com/wolfstar-project/stars-components/commit/4391191deaf0d35ef729f6df3b6a1f954d3d2700)]:
    - @wolfstar/http-framework@6.3.0

## 2.0.10

### Patch Changes

- [#253](https://github.com/wolfstar-project/stars-components/pull/253) [`05a8443`](https://github.com/wolfstar-project/stars-components/commit/05a8443cf6ba64950c9e2fed5ebdd13c03b6cc06) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`05a8443`](https://github.com/wolfstar-project/stars-components/commit/05a8443cf6ba64950c9e2fed5ebdd13c03b6cc06), [`814c8f9`](https://github.com/wolfstar-project/stars-components/commit/814c8f9aed2b5b96150806f09886bac7b76de736)]:
    - @wolfstar/env-utilities@2.3.1
    - @wolfstar/http-framework@6.2.0

## 2.0.9

### Patch Changes

- Updated dependencies [[`3aa572c`](https://github.com/wolfstar-project/stars-components/commit/3aa572c78006b3dffdba8ff804c781498fef6153)]:
    - @wolfstar/http-framework@6.0.0

## 2.0.8

### Patch Changes

- [#227](https://github.com/wolfstar-project/stars-components/pull/227) [`ae15eef`](https://github.com/wolfstar-project/stars-components/commit/ae15eef45d0f85c630b8563b5436b9cd6379e64d) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`ae15eef`](https://github.com/wolfstar-project/stars-components/commit/ae15eef45d0f85c630b8563b5436b9cd6379e64d), [`3533b4d`](https://github.com/wolfstar-project/stars-components/commit/3533b4d15b15bb96954ca8ec1928b44c9f670ae9)]:
    - @wolfstar/env-utilities@2.2.1
    - @wolfstar/http-framework@5.1.3

## 2.0.7

### Patch Changes

- [#222](https://github.com/wolfstar-project/stars-components/pull/222) [`4c4138e`](https://github.com/wolfstar-project/stars-components/commit/4c4138e9e46012344b3b65b0e4ca94d70021bf5d) - fix: keep the bundled locales when `@wolfstar/plugin-i18next/register` is imported before `@wolfstar/shared-http-pieces/register` ([#218](https://github.com/wolfstar-project/stars-components/issues/218)) Thanks [@RedStar071](https://github.com/RedStar071)!
- Updated dependencies [[`4c4138e`](https://github.com/wolfstar-project/stars-components/commit/4c4138e9e46012344b3b65b0e4ca94d70021bf5d)]:
    - @wolfstar/http-framework@5.1.1

## 2.0.6

### Patch Changes

- [#210](https://github.com/wolfstar-project/stars-components/pull/210) [`7f15974`](https://github.com/wolfstar-project/stars-components/commit/7f159741397a26412ba4cd7f0b5b1d5324326335) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 2.0.5

### Patch Changes

- Updated dependencies [[`9b71e86`](https://github.com/wolfstar-project/stars-components/commit/9b71e86b2a53b6467991764efb2e2c211c4a4131), [`18eda16`](https://github.com/wolfstar-project/stars-components/commit/18eda168cd486c24913feddd83f132b4f84739bb)]:
    - @wolfstar/http-framework@5.0.0

## 2.0.4

### Patch Changes

- [#178](https://github.com/wolfstar-project/stars-components/pull/178) [`6d63859`](https://github.com/wolfstar-project/stars-components/commit/6d63859d5eede5367868daa8e9ab89a739407de1) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`6d63859`](https://github.com/wolfstar-project/stars-components/commit/6d63859d5eede5367868daa8e9ab89a739407de1)]:
    - @wolfstar/env-utilities@2.1.1
    - @wolfstar/http-framework@4.0.1

## 2.0.3

### Patch Changes

- Updated dependencies [[`93544d5`](https://github.com/wolfstar-project/stars-components/commit/93544d53776cb46aa3126996435388a80834335b), [`93544d5`](https://github.com/wolfstar-project/stars-components/commit/93544d53776cb46aa3126996435388a80834335b), [`93544d5`](https://github.com/wolfstar-project/stars-components/commit/93544d53776cb46aa3126996435388a80834335b)]:
    - @wolfstar/http-framework@4.0.0
    - @wolfstar/env-utilities@2.1.0

## 2.0.2

### Patch Changes

- [#176](https://github.com/wolfstar-project/stars-components/pull/176) [`b40763a`](https://github.com/wolfstar-project/stars-components/commit/b40763afe6f7a2fc753530f3f4027e912bce919e) - Preserve consumer locale paths and load the bundled `commands/shared` namespace when using the register entrypoint. Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.0.1

### Patch Changes

- [#146](https://github.com/wolfstar-project/stars-components/pull/146) [`7d7f296`](https://github.com/wolfstar-project/stars-components/commit/7d7f29623ff205256207f30b8df1279956208a12) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

- [#169](https://github.com/wolfstar-project/stars-components/pull/169) [`f9bc134`](https://github.com/wolfstar-project/stars-components/commit/f9bc134f5161b4757fc254febf85df6bacb6a9f9) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

- [#171](https://github.com/wolfstar-project/stars-components/pull/171) [`ca2744c`](https://github.com/wolfstar-project/stars-components/commit/ca2744ce4a3f2d77e712d672414b542719dd3af0) - fix(deps): update dependency @wolfstar/plugin-i18next to v2 Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`4f27ebe`](https://github.com/wolfstar-project/stars-components/commit/4f27ebe7861216c88699b4987b11e1d4327c4e80), [`b516cad`](https://github.com/wolfstar-project/stars-components/commit/b516cadec4faef9e77b9a4af6d41016a6a4225a6)]:
    - @wolfstar/http-framework@3.6.0

## 2.0.0

### Major Changes

- [#30](https://github.com/wolfstar-project/stars-components/pull/30) [`170156a`](https://github.com/wolfstar-project/stars-components/commit/170156aed32c73c4b2d355e727f1136df7cfac55) - feat: adopt i18next v25 native TypeScript types

    `@wolfstar/http-framework-i18n` now targets i18next v25 with namespace-aware `getT` / `getSupportedLanguageT` helpers and drops the deprecated `T`, `FT`, `resolveKey`, and `resolveUserKey` APIs. `@wolfstar/shared-http-pieces` removes the hand-maintained `LanguageKeys` export in favour of the generated `CustomTypeOptions` augmentation and direct `TFunction<'commands/shared'>` usage. Adds `@wolfstar/i18next-type-generator`, the CLI used to generate that augmentation from locale JSON files. Thanks [@RedStar071](https://github.com/RedStar071)!

### Patch Changes

- [#151](https://github.com/wolfstar-project/stars-components/pull/151) [`e32aea1`](https://github.com/wolfstar-project/stars-components/commit/e32aea17e3b2bd29fdfeacd4efe169ed901ff5c8) - build: replace tsc with golar as typechecker, bump typescript to 7.0.2

    `typecheck` scripts now run `golar tsc` instead of `tsc` directly. This is a dev-tooling-only change with no effect on published output. Thanks [@RedStar071](https://github.com/RedStar071)!

- [#144](https://github.com/wolfstar-project/stars-components/pull/144) [`d3209cd`](https://github.com/wolfstar-project/stars-components/commit/d3209cd08a5148d0d0d5dc0b79d80a07ffd529d6) - chore: migrate i18n from `@wolfstar/http-framework-i18n` to `@wolfstar/plugin-i18next`, adopting its native
  i18next TypeScript types (dropping the branded `T`/`FT` key helpers) from
  [wolfstar-project/plugins#57](https://github.com/wolfstar-project/plugins/pull/57).

    Importing `@wolfstar/shared-http-pieces/register` still registers this package's bundled
    locales automatically, matching the previous behavior: it now does so by registering a
    `preGenericsInitialization` hook that splices `localesPath` into your `Client`'s
    `i18n.backend.paths` before `@wolfstar/plugin-i18next` builds its handler. No consumer
    changes are required, as long as the register entrypoint is imported before `new Client(...)`. Thanks [@RedStar071](https://github.com/RedStar071)!

- Updated dependencies [[`e32aea1`](https://github.com/wolfstar-project/stars-components/commit/e32aea17e3b2bd29fdfeacd4efe169ed901ff5c8)]:
    - @wolfstar/env-utilities@2.0.8
    - @wolfstar/http-framework@3.2.1

## 1.2.9

### Patch Changes

- [#112](https://github.com/wolfstar-project/stars-components/pull/112) [`1ed856a`](https://github.com/wolfstar-project/stars-components/commit/1ed856a81eb18bdc2bc47e91ffd438e939cd7591) - fix(deps): update dependency @sentry/node to v10 Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`abf7f77`](https://github.com/wolfstar-project/stars-components/commit/abf7f77462ae91c9840a08e273899e4027f2253a)]:
    - @wolfstar/env-utilities@2.0.7
    - @wolfstar/http-framework@3.1.4

## 1.2.8

### Patch Changes

- [#107](https://github.com/wolfstar-project/stars-components/pull/107) [`dd057a9`](https://github.com/wolfstar-project/stars-components/commit/dd057a9096cbbaa0d80a69de6b4f10a838cdfadf) - Restore npm provenance attestation on publish for all packages Thanks [@RedStar071](https://github.com/RedStar071)!
- Updated dependencies [[`dd057a9`](https://github.com/wolfstar-project/stars-components/commit/dd057a9096cbbaa0d80a69de6b4f10a838cdfadf)]:
    - @wolfstar/env-utilities@2.0.5
    - @wolfstar/http-framework@3.1.2
    - @wolfstar/http-framework-i18n@1.2.5

## 1.2.7

### Patch Changes

- [#96](https://github.com/wolfstar-project/stars-components/pull/96) [`fda4e1d`](https://github.com/wolfstar-project/stars-components/commit/fda4e1d22edff4c516a599cec45294b1dfbde40b) - chore: migrate localization tooling from Crowdin to Tolgee Thanks [@RedStar071](https://github.com/RedStar071)!
- Updated dependencies [[`adce4cb`](https://github.com/wolfstar-project/stars-components/commit/adce4cb983e7f60d23bbd6d13f66adba4e2a08f5)]:
    - @wolfstar/env-utilities@2.0.4
    - @wolfstar/http-framework-i18n@1.2.4
    - @wolfstar/http-framework@3.1.1

## 1.2.6

### Patch Changes

- Updated dependencies [[`2d15b7d`](https://github.com/wolfstar-project/stars-components/commit/2d15b7d480b402a7334c01bb0116f0b73960ed8c)]:
    - @wolfstar/http-framework@3.0.0

## 1.2.5

### Patch Changes

- [#59](https://github.com/wolfstar-project/stars-components/pull/59) [`b9be51e`](https://github.com/wolfstar-project/stars-components/commit/b9be51ef038beaa1169cf43e4507b1ad2f3ad9db) - Add provenance attestation to publishConfig for all packages
- Updated dependencies [[`b9be51e`](https://github.com/wolfstar-project/stars-components/commit/b9be51ef038beaa1169cf43e4507b1ad2f3ad9db)]:
    - @wolfstar/env-utilities@2.0.3
    - @wolfstar/http-framework@2.3.1
    - @wolfstar/http-framework-i18n@1.2.3
