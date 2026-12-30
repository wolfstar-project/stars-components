# @wolfstar/oxlint-config

## 0.2.8

### Patch Changes

- [#491](https://github.com/wolfstar-project/stars-components/pull/491) [`b83f3f1`](https://github.com/wolfstar-project/stars-components/commit/b83f3f1d5b7850703f4ffcff3fa285d1160b651b) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`b83f3f1`](https://github.com/wolfstar-project/stars-components/commit/b83f3f1d5b7850703f4ffcff3fa285d1160b651b)]:
    - @wolfstar/eslint-plugin-http-framework@0.1.8

## 0.2.7

### Patch Changes

- [#454](https://github.com/wolfstar-project/stars-components/pull/454) [`2c8071c`](https://github.com/wolfstar-project/stars-components/commit/2c8071cde47fd443c946307cef2d74e7dc38c8e6) - fix(deps): update all non-major dependencies Thanks [@RedStar071](https://github.com/RedStar071)!
- Updated dependencies [[`2c8071c`](https://github.com/wolfstar-project/stars-components/commit/2c8071cde47fd443c946307cef2d74e7dc38c8e6)]:
    - @wolfstar/eslint-plugin-http-framework@0.1.7

## 0.2.6

### Patch Changes

- [#426](https://github.com/wolfstar-project/stars-components/pull/426) [`8e7a738`](https://github.com/wolfstar-project/stars-components/commit/8e7a73803aac6d85296c0a169b3f56cb062a62e1) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`8e7a738`](https://github.com/wolfstar-project/stars-components/commit/8e7a73803aac6d85296c0a169b3f56cb062a62e1)]:
    - @wolfstar/eslint-plugin-http-framework@0.1.6

## 0.2.5

### Patch Changes

- [#410](https://github.com/wolfstar-project/stars-components/pull/410) [`00ebc7c`](https://github.com/wolfstar-project/stars-components/commit/00ebc7c9c5b3a0092024743e20f8ccce8a22e400) - fix(deps): update all non-major dependencies Thanks [@RedStar071](https://github.com/RedStar071)!
- Updated dependencies [[`00ebc7c`](https://github.com/wolfstar-project/stars-components/commit/00ebc7c9c5b3a0092024743e20f8ccce8a22e400)]:
    - @wolfstar/eslint-plugin-http-framework@0.1.5

## 0.2.4

### Patch Changes

- [#317](https://github.com/wolfstar-project/stars-components/pull/317) [`595a252`](https://github.com/wolfstar-project/stars-components/commit/595a2520c6bfbeb28c71247869194c7476aa49a2) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`595a252`](https://github.com/wolfstar-project/stars-components/commit/595a2520c6bfbeb28c71247869194c7476aa49a2)]:
    - @wolfstar/eslint-plugin-http-framework@0.1.4

## 0.2.3

### Patch Changes

- [#253](https://github.com/wolfstar-project/stars-components/pull/253) [`05a8443`](https://github.com/wolfstar-project/stars-components/commit/05a8443cf6ba64950c9e2fed5ebdd13c03b6cc06) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`05a8443`](https://github.com/wolfstar-project/stars-components/commit/05a8443cf6ba64950c9e2fed5ebdd13c03b6cc06)]:
    - @wolfstar/eslint-plugin-http-framework@0.1.3

## 0.2.2

### Patch Changes

- [#227](https://github.com/wolfstar-project/stars-components/pull/227) [`ae15eef`](https://github.com/wolfstar-project/stars-components/commit/ae15eef45d0f85c630b8563b5436b9cd6379e64d) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`ae15eef`](https://github.com/wolfstar-project/stars-components/commit/ae15eef45d0f85c630b8563b5436b9cd6379e64d)]:
    - @wolfstar/eslint-plugin-http-framework@0.1.2

## 0.2.1

### Patch Changes

- [#210](https://github.com/wolfstar-project/stars-components/pull/210) [`7f15974`](https://github.com/wolfstar-project/stars-components/commit/7f159741397a26412ba4cd7f0b5b1d5324326335) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 0.2.0

### Minor Changes

- [#202](https://github.com/wolfstar-project/stars-components/pull/202) [`78b70d9`](https://github.com/wolfstar-project/stars-components/commit/78b70d968ece4f86714a00349d673b5105ae6c75) - Ship the shared configs as built TypeScript modules created with `defineConfig` from `oxfmt`/`oxlint` instead of raw JSON files. `@wolfstar/oxfmt-config` now default-exports a config object to spread into `oxfmt.config.ts`, and `@wolfstar/oxlint-config` default-exports one to pass to `extends` in `oxlint.config.ts`. The `index.json` and `.oxlintrc.json` entry points are removed. Thanks [@RedStar071](https://github.com/RedStar071)!

## 0.1.1

### Patch Changes

- Updated dependencies [[`6d63859`](https://github.com/wolfstar-project/stars-components/commit/6d63859d5eede5367868daa8e9ab89a739407de1)]:
    - @wolfstar/eslint-plugin-http-framework@0.1.1

## 0.1.0

### Minor Changes

- [#160](https://github.com/wolfstar-project/stars-components/pull/160) [`9ae9647`](https://github.com/wolfstar-project/stars-components/commit/9ae9647806113aeb13a1b9974d34ddc3068e27e2) - feat: add shareable oxlint/oxfmt/eslint/prettier configs and a custom wolfstar lint rules plugin

    `@wolfstar/oxlint-config` and `@wolfstar/oxfmt-config` publish this repo's oxlint/oxfmt rules as reusable
    base configs for other `@wolfstar/*` projects. `@wolfstar/eslint-config` and `@wolfstar/prettier-config` are
    the same rules translated to ESLint/Prettier, for consumers who use those tools instead. Both lint configs
    bundle `@wolfstar/eslint-plugin-http-framework`, a new custom rules plugin (ESLint-compatible, usable from
    both ESLint and oxlint's JS plugin API) that catches `@wolfstar/http-framework` decorator misuse and
    `@wolfstar/plugin-*` i18n pitfalls that TypeScript can't catch on its own.

    None of this repo's own root lint/format configuration changes — it keeps linting/formatting with its
    existing `.oxlintrc.json`/`.oxfmtrc.json` directly, unrelated to these shareable packages. Thanks [@RedStar071](https://github.com/RedStar071)!

### Patch Changes

- Updated dependencies [[`9ae9647`](https://github.com/wolfstar-project/stars-components/commit/9ae9647806113aeb13a1b9974d34ddc3068e27e2)]:
    - @wolfstar/eslint-plugin-http-framework@0.1.0
