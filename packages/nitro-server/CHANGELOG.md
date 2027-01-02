# @wolfstar/nitro-server

## 0.6.0

### Minor Changes

- [#508](https://github.com/wolfstar-project/stars-components/pull/508) [`8f19ee7`](https://github.com/wolfstar-project/stars-components/commit/8f19ee7afb103b2ee4b0fe7d51409ad464aed5f6) - Add the top-level `nitro` option, which turns on the Nitro build by itself, and let the host choose the preset: `stars build --preset`, `NITRO_PRESET`, `SERVER_PRESET`, then `nitro.preset`, then the host Nitro detects Thanks [@wolfstarbot](https://github.com/wolfstarbot)!

### Patch Changes

- Updated dependencies [[`8f19ee7`](https://github.com/wolfstar-project/stars-components/commit/8f19ee7afb103b2ee4b0fe7d51409ad464aed5f6)]:
    - @wolfstar/schema@0.13.0
    - @wolfstar/vite-server@0.7.0

## 0.5.0

### Minor Changes

- [#500](https://github.com/wolfstar-project/stars-components/pull/500) [`cdca1d4`](https://github.com/wolfstar-project/stars-components/commit/cdca1d45eb2aea4219b22a530ccbc04659ab25d4) - Put the pieces of a project in the Nitro output. `client.load()` loads them from the bundle instead of scanning `dist/`, with the same names and directories, so a project with a `commands` directory needs no `loadPiece` call. Thanks [@wolfstarbot](https://github.com/wolfstarbot)!

- [#501](https://github.com/wolfstar-project/stars-components/pull/501) [`5de46ca`](https://github.com/wolfstar-project/stars-components/commit/5de46ca7f070286830a2d0c913bd6d7316c5030b) - Accept an entry that default-exports a function that starts the client. The Cloudflare presets run it with the first request, in Nitro's `$DurableObject` when the Worker has its binding, so a bot starts on Workers. Thanks [@wolfstarbot](https://github.com/wolfstarbot)!

### Patch Changes

- Updated dependencies [[`cdca1d4`](https://github.com/wolfstar-project/stars-components/commit/cdca1d45eb2aea4219b22a530ccbc04659ab25d4)]:
    - @wolfstar/vite-server@0.6.2

## 0.4.1

### Patch Changes

- [#491](https://github.com/wolfstar-project/stars-components/pull/491) [`b83f3f1`](https://github.com/wolfstar-project/stars-components/commit/b83f3f1d5b7850703f4ffcff3fa285d1160b651b) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

- [#491](https://github.com/wolfstar-project/stars-components/pull/491) [`b83f3f1`](https://github.com/wolfstar-project/stars-components/commit/b83f3f1d5b7850703f4ffcff3fa285d1160b651b) - Fix the `cloudflare-module` preset answering 404 to every request with `nitro` 3.0.26122300 or newer. Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`b83f3f1`](https://github.com/wolfstar-project/stars-components/commit/b83f3f1d5b7850703f4ffcff3fa285d1160b651b)]:
    - @wolfstar/schema@0.12.4
    - @wolfstar/vite-server@0.6.1

## 0.4.0

### Minor Changes

- [#484](https://github.com/wolfstar-project/stars-components/pull/484) [`33d0dba`](https://github.com/wolfstar-project/stars-components/commit/33d0dba334a8872586dd2590e92d07b5fd58e6d8) - The Nitro entry runs a `node:cluster` shard manager, such as the `ClusterStrategy` of `@wolfstar/plugin-sharder`. The workers share one port, and the primary opens no server and exits once no shard is left. Needs Nitro `3.0.261029-rc` or later. Thanks [@RedStar071](https://github.com/RedStar071)!

## 0.3.1

### Patch Changes

- [#480](https://github.com/wolfstar-project/stars-components/pull/480) [`9a3e272`](https://github.com/wolfstar-project/stars-components/commit/9a3e272e4438560fb6be84d878760793fff9e7ff) - End a `node-server` build on `SIGINT` and `SIGTERM` as `node:http` does. Nitro's graceful shutdown closed its server and returned, so a gateway connection or a Redis client kept the process alive until `SIGKILL`. Once Nitro closes, the entry now exits with code 130 or 143, unless the project's entry added its own handler for the signal. Thanks [@RedStar071](https://github.com/RedStar071)!

## 0.3.0

### Minor Changes

- [#474](https://github.com/wolfstar-project/stars-components/pull/474) [`72a74b4`](https://github.com/wolfstar-project/stars-components/commit/72a74b41c69584af380a2d0c96730fd5bc581d15) - Run the same entry on `node:http` and on Nitro. `Client#listen()` binds no port when a listen host is registered on `globalThis[ListenHostKey]`: it hands the client, its `postPath`, its port and its address to the host, then runs `afterListen()`. The Nitro server entry registers one before the project's entry runs, so a `main.ts` that calls `client.listen()` (or `GatewayClient#start()`) needs no default export, and Nitro listens on the port and address it gave unless `NITRO_PORT`/`PORT` and `NITRO_HOST`/`HOST` are set. An entry that default-exports the client still works. Thanks [@RedStar071](https://github.com/RedStar071)!

### Patch Changes

- [#473](https://github.com/wolfstar-project/stars-components/pull/473) [`9d44d33`](https://github.com/wolfstar-project/stars-components/commit/9d44d33df144ca66bda5f993a50c7d0976aebbd8) - Add `Client#afterListen()`, which runs what `listen()` runs once its server listens: the `postListen` hooks of the plugins, then the `commands.register: 'on-start'` registration. It runs once per client, and `listen()` calls it. The Nitro server entry now calls it before the first request, so the plugins that start from `postListen` (the API server of `@wolfstar/plugin-api`, the broker consumer, the scheduled tasks) start under `experimental.enableNitro`, where they never did. Thanks [@RedStar071](https://github.com/RedStar071)!
- Updated dependencies [[`62944ee`](https://github.com/wolfstar-project/stars-components/commit/62944ee2c9f03a8f37bee10ba34e91029702f355)]:
    - @wolfstar/vite-server@0.6.0

## 0.2.18

### Patch Changes

- [#454](https://github.com/wolfstar-project/stars-components/pull/454) [`2c8071c`](https://github.com/wolfstar-project/stars-components/commit/2c8071cde47fd443c946307cef2d74e7dc38c8e6) - fix(deps): update all non-major dependencies Thanks [@RedStar071](https://github.com/RedStar071)!
- Updated dependencies [[`2c8071c`](https://github.com/wolfstar-project/stars-components/commit/2c8071cde47fd443c946307cef2d74e7dc38c8e6)]:
    - @wolfstar/schema@0.12.3
    - @wolfstar/vite-server@0.5.7

## 0.2.17

### Patch Changes

- [#426](https://github.com/wolfstar-project/stars-components/pull/426) [`8e7a738`](https://github.com/wolfstar-project/stars-components/commit/8e7a73803aac6d85296c0a169b3f56cb062a62e1) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`8e7a738`](https://github.com/wolfstar-project/stars-components/commit/8e7a73803aac6d85296c0a169b3f56cb062a62e1)]:
    - @wolfstar/schema@0.12.2
    - @wolfstar/vite-server@0.5.6

## 0.2.16

### Patch Changes

- [#410](https://github.com/wolfstar-project/stars-components/pull/410) [`00ebc7c`](https://github.com/wolfstar-project/stars-components/commit/00ebc7c9c5b3a0092024743e20f8ccce8a22e400) - fix(deps): update all non-major dependencies Thanks [@RedStar071](https://github.com/RedStar071)!
- Updated dependencies [[`00ebc7c`](https://github.com/wolfstar-project/stars-components/commit/00ebc7c9c5b3a0092024743e20f8ccce8a22e400)]:
    - @wolfstar/schema@0.12.1
    - @wolfstar/vite-server@0.5.4

## 0.2.15

### Patch Changes

- [#317](https://github.com/wolfstar-project/stars-components/pull/317) [`595a252`](https://github.com/wolfstar-project/stars-components/commit/595a2520c6bfbeb28c71247869194c7476aa49a2) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`595a252`](https://github.com/wolfstar-project/stars-components/commit/595a2520c6bfbeb28c71247869194c7476aa49a2)]:
    - @wolfstar/vite-server@0.5.3

## 0.2.14

### Patch Changes

- [#354](https://github.com/wolfstar-project/stars-components/pull/354) [`8ff3f45`](https://github.com/wolfstar-project/stars-components/commit/8ff3f450c853efd294ae7815ec4137cc6fe699db) - fix(deps): update dependency chokidar to v6 Thanks [@renovate](https://github.com/apps/renovate)!

## 0.2.13

### Patch Changes

- [#348](https://github.com/wolfstar-project/stars-components/pull/348) [`a79b487`](https://github.com/wolfstar-project/stars-components/commit/a79b487575d2b897a128e5a1f27abd82d614a24e) - Add `stars dev --host [address]` and the `-p` alias for `--port`, as Nuxt's dev command has them. `--host` sets the address the application listens on (`HTTP_ADDRESS`, plus `NITRO_HOST`/`HOST` for Nitro), a bare `--host` listens on every interface, the occupied-port check probes that address, and an inferred display URL follows a concrete one. The Vite and Nitro dev servers bind to the address from `dev.env` before falling back to the hostname of `dev.url`. Thanks [@RedStar071](https://github.com/RedStar071)!
- Updated dependencies [[`a79b487`](https://github.com/wolfstar-project/stars-components/commit/a79b487575d2b897a128e5a1f27abd82d614a24e)]:
    - @wolfstar/vite-server@0.5.2

## 0.2.12

### Patch Changes

- Updated dependencies [[`1245aad`](https://github.com/wolfstar-project/stars-components/commit/1245aadc8a0e4996154b5dc3d75df51b9a520d86)]:
    - @wolfstar/schema@0.12.0
    - @wolfstar/vite-server@0.5.1

## 0.2.11

### Patch Changes

- Updated dependencies [[`b98cbef`](https://github.com/wolfstar-project/stars-components/commit/b98cbef7581c69d8e7493e2ad880f6785415b078), [`af4289e`](https://github.com/wolfstar-project/stars-components/commit/af4289eaaef37d8e1879bb1984997bffe74bf42c), [`c2b1430`](https://github.com/wolfstar-project/stars-components/commit/c2b14303847ceb920d5bb93be8a6d4dcb1e26fa8), [`cda12c2`](https://github.com/wolfstar-project/stars-components/commit/cda12c27a2ccf313d78a84d55f9114228d0b1689)]:
    - @wolfstar/schema@0.11.0
    - @wolfstar/vite-server@0.5.0

## 0.2.10

### Patch Changes

- Updated dependencies [[`a48c529`](https://github.com/wolfstar-project/stars-components/commit/a48c529cb049169080650d16405c9d639f1cd950), [`a69125a`](https://github.com/wolfstar-project/stars-components/commit/a69125ad7664462bc648a828f660d7361e95a265)]:
    - @wolfstar/schema@0.10.0
    - @wolfstar/vite-server@0.4.5

## 0.2.9

### Patch Changes

- Updated dependencies [[`d782e5d`](https://github.com/wolfstar-project/stars-components/commit/d782e5d94498f6b2b7216f0533895dd07a3ebf48), [`a5e09ae`](https://github.com/wolfstar-project/stars-components/commit/a5e09aec61803ed9defcfd0078217a30411e6c24)]:
    - @wolfstar/schema@0.9.0
    - @wolfstar/vite-server@0.4.4

## 0.2.8

### Patch Changes

- Updated dependencies [[`1e69874`](https://github.com/wolfstar-project/stars-components/commit/1e698742d1ec940e1cc310a66073af9ce406dddc)]:
    - @wolfstar/schema@0.8.0
    - @wolfstar/vite-server@0.4.3

## 0.2.7

### Patch Changes

- [#253](https://github.com/wolfstar-project/stars-components/pull/253) [`05a8443`](https://github.com/wolfstar-project/stars-components/commit/05a8443cf6ba64950c9e2fed5ebdd13c03b6cc06) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`05a8443`](https://github.com/wolfstar-project/stars-components/commit/05a8443cf6ba64950c9e2fed5ebdd13c03b6cc06), [`814c8f9`](https://github.com/wolfstar-project/stars-components/commit/814c8f9aed2b5b96150806f09886bac7b76de736)]:
    - @wolfstar/schema@0.7.0
    - @wolfstar/vite-server@0.4.2

## 0.2.6

### Patch Changes

- Updated dependencies [[`46c6169`](https://github.com/wolfstar-project/stars-components/commit/46c616943363d3db39149a56a8e8e5bd55937b30), [`9374fb0`](https://github.com/wolfstar-project/stars-components/commit/9374fb0b50016ebfcdd28d0940cf8d1262adf85d)]:
    - @wolfstar/schema@0.6.0
    - @wolfstar/vite-server@0.4.1

## 0.2.5

### Patch Changes

- Updated dependencies [[`2d9bf55`](https://github.com/wolfstar-project/stars-components/commit/2d9bf55a29ee43503d415edc800fea4c5a313630)]:
    - @wolfstar/schema@0.5.0
    - @wolfstar/vite-server@0.4.0

## 0.2.4

### Patch Changes

- Updated dependencies [[`19e6bf6`](https://github.com/wolfstar-project/stars-components/commit/19e6bf62dfbf2dba11644d08bbc2570179f0c177)]:
    - @wolfstar/schema@0.4.0
    - @wolfstar/vite-server@0.3.0

## 0.2.3

### Patch Changes

- Updated dependencies [[`3aa572c`](https://github.com/wolfstar-project/stars-components/commit/3aa572c78006b3dffdba8ff804c781498fef6153)]:
    - @wolfstar/schema@0.3.0
    - @wolfstar/vite-server@0.2.4

## 0.2.2

### Patch Changes

- [#227](https://github.com/wolfstar-project/stars-components/pull/227) [`ae15eef`](https://github.com/wolfstar-project/stars-components/commit/ae15eef45d0f85c630b8563b5436b9cd6379e64d) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`ae15eef`](https://github.com/wolfstar-project/stars-components/commit/ae15eef45d0f85c630b8563b5436b9cd6379e64d)]:
    - @wolfstar/schema@0.2.1
    - @wolfstar/vite-server@0.2.3

## 0.2.1

### Patch Changes

- [#213](https://github.com/wolfstar-project/stars-components/pull/213) [`ad7a743`](https://github.com/wolfstar-project/stars-components/commit/ad7a74356b4bad6a1563687f2f05e4de2212f215) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`ad7a743`](https://github.com/wolfstar-project/stars-components/commit/ad7a74356b4bad6a1563687f2f05e4de2212f215)]:
    - @wolfstar/vite-server@0.2.1

## 0.2.0

### Minor Changes

- [#209](https://github.com/wolfstar-project/stars-components/pull/209) [`6d970e5`](https://github.com/wolfstar-project/stars-components/commit/6d970e5e3e93f5a229d3f49a33b494cbe698df41) - Extract optional Vite and Nitro builders into dedicated server packages, with a shared host context and builder lifecycle contract in schema. Preserve CLI configuration, lazy loading, project-local dependencies, and plugin registration. Thanks [@RedStar071](https://github.com/RedStar071)!

### Patch Changes

- Updated dependencies [[`6d970e5`](https://github.com/wolfstar-project/stars-components/commit/6d970e5e3e93f5a229d3f49a33b494cbe698df41), [`6d970e5`](https://github.com/wolfstar-project/stars-components/commit/6d970e5e3e93f5a229d3f49a33b494cbe698df41)]:
    - @wolfstar/schema@0.2.0
    - @wolfstar/vite-server@0.2.0
