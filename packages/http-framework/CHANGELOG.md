# Changelog

## 7.4.1

### Patch Changes

- Updated dependencies [[`8f19ee7`](https://github.com/wolfstar-project/stars-components/commit/8f19ee7afb103b2ee4b0fe7d51409ad464aed5f6)]:
    - @wolfstar/schema@0.13.0
    - @wolfstar/cli@3.1.0

## 7.4.0

### Minor Changes

- [#502](https://github.com/wolfstar-project/stars-components/pull/502) [`31dc2ad`](https://github.com/wolfstar-project/stars-components/commit/31dc2ade4a45c1b0a2cfd3bf4065027f020be46c) - Return the response of `Client#fetch` as soon as the command replies, so a deferred reply reaches Discord in time. The rest of the command goes on, kept alive by the new `waitUntil` option or by the `waitUntil` of the request.

    A Worker that calls `fetch` itself must now pass `waitUntil: (promise) => ctx.waitUntil(promise)`, or what a command does after its reply may be cancelled. `ClientManager#fetch` takes the option too. Thanks [@wolfstarbot](https://github.com/wolfstarbot)!

- [#500](https://github.com/wolfstar-project/stars-components/pull/500) [`cdca1d4`](https://github.com/wolfstar-project/stars-components/commit/cdca1d45eb2aea4219b22a530ccbc04659ab25d4) - Put the pieces of a project in the Nitro output. `client.load()` loads them from the bundle instead of scanning `dist/`, with the same names and directories, so a project with a `commands` directory needs no `loadPiece` call. Thanks [@wolfstarbot](https://github.com/wolfstarbot)!

### Patch Changes

- Updated dependencies []:
    - @wolfstar/cli@3.0.7

## 7.3.2

### Patch Changes

- [#491](https://github.com/wolfstar-project/stars-components/pull/491) [`b83f3f1`](https://github.com/wolfstar-project/stars-components/commit/b83f3f1d5b7850703f4ffcff3fa285d1160b651b) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`b83f3f1`](https://github.com/wolfstar-project/stars-components/commit/b83f3f1d5b7850703f4ffcff3fa285d1160b651b)]:
    - @wolfstar/cli@3.0.6
    - @wolfstar/discord-utilities@0.1.6
    - @wolfstar/schema@0.12.4

## 7.3.1

### Patch Changes

- [#488](https://github.com/wolfstar-project/stars-components/pull/488) [`0f93253`](https://github.com/wolfstar-project/stars-components/commit/0f93253bfcd2a5f2186d612775ee73e2e187b584) - Log why a command synchronization failed. Each failed scope now writes one warning with what it was doing, the command, and the reason Discord gave, such as `Commands: could not update /prune in global scope: Invalid Form Body; name[APPLICATION_COMMAND_TOO_LARGE]: Command exceeds maximum size (8000) (code 50035)`. Before, the log said only `1 scopes failed`: the causes stayed in the `AggregateError`, whose message is all a logger prints. Thanks [@wolfstarbot](https://github.com/wolfstarbot)!

## 7.3.0

### Minor Changes

- [#473](https://github.com/wolfstar-project/stars-components/pull/473) [`9d44d33`](https://github.com/wolfstar-project/stars-components/commit/9d44d33df144ca66bda5f993a50c7d0976aebbd8) - Add `Client#afterListen()`, which runs what `listen()` runs once its server listens: the `postListen` hooks of the plugins, then the `commands.register: 'on-start'` registration. It runs once per client, and `listen()` calls it. The Nitro server entry now calls it before the first request, so the plugins that start from `postListen` (the API server of `@wolfstar/plugin-api`, the broker consumer, the scheduled tasks) start under `experimental.enableNitro`, where they never did. Thanks [@RedStar071](https://github.com/RedStar071)!

- [#474](https://github.com/wolfstar-project/stars-components/pull/474) [`72a74b4`](https://github.com/wolfstar-project/stars-components/commit/72a74b41c69584af380a2d0c96730fd5bc581d15) - Run the same entry on `node:http` and on Nitro. `Client#listen()` binds no port when a listen host is registered on `globalThis[ListenHostKey]`: it hands the client, its `postPath`, its port and its address to the host, then runs `afterListen()`. The Nitro server entry registers one before the project's entry runs, so a `main.ts` that calls `client.listen()` (or `GatewayClient#start()`) needs no default export, and Nitro listens on the port and address it gave unless `NITRO_PORT`/`PORT` and `NITRO_HOST`/`HOST` are set. An entry that default-exports the client still works. Thanks [@RedStar071](https://github.com/RedStar071)!

### Patch Changes

- Updated dependencies []:
    - @wolfstar/cli@3.0.4

## 7.2.0

### Minor Changes

- [#467](https://github.com/wolfstar-project/stars-components/pull/467) [`00c03a1`](https://github.com/wolfstar-project/stars-components/commit/00c03a18fd8b99b9e08d8c9603e458a2ca84fd63) - Handle clicks on overflow menu items (Components V2): a `MenuActionItem` interaction now reaches the interaction handler named by its `custom_id` as a `MessageComponentMenuActionItemInteraction`, instead of throwing `Unsupported message component interaction`. `interaction.isMenuActionItem()` narrows a handler's interaction to it, every message component interaction gains a `customId` getter, and a component interaction without a `custom_id` is answered with `400` instead of throwing. Thanks [@RedStar071](https://github.com/RedStar071)!

### Patch Changes

- Updated dependencies [[`00c03a1`](https://github.com/wolfstar-project/stars-components/commit/00c03a18fd8b99b9e08d8c9603e458a2ca84fd63)]:
    - @wolfstar/discord-utilities@0.1.5

## 7.1.0

### Minor Changes

- [#447](https://github.com/wolfstar-project/stars-components/pull/447) [`e31d72f`](https://github.com/wolfstar-project/stars-components/commit/e31d72f2d357f6b5cfdc9aa6584f370bd63ee3a5) - Add `isolated: true` to `ClientOptions`. An isolated client gets its own container with its own REST instance, logger, stores and application command registry, so several Discord applications can share one process. Add `ClientManager` to route each path to one client through `fetch` or `listen`, and `Client#destroy` to stop one client without touching the others. Interactions now expose the `client` that received them and its `rest`. Thanks [@RedStar071](https://github.com/RedStar071)!

### Patch Changes

- [#454](https://github.com/wolfstar-project/stars-components/pull/454) [`2c8071c`](https://github.com/wolfstar-project/stars-components/commit/2c8071cde47fd443c946307cef2d74e7dc38c8e6) - fix(deps): update all non-major dependencies Thanks [@RedStar071](https://github.com/RedStar071)!

- [#449](https://github.com/wolfstar-project/stars-components/pull/449) [`34801e6`](https://github.com/wolfstar-project/stars-components/commit/34801e6e1a835a1c066888ebe07330293fcc9701) - Fix a reloaded command losing its route. A hot reload, or a `loadPiece` call that replaced a loaded command, answered `Unknown command name` afterwards, because unloading the previous command removed the mapping the new one had just added. Thanks [@RedStar071](https://github.com/RedStar071)!
- Updated dependencies [[`2c8071c`](https://github.com/wolfstar-project/stars-components/commit/2c8071cde47fd443c946307cef2d74e7dc38c8e6)]:
    - @wolfstar/cli@3.0.3
    - @wolfstar/discord-utilities@0.1.4
    - @wolfstar/schema@0.12.3

## 7.0.4

### Patch Changes

- [#426](https://github.com/wolfstar-project/stars-components/pull/426) [`8e7a738`](https://github.com/wolfstar-project/stars-components/commit/8e7a73803aac6d85296c0a169b3f56cb062a62e1) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`8e7a738`](https://github.com/wolfstar-project/stars-components/commit/8e7a73803aac6d85296c0a169b3f56cb062a62e1)]:
    - @wolfstar/cli@3.0.2
    - @wolfstar/discord-utilities@0.1.3
    - @wolfstar/schema@0.12.2

## 7.0.3

### Patch Changes

- [#429](https://github.com/wolfstar-project/stars-components/pull/429) [`3bcc930`](https://github.com/wolfstar-project/stars-components/commit/3bcc93043fd7707524a292e27bef372dd23ffd5e) - Reject unsupported message components rather than routing them as autocomplete interactions. Thanks [@renovate](https://github.com/apps/renovate)!

## 7.0.2

### Patch Changes

- [#391](https://github.com/wolfstar-project/stars-components/pull/391) [`8734d46`](https://github.com/wolfstar-project/stars-components/commit/8734d4645a5e2a28839a0b822f016270536c4560) - fix(deps): update dependency @sapphire/result to v3 Thanks [@renovate](https://github.com/apps/renovate)!

## 7.0.1

### Patch Changes

- [#410](https://github.com/wolfstar-project/stars-components/pull/410) [`00ebc7c`](https://github.com/wolfstar-project/stars-components/commit/00ebc7c9c5b3a0092024743e20f8ccce8a22e400) - fix(deps): update all non-major dependencies Thanks [@RedStar071](https://github.com/RedStar071)!
- Updated dependencies [[`00ebc7c`](https://github.com/wolfstar-project/stars-components/commit/00ebc7c9c5b3a0092024743e20f8ccce8a22e400)]:
    - @wolfstar/cli@3.0.1
    - @wolfstar/discord-utilities@0.1.2
    - @wolfstar/schema@0.12.1

## 7.0.0

### Major Changes

- [#407](https://github.com/wolfstar-project/stars-components/pull/407) [`4378c5b`](https://github.com/wolfstar-project/stars-components/commit/4378c5bcfc3b6d94e32df0c44c35936b067b2921) - feat!: require Node.js 24 or newer (`engines.node` is now `>=24`) in the packages that depend on `@sapphire/*`. Node.js 20 and 22 are no longer supported by these packages. `@wolfstar/create-http-framework` now writes `"node": ">=24"` into the `package.json` of the projects it scaffolds (`>=24.17.0` with the gateway, as before). Thanks [@RedStar071](https://github.com/RedStar071)!

### Patch Changes

- [#403](https://github.com/wolfstar-project/stars-components/pull/403) [`3e33ed8`](https://github.com/wolfstar-project/stars-components/commit/3e33ed883188a62d6b4aee964f7172a8eebd854a) - fix(deps): update dependency @sapphire/pieces to v5 Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`59a8634`](https://github.com/wolfstar-project/stars-components/commit/59a8634a05514b31ff30d36520688ff471d25ff3), [`4378c5b`](https://github.com/wolfstar-project/stars-components/commit/4378c5bcfc3b6d94e32df0c44c35936b067b2921)]:
    - @wolfstar/cli@3.0.0

## 6.6.1

### Patch Changes

- [#393](https://github.com/wolfstar-project/stars-components/pull/393) [`8ca3c7b`](https://github.com/wolfstar-project/stars-components/commit/8ca3c7b110711cd93062f27e024a20029e38008e) - fix(deps): update dependency @sapphire/utilities to v4 Thanks [@renovate](https://github.com/apps/renovate)!

- [#396](https://github.com/wolfstar-project/stars-components/pull/396) [`5a78eba`](https://github.com/wolfstar-project/stars-components/commit/5a78eba7f4a47e2cbf9e05d035cf949c986d4f05) - fix(http-framework): annotate the return type of `Command#registry`, which newer TypeScript builds reported as an implicit `any` (TS7023) Thanks [@RedStar071](https://github.com/RedStar071)!
- Updated dependencies [[`595a252`](https://github.com/wolfstar-project/stars-components/commit/595a2520c6bfbeb28c71247869194c7476aa49a2), [`efafa1e`](https://github.com/wolfstar-project/stars-components/commit/efafa1e8260b9be69ecd8d43961dc21ea45396af)]:
    - @wolfstar/cli@2.12.2

## 6.6.0

### Minor Changes

- [#373](https://github.com/wolfstar-project/stars-components/pull/373) [`f9af4de`](https://github.com/wolfstar-project/stars-components/commit/f9af4deb25a8ddd56339f91baef621d1ab1e192b) - Add `ModalSubmitInteraction#fields`, a `ModalInteractionOptionResolver` from `@wolfstar/discord-utilities` to read submitted text inputs, selects and uploaded files by custom ID. `@wolfstar/http-framework` now depends on `@wolfstar/discord-utilities`, and its `discord-api-types` range is raised to `^0.38.30` to match that package's peer range. Adds a README section on the typed interaction accessors. Resolves [#359](https://github.com/wolfstar-project/stars-components/issues/359). Thanks [@RedStar071](https://github.com/RedStar071)!

- [#372](https://github.com/wolfstar-project/stars-components/pull/372) [`35240ae`](https://github.com/wolfstar-project/stars-components/commit/35240ae9c31f93dabe3898eee4a8740910109b3c) - Add `MessageComponentInteraction#resolved` and the `MessageComponentResolved` type. It returns the raw `resolved` data of the user, role, channel and mentionable selects, typed per variant, and `null` for buttons and string selects. The select variants now read it instead of each reaching into `data.resolved`. Refs [#359](https://github.com/wolfstar-project/stars-components/issues/359). Thanks [@RedStar071](https://github.com/RedStar071)!

- [#371](https://github.com/wolfstar-project/stars-components/pull/371) [`c553cfb`](https://github.com/wolfstar-project/stars-components/commit/c553cfba9cca7e29bdd72541958170ed9f82b9ec) - Add typed accessors to the command interactions: `ChatInputCommandInteraction#options`, `AutocompleteInteraction#options` and `#focused`, `UserContextMenuCommandInteraction#targetId`, `#targetUser` and `#targetMember`, and `MessageContextMenuCommandInteraction#targetId` and `#targetMessage`. They resolve the payload the same way as the arguments a command handler receives, and the raw `data` is unchanged. Refs [#359](https://github.com/wolfstar-project/stars-components/issues/359). Thanks [@RedStar071](https://github.com/RedStar071)!

- [#370](https://github.com/wolfstar-project/stars-components/pull/370) [`a64551c`](https://github.com/wolfstar-project/stars-components/commit/a64551ce145c638e2bd3f7348c12d6cd115ce25d) - Add `BaseInteraction#inDM()` and the `InDM` type next to `inGuild()`/`InGuild`. `inGuild()` now also narrows `user` to the member's user, `inDM()` narrows the guild fields and `member` to `undefined`, and `BaseInteraction#user` no longer relies on a non-null assertion. Refs [#359](https://github.com/wolfstar-project/stars-components/issues/359). Thanks [@RedStar071](https://github.com/RedStar071)!

### Patch Changes

- [#354](https://github.com/wolfstar-project/stars-components/pull/354) [`8ff3f45`](https://github.com/wolfstar-project/stars-components/commit/8ff3f450c853efd294ae7815ec4137cc6fe699db) - fix(deps): update dependency chokidar to v6 Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`8ff3f45`](https://github.com/wolfstar-project/stars-components/commit/8ff3f450c853efd294ae7815ec4137cc6fe699db)]:
    - @wolfstar/cli@2.12.1

## 6.5.1

### Patch Changes

- Updated dependencies [[`1245aad`](https://github.com/wolfstar-project/stars-components/commit/1245aadc8a0e4996154b5dc3d75df51b9a520d86)]:
    - @wolfstar/cli@2.11.0
    - @wolfstar/schema@0.12.0

## 6.5.0

### Minor Changes

- [#339](https://github.com/wolfstar-project/stars-components/pull/339) [`cda12c2`](https://github.com/wolfstar-project/stars-components/commit/cda12c27a2ccf313d78a84d55f9114228d0b1689) - Modules can add a directory of locales with `ctx.addLocales(directory)`. The directory is laid out as `<language>/<namespace>.json`, and its namespaces are read when the module is set up. A runtime plugin generated into the `\0stars:modules` source (and the `node --import` preload) merges it into the client's `i18n` option before `@wolfstar/plugin-i18next` builds its handler, keeping the project's own languages directory. `ModulesRuntime` gains `locales`, `stars info` lists them, and a bad directory fails with `MODULE_LOCALES_INVALID`. `@wolfstar/http-framework` now re-exports `getRootData` from `@sapphire/pieces`, which the generated plugin uses to find the default languages directory. Thanks [@RedStar071](https://github.com/RedStar071)!

### Patch Changes

- Updated dependencies [[`b98cbef`](https://github.com/wolfstar-project/stars-components/commit/b98cbef7581c69d8e7493e2ad880f6785415b078), [`1871d36`](https://github.com/wolfstar-project/stars-components/commit/1871d36faec909343bbf824306a553a3eb1eb581), [`af4289e`](https://github.com/wolfstar-project/stars-components/commit/af4289eaaef37d8e1879bb1984997bffe74bf42c), [`5727740`](https://github.com/wolfstar-project/stars-components/commit/572774059d8ede5f2fcc0aabe1001aa6bfa86371), [`c2b1430`](https://github.com/wolfstar-project/stars-components/commit/c2b14303847ceb920d5bb93be8a6d4dcb1e26fa8), [`cda12c2`](https://github.com/wolfstar-project/stars-components/commit/cda12c27a2ccf313d78a84d55f9114228d0b1689)]:
    - @wolfstar/schema@0.11.0
    - @wolfstar/cli@2.10.0

## 6.4.0

### Minor Changes

- [#325](https://github.com/wolfstar-project/stars-components/pull/325) [`c2542d7`](https://github.com/wolfstar-project/stars-components/commit/c2542d72639334a6f68ac733336ee9e95abf4d15) - Add opt-in startup command registration through `ClientOptions.commands` and incremental `ApplicationCommandRegistry.sync()`. Synchronize global or guild commands, report conflicts, preserve unknown deployed commands by default, and select a single registering process with `when`. Startup registration failures warn without stopping the HTTP server. Thanks [@RedStar071](https://github.com/RedStar071)!

## 6.3.2

### Patch Changes

- [#322](https://github.com/wolfstar-project/stars-components/pull/322) [`ec3fa97`](https://github.com/wolfstar-project/stars-components/commit/ec3fa97e8e64403fcc89f7cb0efff4183241697c) - fix(http-framework): skip the error reply when the response already ended

    `handleError` only checked `response.closed`, which turns `true` after the socket flushed. A command, autocomplete or interaction handler that threw right after answering the interaction made it call `end()` on an ended response, and the unhandled `ERR_STREAM_WRITE_AFTER_END` crashed the process. It now also skips the reply when `response.writableEnded` is set; the error is still emitted. Thanks [@RedStar071](https://github.com/RedStar071)!

## 6.3.1

### Patch Changes

- Updated dependencies [[`a48c529`](https://github.com/wolfstar-project/stars-components/commit/a48c529cb049169080650d16405c9d639f1cd950), [`a69125a`](https://github.com/wolfstar-project/stars-components/commit/a69125ad7664462bc648a828f660d7361e95a265)]:
    - @wolfstar/schema@0.10.0
    - @wolfstar/cli@2.7.0

## 6.3.0

### Minor Changes

- [#300](https://github.com/wolfstar-project/stars-components/pull/300) [`d09da7d`](https://github.com/wolfstar-project/stars-components/commit/d09da7d89aecbd263ac9d678adbf9adeac5dbf16) - Add preconditions, the checks that run before a command, its autocomplete, or an interaction handler, following `@sapphire/framework`. A `Precondition` piece in the new `preconditions` store implements `chatInputRun`, `contextMenuRun`, `autocompleteRun` and/or `interactionHandlerRun` and answers with `ok()` or `error()` (a `PreconditionError` for the piece); a piece with a `position` is global and runs in ascending order of it. The new `preconditions` option of `Command.Options` and `InteractionHandler.Options` lists the ones to run, by name, by name with a `context`, or as a `PreconditionFunction`, and an entry can be an array: the list is an `AND`, an array nested in it an `OR`, one nested in that an `AND` again, like `['Connect', ['Moderator', ['DJ', 'SongAuthor']]]`. The list can be `{ entries, mode: PreconditionRunMode.Parallel }` to start every entry at once. The first denial skips the method and is emitted as `chatInputCommandDenied`, `contextMenuCommandDenied`, `autocompleteDenied` or `interactionHandlerDenied`. A piece with no method for a chat input or context menu command denies it; for an autocomplete or an interaction handler it is skipped.

    New events: `preChatInputCommandRun`, `preContextMenuCommandRun`, `chatInputCommandAccepted`, `contextMenuCommandAccepted`, `autocompleteAccepted` and `interactionHandlerAccepted`. `commandRun`, `autocompleteRun` and `interactionHandlerRun` are now emitted after the preconditions pass, so a denied interaction does not emit them; without preconditions nothing changes. `AllFlowsPrecondition`, `PreconditionStore`, `runPreconditions` and the related types are exported, and `Identifiers` gets `PreconditionMissingChatInputHandler` and `PreconditionMissingContextMenuHandler`. `PreconditionRunMode`, `PreconditionRunCondition` and the array types are exported. There are no built-in preconditions. Thanks [@RedStar071](https://github.com/RedStar071)!

- [#298](https://github.com/wolfstar-project/stars-components/pull/298) [`4391191`](https://github.com/wolfstar-project/stars-components/commit/4391191deaf0d35ef729f6df3b6a1f954d3d2700) - Route the `UserError` a command, an autocomplete handler, or an interaction handler throws to new `*Denied` events instead of the `*Error` ones. `chatInputCommandDenied` and `contextMenuCommandDenied` (also `Events.ChatInputCommandDenied` and `Events.ContextMenuCommandDenied`) replace `commandError` for commands, `autocompleteDenied` replaces `autocompleteError`, and `interactionHandlerDenied` replaces `interactionHandlerError`; all of them carry `(error: UserError, context)`. Anything that is not a `UserError` still goes to the `*Error` events, and the `error` event and the HTTP response are unchanged. The new `isUserError` helper does the check, falling back to the shape of the error for a `UserError` from another copy of the package.

    This changes what a listener on `commandError`, `autocompleteError`, or `interactionHandlerError` receives: a `UserError` (including the `PreconditionError` of `@wolfstar/decorators`) no longer reaches it, so a listener that replies to the user with one has to move to the matching `*Denied` event. Thanks [@RedStar071](https://github.com/RedStar071)!

### Patch Changes

- Updated dependencies [[`677dc1f`](https://github.com/wolfstar-project/stars-components/commit/677dc1f07486fd157ec2c59d821ab3b4f7c77809)]:
    - @wolfstar/cli@2.6.1

## 6.2.2

### Patch Changes

- Updated dependencies [[`d9066cc`](https://github.com/wolfstar-project/stars-components/commit/d9066cc73035e1675fc7855a04aeb08216fcb482), [`d782e5d`](https://github.com/wolfstar-project/stars-components/commit/d782e5d94498f6b2b7216f0533895dd07a3ebf48), [`50a69f7`](https://github.com/wolfstar-project/stars-components/commit/50a69f7da4f8db5bbc8746a6696f6abe29cb9bdb), [`a5e09ae`](https://github.com/wolfstar-project/stars-components/commit/a5e09aec61803ed9defcfd0078217a30411e6c24)]:
    - @wolfstar/cli@2.6.0
    - @wolfstar/schema@0.9.0

## 6.2.1

### Patch Changes

- Updated dependencies [[`42c13f4`](https://github.com/wolfstar-project/stars-components/commit/42c13f4b0238524ffdd99bdb14c719da0d725cc5), [`1e69874`](https://github.com/wolfstar-project/stars-components/commit/1e698742d1ec940e1cc310a66073af9ce406dddc)]:
    - @wolfstar/cli@2.5.0
    - @wolfstar/schema@0.8.0

## 6.2.0

### Minor Changes

- [#275](https://github.com/wolfstar-project/stars-components/pull/275) [`814c8f9`](https://github.com/wolfstar-project/stars-components/commit/814c8f9aed2b5b96150806f09886bac7b76de736) - Generate typed command options from the builders with `stars codegen`.

    `codegen.commands` in `stars.config` (`true`, or `{ output }`, default `src/@types/commands.d.ts`) makes `stars codegen` read the commands from the built bot and write a `CommandOptionsRegistry` entry per command path (`'ping'`, `'math add'`, `'subscriptions twitch add'`). The new `Command.OptionsOf<'math add'>` reads it, so a handler no longer needs a hand-written `interface Options` that can drift from the builder: `required` options are not optional, `choices` are a literal union, `channel_types` narrow the channel and every option has the shape the framework resolves it to. `stars codegen --check` fails with `CODEGEN_OUTDATED` when the file is stale, and `--json` reports it like the i18n generator. Thanks [@RedStar071](https://github.com/RedStar071)!

### Patch Changes

- [#253](https://github.com/wolfstar-project/stars-components/pull/253) [`05a8443`](https://github.com/wolfstar-project/stars-components/commit/05a8443cf6ba64950c9e2fed5ebdd13c03b6cc06) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`05a8443`](https://github.com/wolfstar-project/stars-components/commit/05a8443cf6ba64950c9e2fed5ebdd13c03b6cc06), [`814c8f9`](https://github.com/wolfstar-project/stars-components/commit/814c8f9aed2b5b96150806f09886bac7b76de736)]:
    - @wolfstar/cli@2.4.0
    - @wolfstar/schema@0.7.0

## 6.1.1

### Patch Changes

- [#257](https://github.com/wolfstar-project/stars-components/pull/257) [`0f19bf7`](https://github.com/wolfstar-project/stars-components/commit/0f19bf7105ec4f2640269e16b89267fc83f5aeda) - feat(cli): `stars commands diff` and `deploy`, `stars doctor` and shell completions ([#252](https://github.com/wolfstar-project/stars-components/issues/252))

    - `stars commands diff` compares the commands the built bot defines with the ones Discord has deployed (`--check` for
      CI); `stars commands deploy` overwrites them after a confirmation (`--yes` for scripts). The commands are read from
      the bot itself: it is started with the dev bridge, loads its pieces, reports its registry and exits before it
      listens. This needs `@wolfstar/http-framework` 6.1 or later and a built project.
    - `stars doctor` checks the runtime, the framework, the credentials, the dev port, the tunnel and the generated files,
      with a fix for each problem (`--online` also asks Discord, `--json` for scripts).
    - `stars completions <bash|zsh|fish>` prints a completion script generated from the registered commands.
    - `stars info` lists the installed modules and the new `dev` options.

    The `@wolfstar/http-framework` README documents the new `dev` options of `stars.config`. Thanks [@RedStar071](https://github.com/RedStar071)!

- Updated dependencies [[`0f19bf7`](https://github.com/wolfstar-project/stars-components/commit/0f19bf7105ec4f2640269e16b89267fc83f5aeda), [`9d93ca5`](https://github.com/wolfstar-project/stars-components/commit/9d93ca5cc2dfacfc4210e009881b6be995691bda), [`ed1b141`](https://github.com/wolfstar-project/stars-components/commit/ed1b14190cff8d9da1fc803b38d0b1a3dbd27e7c), [`46c6169`](https://github.com/wolfstar-project/stars-components/commit/46c616943363d3db39149a56a8e8e5bd55937b30), [`9374fb0`](https://github.com/wolfstar-project/stars-components/commit/9374fb0b50016ebfcdd28d0940cf8d1262adf85d)]:
    - @wolfstar/cli@2.3.0
    - @wolfstar/schema@0.6.0

## 6.1.0

### Minor Changes

- [#246](https://github.com/wolfstar-project/stars-components/pull/246) [`49bc9a7`](https://github.com/wolfstar-project/stars-components/commit/49bc9a7987b0c04891625439375110ef675a3ae1) - Add Vite-style, object-based plugins: `definePlugin` and the `StarsPlugin` type (`name`, `enforce: 'pre' | 'post'`, `apply`, and the five lifecycle hooks as `(client, options) => …`), a `plugins` option in `ClientOptions` for per-client plugins, and `PluginHookError`, which attributes a failing hook to its plugin name. `PluginManager` now orders hooks as `pre`, plain, then `post` (registration order inside each group) and `Client.use` accepts plugin objects and nested arrays. The legacy `Plugin` class, symbol hooks and `registerXHook` keep working through an adapter and emit a one-time `DeprecationWarning` (`HTTP_FRAMEWORK_LEGACY_PLUGIN`) per plugin. Thanks [@RedStar071](https://github.com/RedStar071)!

### Patch Changes

- Updated dependencies [[`2d9bf55`](https://github.com/wolfstar-project/stars-components/commit/2d9bf55a29ee43503d415edc800fea4c5a313630)]:
    - @wolfstar/schema@0.5.0
    - @wolfstar/cli@2.2.0

## 6.0.1

### Patch Changes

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

- Updated dependencies [[`19e6bf6`](https://github.com/wolfstar-project/stars-components/commit/19e6bf62dfbf2dba11644d08bbc2570179f0c177)]:
    - @wolfstar/schema@0.4.0
    - @wolfstar/cli@2.1.0

## 6.0.0

### Major Changes

- [#238](https://github.com/wolfstar-project/stars-components/pull/238) [`3aa572c`](https://github.com/wolfstar-project/stars-components/commit/3aa572c78006b3dffdba8ff804c781498fef6153) - Moved the utility decorators out of `@wolfstar/http-framework` into a new package,
  [`@wolfstar/decorators`](https://npmx.dev/package/@wolfstar/decorators), mirroring the split between
  `@sapphire/framework` and `@sapphire/decorators`.

    - **Breaking (`@wolfstar/http-framework`):** `ApplyOptions`, `RequiresGuildContext`, `RequiresDMContext`,
      `RequiresUserPermissions`, `RequiresClientPermissions`, `Enumerable`, `EnumerableMethod`, `createClassDecorator`,
      `createMethodDecorator`, `createProxy`, `createFunctionPrecondition`, and the `PieceConstructor`/`ContextFallback`
      types are no longer exported by the framework. Install `@wolfstar/decorators` and import them from there instead;
      their behaviour is unchanged. The `Register*` decorators and `RestrictGuildIds` stay in the framework.
    - `@wolfstar/decorators` declares `@wolfstar/http-framework` as a peer dependency.
    - `@wolfstar/schema`: `@wolfstar/decorators` is now one of the default `imports.presets`, so projects using the `stars`
      CLI's auto imports keep getting the decorators without an explicit import once the package is installed. Thanks [@RedStar071](https://github.com/RedStar071)!

### Patch Changes

- Updated dependencies [[`3aa572c`](https://github.com/wolfstar-project/stars-components/commit/3aa572c78006b3dffdba8ff804c781498fef6153)]:
    - @wolfstar/schema@0.3.0
    - @wolfstar/cli@2.0.4

## 5.1.3

### Patch Changes

- [#227](https://github.com/wolfstar-project/stars-components/pull/227) [`ae15eef`](https://github.com/wolfstar-project/stars-components/commit/ae15eef45d0f85c630b8563b5436b9cd6379e64d) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!
- Updated dependencies [[`ae15eef`](https://github.com/wolfstar-project/stars-components/commit/ae15eef45d0f85c630b8563b5436b9cd6379e64d)]:
    - @wolfstar/cli@2.0.3
    - @wolfstar/schema@0.2.1

## 5.1.2

### Patch Changes

- [#231](https://github.com/wolfstar-project/stars-components/pull/231) [`909c96a`](https://github.com/wolfstar-project/stars-components/commit/909c96a8f63d8f14100aee17063cffe723a6855e) - fix: require the `@wolfstar/cli` release with the plugin registration fix from [#222](https://github.com/wolfstar-project/stars-components/issues/222), so upgrading the framework alone also stops `stars build`/`stars dev` from crashing with `ERR_PACKAGE_PATH_NOT_EXPORTED` on `@wolfstar/plugin-cache`, `@wolfstar/plugin-gateway` or `@wolfstar/plugin-sharder` Thanks [@RedStar071](https://github.com/RedStar071)!
- Updated dependencies [[`909c96a`](https://github.com/wolfstar-project/stars-components/commit/909c96a8f63d8f14100aee17063cffe723a6855e)]:
    - @wolfstar/cli@2.0.2

## 5.1.1

### Patch Changes

- [#222](https://github.com/wolfstar-project/stars-components/pull/222) [`4c4138e`](https://github.com/wolfstar-project/stars-components/commit/4c4138e9e46012344b3b65b0e4ca94d70021bf5d) - fix(auto-imports): stop auto-importing `@wolfstar/env-utilities`' `setup`, which clashed with the `setup()` scaffolded projects export from `src/lib/setup/all.ts` and printed a duplicated import warning on every build ([#219](https://github.com/wolfstar-project/stars-components/issues/219)) Thanks [@RedStar071](https://github.com/RedStar071)!

## 5.1.0

### Minor Changes

- [#209](https://github.com/wolfstar-project/stars-components/pull/209) [`6d970e5`](https://github.com/wolfstar-project/stars-components/commit/6d970e5e3e93f5a229d3f49a33b494cbe698df41) - Align configuration entry points with Nuxt: add framework schema and package metadata exports, provide a lightweight schema/config helper, and separate schema input types from config resolution while preserving existing exports. Thanks [@RedStar071](https://github.com/RedStar071)!

- [#209](https://github.com/wolfstar-project/stars-components/pull/209) [`6d970e5`](https://github.com/wolfstar-project/stars-components/commit/6d970e5e3e93f5a229d3f49a33b494cbe698df41) - Split the `stars.config.*` schema and loader (`defineConfig`, `loadStarsConfig`, `configDiagnostics` and friends) out
  of `@wolfstar/http-framework` into a new package, [`@wolfstar/schema`](https://npmx.dev/package/@wolfstar/schema),
  and made `@wolfstar/http-framework` depend on `@wolfstar/cli` for its own `stars` binary — the same split Nuxt has
  between `nuxt`, `@nuxt/cli` and `@nuxt/schema`.

    - `@wolfstar/http-framework/config` re-exports `@wolfstar/schema`'s public surface unchanged, so existing
      `import { defineConfig } from '@wolfstar/http-framework/config'` code keeps working with no changes needed.
    - `@wolfstar/http-framework` now depends on `@wolfstar/cli` and ships a `stars` bin (`bin/stars.mjs`, re-exporting
      `@wolfstar/cli/cli`), the way `nuxt` ships `nuxi`'s binary — installing `@wolfstar/http-framework` is now enough to
      get the `stars` command, no separate `@wolfstar/cli` install required.
    - **Breaking for `@wolfstar/cli`:** it no longer depends on `@wolfstar/http-framework` (matching `@nuxt/cli` having no
      dependency on `nuxt`) — it now depends on `@wolfstar/schema` for the config schema/loader instead. Projects
      that installed `@wolfstar/cli` without also depending on `@wolfstar/http-framework` directly (uncommon, since the
      CLI has nothing to build without it) now need to add `@wolfstar/http-framework` themselves; every project scaffolded
      by `@wolfstar/create-http-framework`, or that already depends on `@wolfstar/http-framework`, is unaffected.
      `@wolfstar/cli`'s own public exports (`loadStarsConfig`, `configDiagnostics`, `ConfigDiagnosticCode`,
      `ResolvedStarsConfig`, re-exported from `@wolfstar/schema`) are unchanged.

    This was needed because `@wolfstar/cli` already depended on `@wolfstar/http-framework`: adding the reverse dependency
    (for the new `stars` bin) without this split would have made the two packages depend on each other, which this
    monorepo's build graph (and any tool resolving workspace dependencies) cannot build. Thanks [@RedStar071](https://github.com/RedStar071)!

### Patch Changes

- Updated dependencies [[`6d970e5`](https://github.com/wolfstar-project/stars-components/commit/6d970e5e3e93f5a229d3f49a33b494cbe698df41), [`6d970e5`](https://github.com/wolfstar-project/stars-components/commit/6d970e5e3e93f5a229d3f49a33b494cbe698df41), [`6d970e5`](https://github.com/wolfstar-project/stars-components/commit/6d970e5e3e93f5a229d3f49a33b494cbe698df41)]:
    - @wolfstar/cli@2.0.0
    - @wolfstar/schema@0.2.0

## 5.0.0

### Major Changes

- [#207](https://github.com/wolfstar-project/stars-components/pull/207) [`9b71e86`](https://github.com/wolfstar-project/stars-components/commit/9b71e86b2a53b6467991764efb2e2c211c4a4131) - Implemented `experimental.enableNitro`: `stars dev`/`stars build` now build the bot through
  [Nitro](https://nitro.build) v3's own Vite plugin (`nitro/vite`, requires Vite 8) instead of refusing with
  `EXPERIMENT_UNAVAILABLE`.

    - `@wolfstar/http-framework`: `Client` now has a `fetch(request, options?)` method — the Web `Request`/`Response`
      counterpart of `listen()`, running the exact same signature verification, routing and replies without binding a
      port, for anything that speaks Fetch instead of `node:http` (Nitro, a Worker, `Bun.serve`, `Deno.serve`, Vite's own
      dev middleware). The Discord public key is imported once and reused across calls, the same lifetime `listen()`
      gives its own signing key. The previously-unannounced `@wolfstar/http-framework/fetch` submodule
      (`createFetchHandler`/`FetchHandler`/`FetchHandlerOptions`) is removed in favour of this — a method on `Client`
      itself rather than a separate adapter module to import and wire up.
    - `@wolfstar/cli`: Nitro v3 is itself a Vite plugin — there is no separate `nitro build` step — so the new
      `NitroBuilder` reuses the project's own `vite.config.*`/`stars.config#vite` the same way `build.tool: 'vite'` does,
      and adds a generated server entry on top: it imports the entry's default export (the `Client` instance, already
      `load()`ed rather than `listen()`ed) and calls `client.fetch(request)`, in the plain
      `{ fetch(Request): Promise<Response> }` shape Nitro's own server entry convention expects. `stars build` now
      produces `.output/` laid out for the configured `experimental.nitro.preset` (`node-server` by default, deployable
      to anything Nitro targets — `cloudflare-module`, `aws-lambda`, `vercel`, `netlify`, `bun`, `deno-deploy`, and more)
      instead of a `node:http` process; `stars dev` rebuilds and restarts on every change, the same as the other build
      tools. Install `nitro` (and `vite`) as a dev dependency to use it. The now-implemented `EXPERIMENT_UNAVAILABLE`
      diagnostic code is removed from `cliDiagnostics`/`CliDiagnosticCode`.
    - `@wolfstar/cli`: `NitroBuilder` also turns on Vite's native `resolve.tsconfigPaths` (see
      https://nitro.build/examples/import-alias), and `stars prepare`'s generated `.stars/tsconfig.json` now emits the
      same `~`/`@`/`~~`/`@@` aliases `build.tool: 'tsdown'` already gets whenever `experimental.enableNitro` is on — a
      project's own `tsconfig.json#paths`/package.json `imports` just work under Nitro too, without a
      `vite-tsconfig-paths` plugin. Thanks [@RedStar071](https://github.com/RedStar071)!

- [#205](https://github.com/wolfstar-project/stars-components/pull/205) [`18eda16`](https://github.com/wolfstar-project/stars-components/commit/18eda168cd486c24913feddd83f132b4f84739bb) - Replaced the hand-rolled `ConfigError` (`@wolfstar/http-framework/config`) and `CliError` (`@wolfstar/cli`) error
  classes with [`nostics`](https://github.com/vercel-labs/nostics) `Diagnostic`s: stable, typed diagnostic codes with a
  `why`, an actionable `fix`, and a docs link, instead of ad hoc `code`/`hint`/`path`/`file` fields.

    - `@wolfstar/http-framework/config` no longer exports `ConfigError`/`ConfigErrorOptions`. Every `stars.config.*`
      validation and load failure is now built from `configDiagnostics` (also exported) and thrown as a `nostics`
      `Diagnostic` — catch it with `instanceof Diagnostic` (from `nostics`) instead of `instanceof ConfigError`. The
      option path that used to live on `.path` is folded into the diagnostic's message; the configuration file that used
      to live on `.file` is now in `.sources`.
    - `@wolfstar/cli` no longer exports `CliError`/`CliErrorOptions`. Its own errors are now built from the new
      `cliDiagnostics` catalog (also exported) and are `Diagnostic` instances too. `formatError` renders a `Diagnostic`
      with `nostics`' own ANSI formatter; `exitCodeOf` maps `stars.config.*` diagnostic codes to exit code `2` and
      `BUILD_FAILED` to `3`, the same as before.

    `ExitCode`, `exitCodeOf` and `formatError` keep their existing exports and behaviour for every other case (an
    unexpected error still renders as a crash report, a non-`Error` value still stringifies). Thanks [@RedStar071](https://github.com/RedStar071)!

## 4.0.2

### Patch Changes

- [#180](https://github.com/wolfstar-project/stars-components/pull/180) [`a33c03d`](https://github.com/wolfstar-project/stars-components/commit/a33c03d42b0380fcf9841a58e66aa3ad0fa5b4bb) - fix(deps): update dependency unimport to v7 Thanks [@renovate](https://github.com/apps/renovate)!

## 4.0.1

### Patch Changes

- [#178](https://github.com/wolfstar-project/stars-components/pull/178) [`6d63859`](https://github.com/wolfstar-project/stars-components/commit/6d63859d5eede5367868daa8e9ab89a739407de1) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 4.0.0

### Major Changes

- [#182](https://github.com/wolfstar-project/stars-components/pull/182) [`93544d5`](https://github.com/wolfstar-project/stars-components/commit/93544d53776cb46aa3126996435388a80834335b) - Make the Stars workflow convention-first: compatibility version 4 is now the default, `stars dev` forces development mode, `src/locales` is copied and watched automatically, and environment files are discovered under both `src/` and the project root.

    The interactive dev UI now supports `t` to open or close a public quick tunnel without configuring `dev.tunnel`. Thanks [@RedStar071](https://github.com/RedStar071)!

### Patch Changes

- [#182](https://github.com/wolfstar-project/stars-components/pull/182) [`93544d5`](https://github.com/wolfstar-project/stars-components/commit/93544d53776cb46aa3126996435388a80834335b) - Replace direct `console` calls with `@wolfstar/logger` for structured, leveled logging (HMR events, command router warnings). Thanks [@RedStar071](https://github.com/RedStar071)!

## 3.6.0

### Minor Changes

- [#168](https://github.com/wolfstar-project/stars-components/pull/168) [`b516cad`](https://github.com/wolfstar-project/stars-components/commit/b516cadec4faef9e77b9a4af6d41016a6a4225a6) - feat: align the stars dev terminal UI with Nuxt's pinned panel and folded logs

    The tsdown builder now leaves dependencies external with `deps.neverBundle`, removing the deprecated option and
    keeping shared dependencies external for dynamically loaded pieces. Its entry list, target and output-size table
    are suppressed; warnings and errors remain available in the log browser and log file.

    The bottom-aligned panel displays an animated Stars wordmark, aligned URLs, actual build-phase progress and elapsed
    time, then readiness timing and diagnostic counts. `dev.banner` accepts custom text/lines or `false` to hide the
    wordmark. Log, help and session-info views use the alternate screen and restore the panel when closed. Logs support
    search, source/level filters, selection, copying, and jumping to the last error with context. Stack frames are dimmed
    and no longer counted as separate errors; Node warnings are classified as warnings rather than errors.

    Rebuild state and duration now reset on Rolldown's per-build hook, including recovery from a failed build. Reduced
    motion preserves the elapsed clock, and redirected input, dumb terminals and small panes get a safe plain fallback. Thanks [@RedStar071](https://github.com/RedStar071)!

### Patch Changes

- [#172](https://github.com/wolfstar-project/stars-components/pull/172) [`4f27ebe`](https://github.com/wolfstar-project/stars-components/commit/4f27ebe7861216c88699b4987b11e1d4327c4e80) - fix(deps): update dependency chokidar to v5 Thanks [@renovate](https://github.com/apps/renovate)!

## 3.5.0

### Minor Changes

- [#164](https://github.com/wolfstar-project/stars-components/pull/164) [`05fca34`](https://github.com/wolfstar-project/stars-components/commit/05fca3434124f40a41f9af5dc4e6d083f570acc0) - feat(config): configure the `tsdown` build from `stars.config`

    The `tsdown` block is now the project's build configuration rather than a bag of options merged into a separate
    `tsdown.config.ts`, and it is typed with the options a bot actually reaches for (`entry`, `format`, `unbundle`,
    `plugins`, `alias`, `define`, `deps`, `hooks`, …) instead of `Record<string, unknown>`. What `stars.config` already
    says — the entry's directory, `build.outDir`, `build.tsconfig`, the extension `build.output` implies — fills in the
    rest, so most projects need nothing in it at all.

    `build.tsconfig` is now resolved for `tsdown` builds too, not only `tsc` ones (`src/tsconfig.json`, else
    `tsconfig.json`): `tsdown` alone looks only next to the project root, so a bot keeping its sources' tsconfig in
    `src/` — the layout the scaffold and the examples use — silently built without its paths and target.

    `build.configFile` on the resolved configuration reports which file the build tool is configured from
    (`tsdown.config.*`, `package.json#tsdown`, `vite.config.*`), or `null` when `stars.config` is the only one.

    Two options are also validated against the build tool they belong to: a non-empty `tsdown` block with another tool
    raises `TSDOWN_OPTIONS_REQUIRE_TSDOWN`, and `vite` likewise raises `VITE_OPTIONS_REQUIRE_VITE`. A project that only
    declares `tsdown: {}` now resolves `build.tool: 'auto'` to `tsdown`, the way depending on it already did. Thanks [@RedStar071](https://github.com/RedStar071)!

- [#164](https://github.com/wolfstar-project/stars-components/pull/164) [`05fca34`](https://github.com/wolfstar-project/stars-components/commit/05fca3434124f40a41f9af5dc4e6d083f570acc0) - feat(config): add `future.compatibilityVersion`, with auto imports on from 4

    `future` carries the defaults of the next major, the way Nuxt's own `future.compatibilityVersion` does: a project
    opts into them one major early, and they become the default when that major ships. Where `experimental` guards work
    that is still landing, everything in `future` is already decided.

    `future: { compatibilityVersion: 4 }` changes three things:

    - Auto imports are **on** with the `tsdown` build tool, and `stars` wires the `autoImports()` plugin into the build
      itself — until now the default said `true` but nothing injected the transform unless the project's own
      `tsdown.config.ts` did. At `3` they stay off unless asked for, so the promise matches what the build does.
    - `tsdown` is configured from `stars.config` alone. A `tsdown.config.*` (or a `package.json#tsdown` field) raises
      `TSDOWN_CONFIG_FILE_UNSUPPORTED` naming the file, rather than being silently ignored and quietly dropping the
      plugins it declares.
    - `build.tool: 'auto'` resolves to `tsdown` for any TypeScript entry, without looking for a `tsdown.config.*` or a
      `tsdown` dependency first. `tsc` stays available as an explicit choice.

    `3` is the default and keeps today's behaviour, including loading a `tsdown.config.*` and merging the `tsdown` block
    over it. An unknown version raises `INVALID_COMPATIBILITY_VERSION`. Thanks [@RedStar071](https://github.com/RedStar071)!

## 3.4.0

### Minor Changes

- [#159](https://github.com/wolfstar-project/stars-components/pull/159) [`214a6aa`](https://github.com/wolfstar-project/stars-components/commit/214a6aa40aa1925baa149924612c499d9bffba50) - Add a built-in logger to the core. `container.logger` is now always available and defaults to a minimal `Logger` that writes to the console, filtered by `LogLevel`. The new `ILogger` interface is the extension point: a plugin can set `options.logger.instance` from a `preGenericsInitialization` hook to replace the built-in implementation, and `new Client({ logger: { level: LogLevel.Debug } })` tunes the default one. The framework internals (HMR and the command router) now log through `container.logger` instead of `console`. Thanks [@RedStar071](https://github.com/RedStar071)!

- [#158](https://github.com/wolfstar-project/stars-components/pull/158) [`f513392`](https://github.com/wolfstar-project/stars-components/commit/f51339281ad17ae83ef779a4fe97d4502551f59c) - Round out the `stars dev` loop with the pieces a Discord bot needs while developing:

    - `dev.typecheck` runs a type checker next to the bot and reports type errors on the dev UI's own `tsc` channel,
      without blocking builds or restarts — the type safety `tsdown` builds skip. `dev.typecheck.checker` selects
      `tsc`, `golar` (`golar tsc`) or `tsz`, and defaults to `auto`: `golar` when the project depends on it, `tsc`
      otherwise. `tsc` and `golar` watch the project themselves; `tsz`, which has no watch mode, is re-run after
      every build.
    - `dev.tunnel` exposes the bot's interactions endpoint publicly, either through a `cloudflared` quick tunnel
      (`true`) or an https URL you already serve (a string), so Discord can reach it. `dev.tunnel.updateEndpoint`
      writes that URL to the Discord application's `interactions_endpoint_url` and is opt-in.
    - `dev.logFile` (default `.stars/dev.log`) mirrors a dev session's logs to disk, so a run can be read back after
      the terminal UI is gone.
    - `stars commands` lists and cleans the application commands Discord has deployed (`--guild`, `--name`, `--yes`,
      `--json`), which is how renamed or removed commands get cleared.
    - `stars info` now reports the auto imports and the new `dev` options too.
    - The interactive `stars dev` UI is now an [Ink](https://github.com/vadimdemedes/ink) (React) application: the
      same keys and layout, rebuilt as components, with the terminal's alternate screen handled by Ink itself.
      `@wolfstar/cli` therefore requires Node 22 or newer (Ink's own requirement); plain mode is unchanged and still
      takes over on non-interactive output, in CI and with `--no-tui`.
    - `stars commands clean` without `--name`/`--yes` now runs an interactive wizard: a checklist of the deployed
      commands, then a confirmation, instead of an all-or-nothing prompt. Thanks [@RedStar071](https://github.com/RedStar071)!

- [#158](https://github.com/wolfstar-project/stars-components/pull/158) [`f513392`](https://github.com/wolfstar-project/stars-components/commit/f51339281ad17ae83ef779a4fe97d4502551f59c) - feat: add typed project configuration and the `stars` CLI

    Mirroring how Nuxt splits `nuxt.config`/`defineNuxtConfig` (owned by the `nuxt` framework) from `nuxi` (a separate CLI
    that calls into it), the typed `stars.config.{ts,mts,cts,js,mjs,cjs}` schema and loader are owned by
    `@wolfstar/http-framework` (`@wolfstar/http-framework/config`: `defineConfig`, `loadStarsConfig`, `ConfigError`), not
    by the CLI — any tool can resolve a project's configuration without depending on `@wolfstar/cli`. The config module
    has no side effects; importing it (or a `stars.config.ts` that imports it) never starts the bot. Configuration is
    discovered from the working directory or passed with `--config`, paths are resolved from the file, every option has a
    default, and invalid options raise a `ConfigError` with a stable code, the offending option path, the file, and an
    actionable hint.

    `@wolfstar/cli` ships the `stars` binary that consumes it: `dev`, `build`, `info`, `codegen`.

    - `stars dev` builds through the project's `tsdown` or `tsc` (or plain-watches JavaScript projects), starts the bot and
      restarts it after every successful build. `dev.url` needs no configuration: it is detected from `HTTP_PORT`
      (env var, `.env.local`/`.env`, or `dev.env`) or `3000`, the way Vite's and Nuxt's dev servers do, and `localhost` is
      swapped for `127.0.0.1` at runtime if that is what is actually reachable. On a terminal it renders an interactive UI
      (lifecycle, uptime, restart reason, build state, URL/health, filtered logs, `r` restart, `c` clear, `h`/`?` help,
      `q` quit); `--no-tui`, `STARS_TUI=plain`, CI and redirected output switch to plain line output. Both modes honour
      `NO_COLOR`, reduced motion, and stop the bot cleanly on `SIGINT`/`SIGTERM` with consistent exit codes. `ConfigError`s
      from the framework are reported with exit code `2`.
    - `stars build` runs the build tool once (exit code `3` on failure).
    - `stars info [--json]` prints the resolved configuration and environment.
    - `stars codegen [--check] [--json]` runs the i18next type generation.

    `stars --help` and `stars --version` never load the configuration machinery, so they stay fast. Thanks [@RedStar071](https://github.com/RedStar071)!

- [#158](https://github.com/wolfstar-project/stars-components/pull/158) [`f513392`](https://github.com/wolfstar-project/stars-components/commit/f51339281ad17ae83ef779a4fe97d4502551f59c) - Add an `experimental` block to `stars.config.*`, in the shape Nuxt's own `experimental` config has: opt-in
  booleans, all `false` by default, each documented with what it changes and what it still needs.

    - `experimental.enableVite` lets a project build through its own `vite` instead of `tsdown` — `build.tool` accepts
      `'vite'` only with the flag on, and `'auto'` only then detects a `vite.config.*` (so a `vite.config.*` that
      belongs to something else in the repository never takes the bot's build over).
    - `experimental.enableExternalVite` leaves the build to the project: `stars dev` starts no build of its own, it
      watches what the external one writes and restarts the bot, keeping restarts, health, the tunnel, type checking
      and the panel working.
    - `experimental.enableNitro` is declared but not implemented yet: it needs the framework's Fetch adapter, so
      `stars dev`/`stars build` refuse it with an actionable error instead of silently ignoring it.

    `stars info` reports which flags are on. Thanks [@RedStar071](https://github.com/RedStar071)!

## 3.3.0

### Minor Changes

- [#157](https://github.com/wolfstar-project/stars-components/pull/157) [`6364824`](https://github.com/wolfstar-project/stars-components/commit/63648244c6b422f43fb4a237936beea077c8f0ad) - feat: add an `Events` enum for the client event names

    Every event emitted by the `Client` is now also available as a member of the new `Events` enum, mirroring discord.js'
    `Events`, so `client.on(Events.CommandError, ...)` can be used instead of the `'commandError'` string literal. The
    enum members hold the same names the client has always emitted, so existing string literals keep working and can be
    mixed with the enum freely. The library itself now emits through the enum, and the new `ClientEventName` type aliases
    `keyof ClientEvents` for typing event names. Thanks [@RedStar071](https://github.com/RedStar071)!

- [#155](https://github.com/wolfstar-project/stars-components/pull/155) [`ce9496a`](https://github.com/wolfstar-project/stars-components/commit/ce9496a7aced1200d3b4b322d6a336e5a60debb3) - feat: add Hot Module Reloading as a core feature

    `Client` now accepts an `hmr` option that starts a `HotModuleReloader` at the end of `Client#load()`. The reloader
    watches every path registered in every store and loads, reloads, and unloads pieces in place as their files are
    created, changed, and deleted, without restarting the process. It accepts all of chokidar's options plus `enabled`
    (default `true`) and `silent` (default `false`), is exposed as `client.hmr`, can be used standalone, and reports every
    operation through the new `hmrStart`, `hmrStop`, `hmrPiecesLoaded`, `hmrPieceReloaded`, `hmrPieceUnloaded`, and
    `hmrError` client events.

    Unloading a command now also deletes its entry from the `ApplicationCommandRegistry`, so reloading a command no longer
    leaves the entry of the previous class behind, which would push the command to Discord twice. Thanks [@RedStar071](https://github.com/RedStar071)!

## 3.2.1

### Patch Changes

- [#151](https://github.com/wolfstar-project/stars-components/pull/151) [`e32aea1`](https://github.com/wolfstar-project/stars-components/commit/e32aea17e3b2bd29fdfeacd4efe169ed901ff5c8) - build: replace tsc with golar as typechecker, bump typescript to 7.0.2

    `typecheck` scripts now run `golar tsc` instead of `tsc` directly. This is a dev-tooling-only change with no effect on published output. Thanks [@RedStar071](https://github.com/RedStar071)!

## 3.2.0

### Minor Changes

- [#131](https://github.com/wolfstar-project/stars-components/pull/131) [`f7b31cc`](https://github.com/wolfstar-project/stars-components/commit/f7b31cc0eb5f9a284e64590e28eadbf470e88f64) - Add a set of utility decorators, modelled after `@sapphire/decorators` and adapted to HTTP-only Discord interactions.

    `ApplyOptions` configures any `Piece` without writing a constructor. `RequiresGuildContext` and `RequiresDMContext` gate a method by interaction context. `RequiresUserPermissions` and `RequiresClientPermissions` check `member.permissions` and `app_permissions`, throwing a `MissingPermissionsError` — which the client emits as `commandError` — when the check fails. `Enumerable` and `EnumerableMethod` control property visibility, and `createClassDecorator`, `createMethodDecorator`, `createProxy`, and `createFunctionPrecondition` are exported for building your own.

    The existing `Register*` decorators and `RestrictGuildIds` are now built on those same primitives. `createClassDecorator` and `createMethodDecorator` return the decorator with the signature they were given rather than widening it to `ClassDecorator` / `MethodDecorator`, so those decorators keep rejecting a target that is not a `Command`. Thanks [@RedStar071](https://github.com/RedStar071)!

- [#132](https://github.com/wolfstar-project/stars-components/pull/132) [`2504cd7`](https://github.com/wolfstar-project/stars-components/commit/2504cd7b42b470f9146ff6c27d6e8da20e6c3ac8) - feat: add Sapphire-style error types

    Adds a `UserError` base class along with `ArgumentError`, `PreconditionError`, and an `Identifiers` enum, all modelled after `@sapphire/framework`'s error hierarchy but adapted to the HTTP framework (interaction options instead of message arguments, precondition names instead of `Precondition` pieces).

    `ChatInputRouterError` now extends `UserError`, so it exposes `identifier` and `context` in addition to its existing `key`, `command`, `group`, `subcommand`, and `path` properties, and it is now exported from the package root together with the new errors. Thanks [@RedStar071](https://github.com/RedStar071)!

## 3.1.4

### Patch Changes

- [#126](https://github.com/wolfstar-project/stars-components/pull/126) [`abf7f77`](https://github.com/wolfstar-project/stars-components/commit/abf7f77462ae91c9840a08e273899e4027f2253a) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 3.1.3

### Patch Changes

- [#102](https://github.com/wolfstar-project/stars-components/pull/102) [`2d38bab`](https://github.com/wolfstar-project/stars-components/commit/2d38bab7745fb898809cd65de3337b9bcf42d976) - fix(deps): update all non-major dependencies Thanks [@renovate](https://github.com/apps/renovate)!

## 3.1.2

### Patch Changes

- [#107](https://github.com/wolfstar-project/stars-components/pull/107) [`dd057a9`](https://github.com/wolfstar-project/stars-components/commit/dd057a9096cbbaa0d80a69de6b4f10a838cdfadf) - Restore npm provenance attestation on publish for all packages Thanks [@RedStar071](https://github.com/RedStar071)!

## 3.1.1

### Patch Changes

- [#93](https://github.com/wolfstar-project/stars-components/pull/93) [`adce4cb`](https://github.com/wolfstar-project/stars-components/commit/adce4cb983e7f60d23bbd6d13f66adba4e2a08f5) - chore: upgrade tsdown to 0.22.14 and migrate `deps.skipNodeModulesBundle` to `deps.neverBundle` Thanks [@RedStar071](https://github.com/RedStar071)!

## 3.1.0

### Minor Changes

- [#85](https://github.com/wolfstar-project/stars-components/pull/85) [`69dd6c8`](https://github.com/wolfstar-project/stars-components/commit/69dd6c87775b0725b50bfd518f54f4138cc07139) - Add an optional `Command#registerApplicationCommands(registry)` instance method, mirroring `@sapphire/framework`'s `ApplicationCommandRegistry` API, so chat input, subcommand, subcommand group, and context menu commands can be registered imperatively instead of via TypeScript decorators. This also makes the framework usable from plain JavaScript, where TS decorators aren't available. Thanks [@RedStar071](https://github.com/RedStar071)!

## 3.0.0

### Major Changes

- [#65](https://github.com/wolfstar-project/stars-components/pull/65) [`2d15b7d`](https://github.com/wolfstar-project/stars-components/commit/2d15b7d480b402a7334c01bb0116f0b73960ed8c) - Add a Sapphire-style plugin system. Plugins extend the new `Plugin` base class and define static lifecycle hooks (`preGenericsInitialization`, `preInitialization`, `postInitialization`, `preLoad`, `postListen`) which are registered through `Client.use(plugin)` and run across the `Client` constructor, `load()`, and `listen()`. A `pluginLoaded` event is emitted as each hook runs.

## 2.3.1

### Patch Changes

- [#59](https://github.com/wolfstar-project/stars-components/pull/59) [`b9be51e`](https://github.com/wolfstar-project/stars-components/commit/b9be51ef038beaa1169cf43e4507b1ad2f3ad9db) - Add provenance attestation to publishConfig for all packages

## 2.3.0

### Minor Changes

- [#43](https://github.com/wolfstar-project/stars-components/pull/43) [`b567a26`](https://github.com/wolfstar-project/stars-components/commit/b567a26073285c2852b8e5b1221a0de24d0c63c9) - introduce dedicated library for testing for http-framework

### Patch Changes

- [#43](https://github.com/wolfstar-project/stars-components/pull/43) [`b567a26`](https://github.com/wolfstar-project/stars-components/commit/b567a26073285c2852b8e5b1221a0de24d0c63c9) - feat: add @wolfstar/http-framework-test-utils package
