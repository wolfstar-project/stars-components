# @wolfstar/http-framework-utilities

## 0.1.8

### Patch Changes

- [#491](https://github.com/wolfstar-project/stars-components/pull/491) [`b83f3f1`](https://github.com/wolfstar-project/stars-components/commit/b83f3f1d5b7850703f4ffcff3fa285d1160b651b) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`b83f3f1`](https://github.com/wolfstar-project/stars-components/commit/b83f3f1d5b7850703f4ffcff3fa285d1160b651b)]:
    - @wolfstar/discord-utilities@0.1.6

## 0.1.7

### Patch Changes

- [#454](https://github.com/wolfstar-project/stars-components/pull/454) [`2c8071c`](https://github.com/wolfstar-project/stars-components/commit/2c8071cde47fd443c946307cef2d74e7dc38c8e6) - fix(deps): update all non-major dependencies Thanks [@RedStar071](https://github.com/RedStar071)!
- Updated dependencies [[`2c8071c`](https://github.com/wolfstar-project/stars-components/commit/2c8071cde47fd443c946307cef2d74e7dc38c8e6)]:
    - @wolfstar/discord-utilities@0.1.4

## 0.1.6

### Patch Changes

- [#426](https://github.com/wolfstar-project/stars-components/pull/426) [`8e7a738`](https://github.com/wolfstar-project/stars-components/commit/8e7a73803aac6d85296c0a169b3f56cb062a62e1) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`8e7a738`](https://github.com/wolfstar-project/stars-components/commit/8e7a73803aac6d85296c0a169b3f56cb062a62e1)]:
    - @wolfstar/discord-utilities@0.1.3

## 0.1.5

### Patch Changes

- [#410](https://github.com/wolfstar-project/stars-components/pull/410) [`00ebc7c`](https://github.com/wolfstar-project/stars-components/commit/00ebc7c9c5b3a0092024743e20f8ccce8a22e400) - fix(deps): update all non-major dependencies Thanks [@RedStar071](https://github.com/RedStar071)!
- Updated dependencies [[`00ebc7c`](https://github.com/wolfstar-project/stars-components/commit/00ebc7c9c5b3a0092024743e20f8ccce8a22e400)]:
    - @wolfstar/discord-utilities@0.1.2

## 0.1.4

### Patch Changes

- Updated dependencies [[`3e33ed8`](https://github.com/wolfstar-project/stars-components/commit/3e33ed883188a62d6b4aee964f7172a8eebd854a), [`4378c5b`](https://github.com/wolfstar-project/stars-components/commit/4378c5bcfc3b6d94e32df0c44c35936b067b2921)]:
    - @wolfstar/http-framework@7.0.0

## 0.1.3

### Patch Changes

- [#317](https://github.com/wolfstar-project/stars-components/pull/317) [`595a252`](https://github.com/wolfstar-project/stars-components/commit/595a2520c6bfbeb28c71247869194c7476aa49a2) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 0.1.2

### Patch Changes

- [#332](https://github.com/wolfstar-project/stars-components/pull/332) [`847fba8`](https://github.com/wolfstar-project/stars-components/commit/847fba8205c9622f04552c2e0dcbb5686e9cfd6f) - Raise the `@wolfstar/http-framework` range to `^6.4.0`. The packages already declare it as `workspace:^`, but `onlyUpdatePeerDependentsWhenOutOfRange` kept them from being republished after the framework's minor releases, so the ranges on npm were still `^6.0.0` (and `^6.3.0` for `@wolfstar/decorators`). Thanks [@RedStar071](https://github.com/RedStar071)!

## 0.1.1

### Patch Changes

- [#253](https://github.com/wolfstar-project/stars-components/pull/253) [`05a8443`](https://github.com/wolfstar-project/stars-components/commit/05a8443cf6ba64950c9e2fed5ebdd13c03b6cc06) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

- [#281](https://github.com/wolfstar-project/stars-components/pull/281) [`fbd01bc`](https://github.com/wolfstar-project/stars-components/commit/fbd01bceade40786fe3fa8dceb263d00fd88db10) - Widen the optional `@wolfstar/plugin-gateway` peer dependency to `>=0.8.0`. A caret range on a `0.x` version only matches one minor, so `^0.8.0` reported an unmet peer for every newer plugin release, including the current 0.11.0. Thanks [@RedStar071](https://github.com/RedStar071)!
- Updated dependencies [[`05a8443`](https://github.com/wolfstar-project/stars-components/commit/05a8443cf6ba64950c9e2fed5ebdd13c03b6cc06)]:
    - @wolfstar/discord-utilities@0.1.1

## 0.1.0

### Minor Changes

- [#239](https://github.com/wolfstar-project/stars-components/pull/239) [`2a54224`](https://github.com/wolfstar-project/stars-components/commit/2a54224ad22390d452331072b35b64ce2eea16d4) - Add `@wolfstar/http-framework-utilities`: type guards, `app_permissions`-based permission helpers, `MessageBuilder`, `PaginatedMessage` (with lazy and embed-field variants), and `MessagePrompter` for `@wolfstar/http-framework`, backed by a pluggable session store with a required `scope` (`MemorySessionStore` is process-scoped, `RedisSessionStore` is shared and rejects lazy pages, custom action callbacks, and `MessagePrompter`). `PaginatedMessage`/`MessagePrompter` schedule best-effort timeout cleanup (`timeoutBehavior: 'disable' | 'remove'`, capped at a 14-minute interaction-token lifetime, falling back to bot REST after that bound for non-ephemeral messages) and send a disabled-controls update plus an ephemeral expiry notice for expired or unknown sessions, set process-wide with `setDefaultExpiredReply` (read with `getDefaultExpiredReply`). Clicks on the same paginated message are handled one at a time per process, `stop` leaves a tombstone so a concurrent click cannot bring the session back, a failed save keeps the current page and sends an ephemeral notice set with `setDefaultSaveFailedReply`, and `registerSessionStore` lets every replica find sessions kept in a per-instance shared store. Custom actions with a `run` callback cannot reuse a built-in id (`PaginatedMessageBuiltinActionIds`).

    Add the optional `@wolfstar/http-framework-utilities/gateway` subpath for `@wolfstar/plugin-gateway`:

    - Structure type guards and async `can*` permission helpers.
    - `awaitMessages` and `awaitReactions` collectors.
    - `GatewayPaginatedMessage`, which can be sent to a gateway message or a channel.
    - `GatewayMessagePrompter`, which adds the `message` and `reaction` strategies. Thanks [@RedStar071](https://github.com/RedStar071)!

### Patch Changes

- Updated dependencies [[`2a54224`](https://github.com/wolfstar-project/stars-components/commit/2a54224ad22390d452331072b35b64ce2eea16d4)]:
    - @wolfstar/discord-utilities@0.1.0
