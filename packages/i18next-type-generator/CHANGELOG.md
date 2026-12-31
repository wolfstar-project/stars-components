# @wolfstar/i18next-type-generator

## 3.1.11

### Patch Changes

- [#491](https://github.com/wolfstar-project/stars-components/pull/491) [`b83f3f1`](https://github.com/wolfstar-project/stars-components/commit/b83f3f1d5b7850703f4ffcff3fa285d1160b651b) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 3.1.10

### Patch Changes

- [#454](https://github.com/wolfstar-project/stars-components/pull/454) [`2c8071c`](https://github.com/wolfstar-project/stars-components/commit/2c8071cde47fd443c946307cef2d74e7dc38c8e6) - fix(deps): update all non-major dependencies Thanks [@RedStar071](https://github.com/RedStar071)!

## 3.1.9

### Patch Changes

- [#426](https://github.com/wolfstar-project/stars-components/pull/426) [`8e7a738`](https://github.com/wolfstar-project/stars-components/commit/8e7a73803aac6d85296c0a169b3f56cb062a62e1) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 3.1.8

### Patch Changes

- [#410](https://github.com/wolfstar-project/stars-components/pull/410) [`00ebc7c`](https://github.com/wolfstar-project/stars-components/commit/00ebc7c9c5b3a0092024743e20f8ccce8a22e400) - fix(deps): update all non-major dependencies Thanks [@RedStar071](https://github.com/RedStar071)!

## 3.1.7

### Patch Changes

- [#317](https://github.com/wolfstar-project/stars-components/pull/317) [`595a252`](https://github.com/wolfstar-project/stars-components/commit/595a2520c6bfbeb28c71247869194c7476aa49a2) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 3.1.6

### Patch Changes

- [#253](https://github.com/wolfstar-project/stars-components/pull/253) [`05a8443`](https://github.com/wolfstar-project/stars-components/commit/05a8443cf6ba64950c9e2fed5ebdd13c03b6cc06) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 3.1.5

### Patch Changes

- [#227](https://github.com/wolfstar-project/stars-components/pull/227) [`ae15eef`](https://github.com/wolfstar-project/stars-components/commit/ae15eef45d0f85c630b8563b5436b9cd6379e64d) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 3.1.4

### Patch Changes

- [#210](https://github.com/wolfstar-project/stars-components/pull/210) [`7f15974`](https://github.com/wolfstar-project/stars-components/commit/7f159741397a26412ba4cd7f0b5b1d5324326335) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 3.1.3

### Patch Changes

- [#178](https://github.com/wolfstar-project/stars-components/pull/178) [`6d63859`](https://github.com/wolfstar-project/stars-components/commit/6d63859d5eede5367868daa8e9ab89a739407de1) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 3.1.2

### Patch Changes

- [#169](https://github.com/wolfstar-project/stars-components/pull/169) [`f9bc134`](https://github.com/wolfstar-project/stars-components/commit/f9bc134f5161b4757fc254febf85df6bacb6a9f9) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 3.1.1

### Patch Changes

- [#163](https://github.com/wolfstar-project/stars-components/pull/163) [`a697108`](https://github.com/wolfstar-project/stars-components/commit/a697108cb52dd123366d4288d91957458ab90401) - Enable npm provenance for published releases (`publishConfig.provenance`), matching every other package in this workspace. Thanks [@RedStar071](https://github.com/RedStar071)!

## 3.1.0

### Minor Changes

- [#30](https://github.com/wolfstar-project/stars-components/pull/30) [`170156a`](https://github.com/wolfstar-project/stars-components/commit/170156aed32c73c4b2d355e727f1136df7cfac55) - feat: adopt i18next v25 native TypeScript types

    `@wolfstar/http-framework-i18n` now targets i18next v25 with namespace-aware `getT` / `getSupportedLanguageT` helpers and drops the deprecated `T`, `FT`, `resolveKey`, and `resolveUserKey` APIs. `@wolfstar/shared-http-pieces` removes the hand-maintained `LanguageKeys` export in favour of the generated `CustomTypeOptions` augmentation and direct `TFunction<'commands/shared'>` usage. Adds `@wolfstar/i18next-type-generator`, the CLI used to generate that augmentation from locale JSON files. Thanks [@RedStar071](https://github.com/RedStar071)!

### Patch Changes

- [#151](https://github.com/wolfstar-project/stars-components/pull/151) [`e32aea1`](https://github.com/wolfstar-project/stars-components/commit/e32aea17e3b2bd29fdfeacd4efe169ed901ff5c8) - build: replace tsc with golar as typechecker, bump typescript to 7.0.2

    `typecheck` scripts now run `golar tsc` instead of `tsc` directly. This is a dev-tooling-only change with no effect on published output. Thanks [@RedStar071](https://github.com/RedStar071)!
