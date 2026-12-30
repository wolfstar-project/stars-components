# @wolfstar/rust-regex

## 0.1.5

### Patch Changes

- [#491](https://github.com/wolfstar-project/stars-components/pull/491) [`b83f3f1`](https://github.com/wolfstar-project/stars-components/commit/b83f3f1d5b7850703f4ffcff3fa285d1160b651b) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 0.1.4

### Patch Changes

- [#454](https://github.com/wolfstar-project/stars-components/pull/454) [`2c8071c`](https://github.com/wolfstar-project/stars-components/commit/2c8071cde47fd443c946307cef2d74e7dc38c8e6) - fix(deps): update all non-major dependencies Thanks [@RedStar071](https://github.com/RedStar071)!

## 0.1.3

### Patch Changes

- [#426](https://github.com/wolfstar-project/stars-components/pull/426) [`8e7a738`](https://github.com/wolfstar-project/stars-components/commit/8e7a73803aac6d85296c0a169b3f56cb062a62e1) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 0.1.2

### Patch Changes

- [#410](https://github.com/wolfstar-project/stars-components/pull/410) [`00ebc7c`](https://github.com/wolfstar-project/stars-components/commit/00ebc7c9c5b3a0092024743e20f8ccce8a22e400) - fix(deps): update all non-major dependencies Thanks [@RedStar071](https://github.com/RedStar071)!

## 0.1.1

### Patch Changes

- [#395](https://github.com/wolfstar-project/stars-components/pull/395) [`e681815`](https://github.com/wolfstar-project/stars-components/commit/e68181581d96975d6e657c454a294b59bdf225fd) - Ignore `#` comments inside character classes and counted repetitions under `(?x)`, as the Rust `regex` crate does. Reject a chain of repetitions or class operations deeper than the nest limit with a `RustRegexError` instead of a native `RangeError`. Thanks [@RedStar071](https://github.com/RedStar071)!

## 0.1.0

### Minor Changes

- [#394](https://github.com/wolfstar-project/stars-components/pull/394) [`a78e6cd`](https://github.com/wolfstar-project/stars-components/commit/a78e6cd18e2d77729ed892b0970823612ef02908) - Add `@wolfstar/rust-regex`, which transpiles regular expressions written for the Rust `regex` crate, the flavour Discord uses for AutoMod, into the source and flags of an equivalent JavaScript `RegExp`. Patterns Rust would reject, and the ones JavaScript cannot express, fail with a typed `RustRegexError`. Thanks [@RedStar071](https://github.com/RedStar071)!
