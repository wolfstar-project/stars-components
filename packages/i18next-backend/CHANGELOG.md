# Changelog

## 2.1.3

### Patch Changes

- [#491](https://github.com/wolfstar-project/stars-components/pull/491) [`b83f3f1`](https://github.com/wolfstar-project/stars-components/commit/b83f3f1d5b7850703f4ffcff3fa285d1160b651b) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 2.1.2

### Patch Changes

- [#454](https://github.com/wolfstar-project/stars-components/pull/454) [`2c8071c`](https://github.com/wolfstar-project/stars-components/commit/2c8071cde47fd443c946307cef2d74e7dc38c8e6) - fix(deps): update all non-major dependencies Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.1.1

### Patch Changes

- [#426](https://github.com/wolfstar-project/stars-components/pull/426) [`8e7a738`](https://github.com/wolfstar-project/stars-components/commit/8e7a73803aac6d85296c0a169b3f56cb062a62e1) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 2.1.0

### Minor Changes

- [#412](https://github.com/wolfstar-project/stars-components/pull/412) [`17e09c9`](https://github.com/wolfstar-project/stars-components/commit/17e09c9bfb858c46b564d169bdc380d9665cdf18) - Update `i18next` to v27. `Backend` declares `callbackApi = true`, the calling convention i18next 27 reads from a backend instead of guessing it from the number of `read()` parameters, which also works with i18next 25 and 26, and `@wolfstar/shared-http-pieces` depends on `i18next` ^27.2.10. Nothing else in these packages used an option or a type that i18next 27 removed. An application that uses its own `i18next` option gets the i18next 27 defaults (an empty translation falls back, a language code without a region such as `EN` is lower-cased, `t()` types require the options of a string with `{{variables}}`); the [migration guide](https://www.i18next.com/misc/migration-guide#v26.x.x-to-v27.0.0) lists the option that restores each. Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.0.14

### Patch Changes

- [#410](https://github.com/wolfstar-project/stars-components/pull/410) [`00ebc7c`](https://github.com/wolfstar-project/stars-components/commit/00ebc7c9c5b3a0092024743e20f8ccce8a22e400) - fix(deps): update all non-major dependencies Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.0.13

### Patch Changes

- [#253](https://github.com/wolfstar-project/stars-components/pull/253) [`05a8443`](https://github.com/wolfstar-project/stars-components/commit/05a8443cf6ba64950c9e2fed5ebdd13c03b6cc06) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 2.0.12

### Patch Changes

- [#178](https://github.com/wolfstar-project/stars-components/pull/178) [`6d63859`](https://github.com/wolfstar-project/stars-components/commit/6d63859d5eede5367868daa8e9ab89a739407de1) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 2.0.11

### Patch Changes

- [#151](https://github.com/wolfstar-project/stars-components/pull/151) [`e32aea1`](https://github.com/wolfstar-project/stars-components/commit/e32aea17e3b2bd29fdfeacd4efe169ed901ff5c8) - build: replace tsc with golar as typechecker, bump typescript to 7.0.2

    `typecheck` scripts now run `golar tsc` instead of `tsc` directly. This is a dev-tooling-only change with no effect on published output. Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.0.10

### Patch Changes

- [#107](https://github.com/wolfstar-project/stars-components/pull/107) [`dd057a9`](https://github.com/wolfstar-project/stars-components/commit/dd057a9096cbbaa0d80a69de6b4f10a838cdfadf) - Restore npm provenance attestation on publish for all packages Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.0.9

### Patch Changes

- [#93](https://github.com/wolfstar-project/stars-components/pull/93) [`adce4cb`](https://github.com/wolfstar-project/stars-components/commit/adce4cb983e7f60d23bbd6d13f66adba4e2a08f5) - chore: upgrade tsdown to 0.22.14 and migrate `deps.skipNodeModulesBundle` to `deps.neverBundle` Thanks [@RedStar071](https://github.com/RedStar071)!

## 2.0.8

### Patch Changes

- [#59](https://github.com/wolfstar-project/stars-components/pull/59) [`b9be51e`](https://github.com/wolfstar-project/stars-components/commit/b9be51ef038beaa1169cf43e4507b1ad2f3ad9db) - Add provenance attestation to publishConfig for all packages
