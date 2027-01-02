<div align="center">
  <picture>
    <img src="https://cdn.wolfstar.rocks/assets/stars-components/wordmark.webp" alt="Stars Components" width="440" />
  </picture>

# @wolfstar/http-framework

**The HTTP-only Discord bot framework powering the Star Network.**

[![version](https://npmx.dev/api/registry/badge/version/@wolfstar/http-framework)](https://npmx.dev/package/@wolfstar/http-framework)
[![downloads](https://npmx.dev/api/registry/badge/downloads/@wolfstar/http-framework)](https://npmx.dev/package/@wolfstar/http-framework)
[![license](https://img.shields.io/github/license/wolfstar-project/stars-components?style=flat-square&color=informational)](https://github.com/wolfstar-project/stars-components/blob/main/LICENSE)

</div>

## Description

A powerful HTTP framework for building your Discord bots, powered by [`node:http`], [`@discordjs/rest`], and [`@sapphire/pieces`].

## Features

- Support for reloading and unloading commands
- Built-in Hot Module Reloading for every store
- Built-in logger, extendable by plugins
- Support for attachment responses
- Seamless integration with low-level libraries
- Thin wrapper on top of raw data for maximum performance

## Usage

This library can handle both HTTP interactions and registering commands both globally and per guild using an integrated design powered by decorators.

### Command

The Command is a piece that runs for all chat input and context menu interactions, including auto-complete (since this one is sort of part of the former). Registering the commands happens with decorators:

```typescript
import { Command, RegisterCommand } from '@wolfstar/http-framework';

@RegisterCommand((builder) =>
	builder //
		.setName('ping')
		.setDescription('Runs a network connection test with me')
)
export class UserCommand extends Command {
	public override chatInputRun(interaction: Command.ChatInputInteraction) {
		return interaction.sendMessage({ content: 'Pong!' });
	}
}
```

You can also register subcommands via decorators:

```typescript
import { Command, RegisterCommand, RegisterSubcommand } from '@wolfstar/http-framework';

@RegisterCommand((builder) =>
	builder //
		.setName('math')
		.setDescription('Does some maths.')
)
export class UserCommand extends Command {
	@RegisterSubcommand(buildSubcommandBuilders('add', 'Adds the first number to the second number'))
	public add(interaction: Command.ChatInputInteraction, { first, second }: Args) {
		return interaction.sendMessage({
			content: `The result is: ${first + second}`
		});
	}

	@RegisterSubcommand(buildSubcommandBuilders('subtract', 'Subtracts the second number from the first number'))
	public subtract(interaction: Command.ChatInputInteraction, { first, second }: Args) {
		return interaction.sendMessage({
			content: `The result is: ${first - second}`
		});
	}
}

function buildSubcommandBuilders(name: string, description: string) {
	return new SlashCommandSubcommandBuilder() //
		.setName(name)
		.setDescription(description)
		.addNumberOption((builder) =>
			builder //
				.setName('first')
				.setDescription('The first number.')
				.setRequired(true)
		)
		.addNumberOption((builder) =>
			builder //
				.setName('second')
				.setDescription('The second number.')
				.setRequired(true)
		);
}

interface Args {
	first: number;
	second: number;
}
```

Instead of a hand-written `Args`, let `stars codegen` type the options from the builder (`codegen: { commands: true }` in
`stars.config`, see [`stars codegen`](../cli#stars-codegen)). It writes a `CommandOptionsRegistry` entry per command path,
and `Command.OptionsOf` reads it, so a renamed option, a flipped `required` or a changed type no longer compiles:

```typescript
@RegisterSubcommand(buildSubcommandBuilders('add', 'Adds the first number to the second number'))
public add(interaction: Command.ChatInputInteraction, { first, second }: Command.OptionsOf<'math add'>) {
	return interaction.sendMessage({ content: `The result is: ${first + second}` });
}
```

### Registering commands without decorators

If you don't want to rely on TS decorators (for example, when writing plain JavaScript, or [`@sapphire/framework`]-style
codebases), you can instead override the `registerApplicationCommands` method, which receives a per-command registry
with the same capabilities as the decorators above:

```typescript
import { Command } from '@wolfstar/http-framework';

export class UserCommand extends Command {
	registerApplicationCommands(registry) {
		registry.registerChatInputCommand((builder) =>
			builder //
				.setName('ping')
				.setDescription('Runs a network connection test with me')
		);
	}

	chatInputRun(interaction) {
		return interaction.sendMessage({ content: 'Pong!' });
	}
}
```

Subcommands, subcommand groups, context menu commands, and guild restriction are all available on the registry:

```typescript
import { Command } from '@wolfstar/http-framework';

export class UserCommand extends Command {
	registerApplicationCommands(registry) {
		registry
			.registerChatInputCommand((builder) => builder.setName('math').setDescription('Does some maths.'))
			.registerSubcommand((builder) => buildSubcommandBuilders(builder, 'add', 'Adds the first number to the second number'), 'add')
			.registerSubcommand(
				(builder) => buildSubcommandBuilders(builder, 'subtract', 'Subtracts the second number from the first number'),
				'subtract'
			);
	}

	add(interaction, { first, second }) {
		return interaction.sendMessage({ content: `The result is: ${first + second}` });
	}

	subtract(interaction, { first, second }) {
		return interaction.sendMessage({ content: `The result is: ${first - second}` });
	}
}
```

> **Note**: this is an alternative to the decorators, not a replacement — both approaches share the same underlying
> registry and can be mixed across different commands in the same project.

### Utility decorators

The utility decorators for configuring pieces and gating methods — `ApplyOptions`, `RequiresGuildContext`,
`RequiresDMContext`, `RequiresUserPermissions`, `RequiresClientPermissions`, `Enumerable`, `EnumerableMethod`, and the
`createClassDecorator`/`createMethodDecorator`/`createProxy`/`createFunctionPrecondition` primitives — live in their own
package, [`@wolfstar/decorators`](https://npmx.dev/package/@wolfstar/decorators), the same way `@sapphire/framework`
pairs with `@sapphire/decorators`:

```typescript
import { ApplyOptions, RequiresGuildContext } from '@wolfstar/decorators';
import { Command, RegisterCommand } from '@wolfstar/http-framework';

@ApplyOptions<Command.Options>({ name: 'kick' })
@RegisterCommand({ name: 'kick', description: 'Kicks a member' })
export class UserCommand extends Command {
	@RequiresGuildContext()
	public override chatInputRun(interaction: Command.ChatInputInteraction) {
		return interaction.reply({ content: `Hello from ${interaction.guildId}!` });
	}
}
```

### Client

The `Client` class contains the HTTP server, powered by [`node:http`], it also registers a handler that processes whether or not the HTTP request comes from Discord and processes the information accordingly, handling the heavyweight in the background.

```typescript
import { Client } from '@wolfstar/http-framework';

const client = new Client({
	discordToken: process.env.DISCORD_TOKEN,
	discordPublicKey: process.env.DISCORD_PUBLIC_KEY
});

// Load all the commands and message component handlers:
await client.load();

// Start up the HTTP server;
await client.listen({ port: 3000 });
```

`Client#fetch` is the Web `Request`/`Response` counterpart of `listen()` — the same signature verification, routing
and replies, without binding a port. Use it to serve interactions from anything that speaks Fetch instead of
`node:http` (Nitro, a Worker, `Bun.serve`, `Deno.serve`, Vite's own dev middleware):

```typescript
export default {
	fetch: (request: Request) => client.fetch(request, { postPath: '/interactions' })
};
```

The response is returned as soon as the command replies or defers, and the command goes on, as under `listen()`. A Worker
ends the work of a request with its response, so give `fetch` its `waitUntil`. Nitro and srvx set it on the request, where
`fetch` finds it:

```typescript
export default {
	fetch: (request: Request, env: unknown, ctx: ExecutionContext) =>
		client.fetch(request, { postPath: '/interactions', waitUntil: (promise) => ctx.waitUntil(promise) })
};
```

`fetch` binds no port, so it does not run what `listen()` runs once its server listens. Call `await client.afterListen()`
once at start: it runs the `postListen` hooks of the plugins (the API server of `@wolfstar/plugin-api`, the broker
consumer, the scheduled tasks) and the `commands.register: 'on-start'` registration. A second call waits for the first.

With `nitro` in `stars.config` (`@wolfstar/cli`) none of this is needed: the entry stays the one written for
`node:http`. The generated Nitro server entry registers a listen host (`ListenHostKey`) before the project's entry runs,
so `client.listen()` binds no port. It hands the client, its `postPath`, its port and its address to the host, then runs
`afterListen()`, and Nitro serves every request through `client.fetch(request)`. Nitro listens on that port and address
unless `NITRO_PORT`/`PORT` and `NITRO_HOST`/`HOST` say otherwise. An entry that default-exports the loaded client
instead of calling `listen()` still works. `client.server` is not set under a listen host, since Nitro owns the server.

#### Several applications in one process

By default every `Client` writes the global `container`: `container.client`, `container.rest`, the stores and the
application command registry belong to the last client created. To serve several Discord applications from one
process, give each one `isolated: true`. An isolated client gets a container of its own (`client.container`), which
inherits from the global one and holds that client's REST instance and token, logger, stores and registry:

- Its pieces are separate. Load them into the client itself, with a directory per application or with
  `client.container.stores.loadPiece(...)`. Two applications can define commands with the same name.
- Its interactions reply, follow up and fetch with its own token (`interaction.client`, `interaction.rest`).
- `client.registry` pushes and synchronizes only the commands loaded into that client, under its own application ID.
- Inside a piece, `this.container` is the client's container. Read it instead of the imported `container`, which still
  holds the default client.
- `client.destroy()` stops the client and unloads its pieces. The other clients keep working.

`ClientManager` routes each path to one client. Each client checks the signature with its own public key, so a request
signed for one application and sent to another application's path gets `401`:

```typescript
import { Client, ClientManager } from '@wolfstar/http-framework';

const alpha = new Client({ isolated: true, discordToken: process.env.ALPHA_TOKEN, discordPublicKey: process.env.ALPHA_KEY });
const beta = new Client({ isolated: true, discordToken: process.env.BETA_TOKEN, discordPublicKey: process.env.BETA_KEY });
await alpha.load({ baseUserDirectory: new URL('alpha/', import.meta.url) });
await beta.load({ baseUserDirectory: new URL('beta/', import.meta.url) });

const manager = new ClientManager({ routes: { '/alpha': alpha, '/beta': beta } });
await manager.listen({ port: 3000 }); // or `export default { fetch: (request) => manager.fetch(request) }`
```

`manager.set(path, client)` replaces one application's client and destroys the old one. `manager.remove(path)` stops
routing a path and destroys its client. The routes are static: there is no discovery of applications, and Gateway
sharding across applications is not covered. Like `Client#fetch`, the manager does not run `postListen` hooks nor the
`commands.register: 'on-start'` registration, so call `client.afterListen()` for each client after loading it.
Plugins registered with `Client.use` run for every client; use `ClientOptions.plugins` for one client, and read the
`client` a hook receives instead of `container`.

### Logger

The framework ships a minimal logger, available as `container.logger` (and as `client.logger`) as soon as
`@wolfstar/http-framework` is imported. It writes to the matching `console` method and filters entries by
`LogLevel`, which defaults to `LogLevel.Info`:

```typescript
import { container, Client, LogLevel } from '@wolfstar/http-framework';

const client = new Client({ logger: { level: LogLevel.Debug } });

container.logger.info('Ready');
container.logger.debug('Interaction received', interaction.id);
```

The built-in implementation is intentionally bare: it has no timestamps, colours, or transports. Those belong to a
logger plugin, which replaces it by assigning an `ILogger` to `options.logger.instance` from a
`preGenericsInitialization` hook:

```typescript
import { Plugin, preGenericsInitialization, type ClientOptions } from '@wolfstar/http-framework';

export class LoggerPlugin extends Plugin {
	public static [preGenericsInitialization](options: ClientOptions): void {
		options.logger ??= {};
		options.logger.instance = new MyLogger(options.logger);
	}
}
```

Because the plugin only has to satisfy the `ILogger` interface, the rest of the framework — including Hot Module
Reloading and the command router — keeps logging through `container.logger` without any change.

### Client events

The `Client` extends an event emitter typed by the `ClientEvents` interface. Every event name is also available as a
member of the `Events` enum, which is the recommended way to reference them, as the plain strings remain valid:

```typescript
import { Events } from '@wolfstar/http-framework';

client.on(Events.CommandError, (error, context) => {
	console.error(`Failed to run ${context.command.name}`, error);
});
```

| Enum member                            | Event name                      | Arguments                                     |
| -------------------------------------- | ------------------------------- | --------------------------------------------- |
| `Events.Error`                         | `error`                         | `error: unknown`                              |
| `Events.PluginLoaded`                  | `pluginLoaded`                  | `hook: PluginHook, name: string \| undefined` |
| `Events.CommandNameMissing`            | `commandNameMissing`            | `interaction, response`                       |
| `Events.CommandNameUnknown`            | `commandNameUnknown`            | `interaction, response`                       |
| `Events.CommandMethodUnknown`          | `commandMethodUnknown`          | `context`                                     |
| `Events.PreChatInputCommandRun`        | `preChatInputCommandRun`        | `context`                                     |
| `Events.PreContextMenuCommandRun`      | `preContextMenuCommandRun`      | `context`                                     |
| `Events.ChatInputCommandAccepted`      | `chatInputCommandAccepted`      | `context`                                     |
| `Events.ContextMenuCommandAccepted`    | `contextMenuCommandAccepted`    | `context`                                     |
| `Events.CommandRun`                    | `commandRun`                    | `context`                                     |
| `Events.CommandSuccess`                | `commandSuccess`                | `context, value: unknown`                     |
| `Events.CommandError`                  | `commandError`                  | `error: unknown, context`                     |
| `Events.ChatInputCommandDenied`        | `chatInputCommandDenied`        | `error: UserError, context`                   |
| `Events.ContextMenuCommandDenied`      | `contextMenuCommandDenied`      | `error: UserError, context`                   |
| `Events.CommandFinish`                 | `commandFinish`                 | `context`                                     |
| `Events.AutocompleteAccepted`          | `autocompleteAccepted`          | `context`                                     |
| `Events.AutocompleteRun`               | `autocompleteRun`               | `context`                                     |
| `Events.AutocompleteSuccess`           | `autocompleteSuccess`           | `context, value: unknown`                     |
| `Events.AutocompleteError`             | `autocompleteError`             | `error: unknown, context`                     |
| `Events.AutocompleteDenied`            | `autocompleteDenied`            | `error: UserError, context`                   |
| `Events.AutocompleteFinish`            | `autocompleteFinish`            | `context`                                     |
| `Events.InteractionHandlerNameInvalid` | `interactionHandlerNameInvalid` | `interaction, response`                       |
| `Events.InteractionHandlerNameUnknown` | `interactionHandlerNameUnknown` | `interaction, response`                       |
| `Events.InteractionHandlerAccepted`    | `interactionHandlerAccepted`    | `context`                                     |
| `Events.InteractionHandlerRun`         | `interactionHandlerRun`         | `context`                                     |
| `Events.InteractionHandlerSuccess`     | `interactionHandlerSuccess`     | `context, value: unknown`                     |
| `Events.InteractionHandlerError`       | `interactionHandlerError`       | `error: unknown, context`                     |
| `Events.InteractionHandlerDenied`      | `interactionHandlerDenied`      | `error: UserError, context`                   |
| `Events.InteractionHandlerFinish`      | `interactionHandlerFinish`      | `context`                                     |

The Hot Module Reloading events are listed in [their own section](#hot-module-reloading).

#### Expected errors: `*Denied` events

When a command, an autocomplete handler, or an interaction handler throws a `UserError` (or a subclass such as
`PreconditionError` and `ArgumentError`), the failure is an expected one, meant to be shown to the user. The client emits
it as `chatInputCommandDenied` or `contextMenuCommandDenied` (commands, by the type of the command), `autocompleteDenied`,
or `interactionHandlerDenied` instead of `commandError`, `autocompleteError`, or `interactionHandlerError`. Anything that
is not a `UserError` keeps going to the `*Error` events, so a listener that reports bugs, such as the Sentry one of
`@wolfstar/shared-http-pieces`, no longer sees the expected ones.

```typescript
import { Events, Listener, type ClientEventCommandContext, type UserError } from '@wolfstar/http-framework';

export class UserListener extends Listener {
	public constructor(context: Listener.LoaderContext) {
		super(context, { event: Events.ChatInputCommandDenied });
	}

	public run(error: UserError, context: ClientEventCommandContext) {
		this.container.logger.info(`${context.command.name} denied: ${error.identifier}`);
	}
}
```

The check is `isUserError(error)`, exported for the same use: it accepts `instanceof UserError`, and also an `Error` with a
string `identifier` and a `context` property, since a bundle that inlines the framework has its own `UserError` class.
The `error` event and the HTTP response are not affected: both behave as for any other thrown error.

> [!WARNING]
> Before 6.3.0 a thrown `UserError` was emitted as `commandError` (or `autocompleteError` / `interactionHandlerError`).
> A listener on those events that handles `UserError` or `PreconditionError` has to move to the `*Denied` events.

#### Preconditions

A precondition is a check that runs before a chat input or context menu command does, before the autocomplete of a
command, and before an interaction handler. When it denies the interaction, the method is not run and the error is
emitted as `chatInputCommandDenied`, `contextMenuCommandDenied`, `autocompleteDenied` or `interactionHandlerDenied`, the
same events as a `UserError` the command throws.

The events of a command are, in order: `preChatInputCommandRun` (or `preContextMenuCommandRun`), the preconditions, then
`chatInputCommandAccepted` (or `contextMenuCommandAccepted`) and `commandRun`, or the `*Denied` event, then
`commandSuccess` or `commandError`, and `commandFinish`. An autocomplete and an interaction handler emit
`autocompleteAccepted` and `interactionHandlerAccepted` right before `autocompleteRun` and `interactionHandlerRun`.
`commandRun` is no longer emitted for a command that was denied.

A precondition is a piece: a class that extends `Precondition`, in the `preconditions` directory, loaded into the
`preconditions` store. It implements `chatInputRun` and/or `contextMenuRun`, and answers with `this.ok()` or
`this.error(...)`, which builds a `PreconditionError` for the piece.

```typescript
import { Precondition } from '@wolfstar/http-framework';

export class UserPrecondition extends Precondition {
	public override chatInputRun(interaction: Precondition.ChatInputInteraction) {
		return interaction.user.id === process.env.OWNER_ID ? this.ok() : this.error({ message: 'Only the owner can use this command.' });
	}
}
```

A command lists the preconditions it needs by name, in the `preconditions` option. An entry is the name, the name with a
`context` that the piece receives as its last argument, or a function for a check that does not need a piece of its own.
They run in the order listed and the first denial stops the rest.

```typescript
import { err, ok } from '@sapphire/result';
import { Command, PreconditionError, type PreconditionFunction } from '@wolfstar/http-framework';

const NotOnMonday: PreconditionFunction = () => (new Date().getDay() === 1 ? err(new PreconditionError({ precondition: 'NotOnMonday' })) : ok());

export class UserCommand extends Command {
	public constructor(context: Command.LoaderContext, options: Command.Options) {
		super(context, { ...options, preconditions: ['UserPrecondition', { name: 'Role', context: { roleId: '737141877803057244' } }, NotOnMonday] });
	}
}
```

An entry can also be an array. The list of a command is an `AND`: every entry has to pass. An array nested in it is an
`OR`: one entry has to pass, and when none does, the last error is the denial. An array nested in that is an `AND` again,
and so on, so the following is `Connect && (Moderator || (DJ && SongAuthor))`:

```typescript
super(context, { ...options, preconditions: ['Connect', ['Moderator', ['DJ', 'SongAuthor']]] });
```

The entries run one after the other and stop as soon as the result is known. To start all of them at once, write the list
as `{ entries, mode: PreconditionRunMode.Parallel }`; the arrays nested in it inherit the mode, every entry is run, and
the denial is the first error in order for an `AND` and the last one for an `OR`.

A precondition with a `position` is global: it runs for every command, in ascending order of `position`, before the ones
of the command. A piece can also implement `autocompleteRun` and `interactionHandlerRun`, and an interaction handler has
the same `preconditions` option as a command.

```typescript
import { Precondition } from '@wolfstar/http-framework';

export class UserPrecondition extends Precondition {
	public constructor(context: Precondition.LoaderContext) {
		super(context, { position: 10 });
	}

	// ...
}
```

An entry that does not apply to an autocomplete or an interaction handler is left out of the result of its array, so it
cannot make an `OR` pass.

A piece that has no method for the chat input or context menu command it is asked to check denies it with
`Identifiers.PreconditionMissingChatInputHandler` or `Identifiers.PreconditionMissingContextMenuHandler`. For an
autocomplete or an interaction handler a piece with no `autocompleteRun` or `interactionHandlerRun` is skipped instead,
global ones included, so a check written for the commands does not deny their autocomplete or the buttons of the bot, and
the functions of a command are not run for its autocomplete. A name that is not in the store denies with
`Identifiers.PreconditionUnavailable`. A precondition that throws is handled like a command that throws: a `UserError`
goes to the `*Denied` events, anything else to `commandError`.

This follows the preconditions of `@sapphire/framework`, except for the message flow, which has no use over HTTP, the
built-in checks (`Cooldown`, `NSFW`, `GuildOnly`, ...), and the typed registry of precondition names. The checks for
autocomplete and interaction handlers, and their `Accepted` events, are not in Sapphire. The permission decorators of
`@wolfstar/decorators` keep working as before.

Listeners declared as pieces can use the enum too:

```typescript
import { ApplyOptions } from '@wolfstar/decorators';
import { Events, Listener } from '@wolfstar/http-framework';

@ApplyOptions<Listener.Options>({ event: Events.CommandError })
export class UserListener extends Listener {
	public run(error: unknown, context: ClientEventCommandContext) {
		console.error(`Failed to run ${context.command.name}`, error);
	}
}
```

### Typed interaction accessors

The interaction wrappers expose the resolved payload, so a handler does not walk `interaction.data` by hand. The raw `data`
and the response methods are unchanged.

| Interaction                                 | Accessors                                                                                                     |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Any                                         | `inGuild()` and `inDM()` narrow `guildId`, `guildLocale`, `member` and `user` to what the context guarantees. |
| Any message component                       | `customId`, `message`; `isMenuActionItem()` narrows to an overflow menu item.                                 |
| `ChatInputCommandInteraction`               | `options`: the resolved options, with `subCommand` and `subCommandGroup`.                                     |
| `AutocompleteInteraction`                   | `options` (with `focused`, the name of the option being typed) and `focused`, the option itself.              |
| `UserContextMenuCommandInteraction`         | `targetId`, `targetUser`, `targetMember` (`null` outside a guild).                                            |
| `MessageContextMenuCommandInteraction`      | `targetId`, `targetMessage`.                                                                                  |
| User, role, channel and mentionable selects | `resolved`, plus `users`, `roles`, `channels` and `mentionables` paired with the selected IDs.                |
| `ModalSubmitInteraction`                    | `fields`, to read a submitted field by its custom ID.                                                         |

```typescript
if (interaction.inGuild()) {
	// `member` is not optional here, and `user` is the member's user.
	console.log(interaction.member.user.id === interaction.user.id);
}

// In a modal submit handler:
const reason = interaction.fields.getTextInput('reason');
const roles = interaction.fields.getSelectedRoles('roles');
```

`options` builds a new object on every access, so read it once when you need several values. The `fields` getters come from
`ModalInteractionOptionResolver` in `@wolfstar/discord-utilities` and throw when a custom ID is missing or belongs to a
component of another type. The select getters also throw when the payload has no `resolved` data, for example
`getSelectedMembers` in a DM. Radio and checkbox groups have no typed getter, use `fields.get(customId)` for them.

### Overflow menu items

A click on a `Default` or `Danger` item of an overflow menu (Components V2) reaches the interaction handler named by the
item's `custom_id`, like a button click, as a `MessageComponentMenuActionItemInteraction`. A `Link` item opens its URL;
Discord sends no interaction for it. Discord marks overflow menus as a preview feature, so the payload can still change.

```typescript
public override run(interaction: InteractionHandler.Interaction, content: unknown) {
	if (!interaction.isMenuActionItem()) return;
	return interaction.update({ components: [], flags: MessageFlags.IsComponentsV2 });
}
```

### Hot Module Reloading

`@wolfstar/http-framework` ships with Hot Module Reloading (HMR) as a core feature, no plugin required. When enabled,
every path registered in every store is watched, and pieces are loaded, reloaded, and unloaded in place as their files
are created, changed, and deleted, without restarting the process.

```typescript
import { Client } from '@wolfstar/http-framework';

const client = new Client({
	discordToken: process.env.DISCORD_TOKEN,
	discordPublicKey: process.env.DISCORD_PUBLIC_KEY,
	// Development only, do not enable this in production:
	hmr: { enabled: process.env.NODE_ENV !== 'production' }
});

// `load` starts the reloader once the stores have been loaded:
await client.load();
```

The `hmr` option accepts [all of chokidar's options], plus:

| Option    | Default | Description                                                                                |
| --------- | ------- | ------------------------------------------------------------------------------------------ |
| `enabled` | `true`  | Whether HMR is started. Omitting the `hmr` option entirely also leaves the reloader unset. |
| `silent`  | `false` | Whether the reloader refrains from writing to the console. Events are always emitted.      |

The reloader is exposed as `client.hmr`, which is `null` when HMR is disabled, and can be stopped at any time:

```typescript
await client.hmr?.stop();
```

It can also be used standalone, without a `Client`, as long as the stores are registered in the container:

```typescript
import { HotModuleReloader } from '@wolfstar/http-framework';

const reloader = await new HotModuleReloader({ silent: true }).start();
```

The client emits an event for every operation, which is useful to react to changes, for example to push the updated
application commands to Discord while developing:

```typescript
client.on(Events.HmrPieceReloaded, async (piece) => {
	if (piece.store.name === 'commands') {
		await client.registry.pushGlobalCommandsInGuild(process.env.DEVELOPMENT_GUILD_ID);
	}
});
```

| Enum member               | Event              | Arguments               | Description                                          |
| ------------------------- | ------------------ | ----------------------- | ---------------------------------------------------- |
| `Events.HmrStart`         | `hmrStart`         | `paths: string[]`       | The reloader started watching the given store paths. |
| `Events.HmrStop`          | `hmrStop`          | —                       | The reloader stopped and closed all of its watchers. |
| `Events.HmrPiecesLoaded`  | `hmrPiecesLoaded`  | `pieces: Piece[], path` | A new file was created and its pieces were loaded.   |
| `Events.HmrPieceReloaded` | `hmrPieceReloaded` | `piece: Piece, path`    | An existing file changed and its piece was reloaded. |
| `Events.HmrPieceUnloaded` | `hmrPieceUnloaded` | `piece: Piece, path`    | A file was deleted and its piece was unloaded.       |
| `Events.HmrError`         | `hmrError`         | `error: unknown, path`  | An operation failed; saving the file again retries.  |

> **Note**: unloading a command also removes its entry from the `ApplicationCommandRegistry`, so a reloaded command is
> registered exactly once. HMR does not push the updated commands to Discord on its own, subscribe to the events above
> if you want that behaviour.

### Project configuration (`stars.config.*`)

The typed project configuration consumed by the [`stars` CLI](../cli) — the `defineConfig` helper and the config
loader — lives in [`@wolfstar/schema`](../schema), a small package shared by `@wolfstar/http-framework`
and `@wolfstar/cli` so neither depends on the other's runtime. `@wolfstar/http-framework` re-exports its public
surface unchanged as `@wolfstar/http-framework/config`, so any tool can resolve a project's configuration without
pulling in `@wolfstar/cli` — most projects should keep importing it from here rather than depending on
`@wolfstar/schema` directly.

The package also exposes `@wolfstar/http-framework/schema`, forwarding the shared schema's types and loader,
like Nuxt's `nuxt/schema`. Both facades preserve the same exports and function identities; existing `/config`
imports remain supported. Tooling can read the package metadata through `@wolfstar/http-framework/package.json`.

```typescript
import type { StarsConfig, ResolvedStarsConfig } from '@wolfstar/http-framework/schema';
```

Installing `@wolfstar/http-framework` also gives a project the `stars` binary (it depends on `@wolfstar/cli` and
exposes it as `stars`, the way `nuxt` exposes `nuxi`'s binary), so a project needs no separate `@wolfstar/cli`
install to run `stars dev`/`stars build`.

```typescript
// stars.config.ts
import { defineConfig } from '@wolfstar/http-framework/config';

export default defineConfig({});
```

`@wolfstar/http-framework/config` has no side effects — importing it (or a `stars.config.ts` that imports it) never
starts the bot. `loadStarsConfig` discovers `stars.config.{ts,mts,cts,js,mjs,cjs}` from a directory, applies defaults,
validates every option and resolves all paths to absolute ones.

`dev.url`, the URL `stars dev` shows and health-checks the bot on, needs no configuration either: it is detected the
way Vite's and Nuxt's dev servers are, from `HTTP_PORT` (env var, `src/.env*`/`.env*`, or `dev.env`) or `3000`, and
`localhost` is swapped for `127.0.0.1` at runtime if that is what is actually reachable. Set `dev.url` explicitly only
to override it, e.g. for a LAN address: `dev: { url: 'http://192.168.1.5:3000' }`.

`dev.banner` replaces the default Stars wordmark in the interactive CLI. Use a string or an array of lines, for
example `dev: { banner: ['★ STARYL', 'Twitch notifications'] }`, or `false` to hide it. Up to four lines fit the
compact panel (`dev.layout: 'panel'`); the dashboard, which is what a roomy terminal gets, shows the project's name
instead. Application logs and standalone banners go to the log stream, not over the dev UI.

`dev` also carries optional overrides for the dev loop. Press `t` in the TUI to toggle a quick tunnel without any
configuration:

```typescript
export default defineConfig({
	dev: {
		// A type checker next to the bot, reported on the dev UI's `types` channel. Never blocks a build.
		// `checker` is 'tsc' | 'golar' | 'tsz' | 'auto' (default: golar when installed, tsc otherwise).
		typecheck: { checker: 'golar' },
		// A cloudflared quick tunnel so Discord can reach the interactions endpoint, or an https URL you serve.
		// `{ provider: 'ngrok', domain: 'bot.ngrok.app' }` uses ngrok instead (needs `@ngrok/ngrok` and NGROK_AUTHTOKEN).
		tunnel: true,
		// Where the session's logs are mirrored, so a run can be read after the terminal UI is gone.
		logFile: '.stars/dev.log',
		// 'auto' (default): the full-screen dashboard on a terminal of at least 90x20, the compact panel otherwise.
		layout: 'auto',
		// `false` leaves the mouse to the terminal: the dashboard's sidebar is clickable and the wheel scrolls the logs.
		mouse: true,
		// What the dev UI shows at start; `dir` adds one log file per run next to `logFile`, keeping the last `keep`.
		logs: { channels: ['bot', 'commands', 'interactions'], levels: ['error', 'warn', 'info'], dir: 'logs', keep: 10 },
		// When the bot's application commands change: 'prompt' (default) asks before redeploying, 'auto', or 'off'.
		commands: { refresh: 'prompt' },
		// `false` restarts the bot on every change, even when the bot hot reloads its pieces (`hmr` on the Client).
		hmr: true
	}
});
```

With the `hmr` option of the `Client` enabled, a change that only touches pieces is left to the bot: `stars dev` does
not restart it, and the `hmr` channel of the dev UI shows what was reloaded. The channels that report what happens
inside the bot (`hmr`, `commands`, `interactions`, `http`, `lifecycle`) are fed by the bot itself, see
[`stars dev`](../cli#stars-dev).

`tunnel.updateEndpoint` writes the public URL to the Discord application's `interactions_endpoint_url`; it is opt-in
because it edits a live application, and needs `DISCORD_TOKEN` in the environment or the project's `.env`.

### The build (`tsdown`)

`tsdown` is the bundler `stars build` and `stars dev` use, and it is configured from `stars.config` itself. A base
project configures nothing at all — this is a complete build:

```typescript
export default defineConfig({});
```

The defaults are the configuration a bot would otherwise write out by hand:

| Option                     | Default                                                        | Why                                                                         |
| -------------------------- | -------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `entry`                    | every source file next to `entry`, minus `*.test.*`/`*.spec.*` | pieces are found by the stores, not imported by the entry                   |
| `unbundle`                 | `true`                                                         | keeps `dist/commands/…` loadable one file at a time at runtime              |
| `format` / `platform`      | `'esm'` / `'node'`                                             | what the framework and `node dist/…` expect                                 |
| `outDir` / `outExtensions` | `build.outDir` / the extension of `build.output`               | so `stars dev`, `package.json#main` and `node dist/…` agree                 |
| `tsconfig`                 | `build.tsconfig` (`src/tsconfig.json`, else `tsconfig.json`)   | `tsdown` alone looks only next to the root, missing the `src/` layout       |
| `sourcemap` / `treeshake`  | `true`                                                         | a deployed bot needs readable stack traces                                  |
| `minify`                   | `false`                                                        | nothing is shipped over a wire, so bytes buy nothing here                   |
| `deps.neverBundle`         | `true`                                                         | dependencies stay in `node_modules` instead of being copied into `dist`     |
| `alias`                    | `~`/`@` → the entry's directory, `~~`/`@@` → the project root  | the prefixes Nuxt gives every project                                       |
| `dts`                      | `false`                                                        | nothing consumes a bot's `dist/`; set `tsdown: { dts: true }` if yours does |

#### Aliases

The four prefixes Nuxt gives every project work out of the box, pointing at the same two places its own do:

```typescript
import { Greeting } from '~/lib/greeting'; // and '@/lib/greeting' — the entry's directory
import pkg from '~~/package.json'; // and '@@/package.json' — the project root
```

The build resolves them on its own; TypeScript needs the matching `paths` (the scaffold writes them, and
`examples/basic` shows them):

```jsonc
{
	"compilerOptions": {
		"paths": {
			"~/*": ["./src/*"],
			"@/*": ["./src/*"],
			"~~/*": ["./*"],
			"@@/*": ["./*"]
		}
	}
}
```

A project's own `tsdown.alias` is added to these rather than replacing them, and a target written as a relative path
(`'./src/lib'`) is resolved against the project root, the way every other path in `stars.config` is — a module id
(`'preact/compat'`) is left alone.

So the block is for what the defaults cannot know — an extra alias, declaration output, or a target. Conventional
`src/locales` assets are copied to `dist/locales` automatically by the CLI:

```typescript
export default defineConfig({
	tsdown: { alias: { '#shared': './src/shared' }, dts: true }
});
```

Anything in `tsdown` wins over the defaults, and `plugins` are appended rather than replaced.

With `future.compatibilityVersion: 3` (end-of-life legacy mode) a `tsdown.config.*` in the project root is still
loaded and `tsdown` is merged over it, so a project can move its options across one at a time. From `4` on the block is
the whole configuration, and a leftover `tsdown.config.*` is reported instead of being silently ignored.

`vite: {}` works the same way for `build.tool: 'vite'` (see [experimental flags](#experimental-flags)): it is merged
into the project's own `vite.config.*`, the way `vite: {}` in a Nuxt config is.

### Compatibility version

`future.compatibilityVersion` selects the build-default generation. Version 6 is the default; versions 5 and 4 remain
supported. Version 3 is **end-of-life**: it still works for projects that have a standalone `tsdown.config.*`, but
every command prints a `COMPATIBILITY_VERSION_EOL` warning, and it is removed in the next major.

```typescript
export default defineConfig({
	future: {
		compatibilityVersion: 4
	}
});
```

| Version       | What it changes                                                                                                                                          |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `3` (EOL)     | Legacy behaviour: a `tsdown.config.*` drives the build, auto imports off unless asked for                                                                |
| `4`           | `tsdown` configured from `stars.config` alone, auto imports on and wired in, `'auto'` picks `tsdown` for TypeScript; [`env`](#environment-env) is opt-in |
| `5`           | Everything in `4`, plus [`env`](#environment-env) registered automatically when the project depends on `@wolfstar/env-utilities`                         |
| `6` (default) | Everything in `5`, plus the generated TypeScript configuration split in two: `.stars/tsconfig.app.json` and `.stars/tsconfig.node.json`                  |

From version 4 on:

- **Auto imports are on** with the `tsdown`, Vite and Nitro builds, and the `autoImports()` plugin is wired into the build by
  `stars` itself instead of by the project's own configuration file — the framework's exports and the project's
  `src/lib/**`, `src/utils/**` are usable without an `import` statement, the same way Nuxt's own are.
- **`tsdown` is configured from `stars.config` alone.** A `tsdown.config.*` (or a `package.json#tsdown` field) raises
  `TSDOWN_CONFIG_FILE_UNSUPPORTED`, because a build that quietly dropped the plugins such a file declares would be
  far harder to diagnose than an error naming it.
- **`build.tool: 'auto'` resolves to `tsdown`** for any TypeScript entry, rather than looking for a `tsdown.config.*`
  or a `tsdown` dependency first. `tsc` stays available as an explicit choice.

Version 5 adds one thing: **the environment is registered for you.** `stars` calls `setup()` from
`@wolfstar/env-utilities` before any module of the bot runs, so the bot no longer loads its `.env*` files by hand.

`stars info` prints the version in effect, and any warning about it.

### Environment (`env`)

`env` mirrors the options of `setup()` from `@wolfstar/env-utilities`. `stars` writes them into the built entry and
calls `setup()` with them as the entry's very first import — before `@wolfstar/plugin-*` registrations and the bot's
own modules, all of which may read `process.env` as soon as they load.

```typescript
export default defineConfig({
	env: { prefix: 'BOT_', loader: 'varlock' }
});
```

| Option     | Type                              | Default                   |
| ---------- | --------------------------------- | ------------------------- |
| `enabled`  | `boolean`                         | see below                 |
| `path`     | `string`                          | `src/.env*`, then `.env*` |
| `env`      | `string`                          | `NODE_ENV`                |
| `prefix`   | `string`                          | none                      |
| `loader`   | `'node' \| 'dotenv' \| 'varlock'` | detected                  |
| `debug`    | `boolean`                         | `false`                   |
| `encoding` | `string`                          | `'utf8'`                  |

- `env: false` turns the registration off; `env: true` turns it on with the defaults. Any option at all is an opt-in
  as well, which requires `@wolfstar/env-utilities` in the project's dependencies (`ENV_REQUIRES_ENV_UTILITIES`).
- Without an `env` block it is on from compatibility version 5, when the project depends on
  `@wolfstar/env-utilities`, and off with `nitro` — serverless presets have no `.env` files to load.
- Only the serializable options are mirrored: they end up in the build output as JSON. `path` stays relative and is
  resolved against the bot's working directory at runtime, so the output does not depend on the machine that built it.
- tsdown, Vite and Nitro builds register it through the entry transform. `build.tool: 'tsc'` and `'none'` never pass
  through it: `stars dev` preloads it with `node --import`, but in production such a bot loads its environment itself
  (or runs with `node --import @wolfstar/env-utilities/setup`). The projects `@wolfstar/create-http-framework`
  generates for them set `env: false` and keep calling `setup()` in `src/lib/setup`.
- `stars dev` reads `HTTP_PORT` for the default `dev.url` from the same `path`/`env` files, after `env:options`. With
  `loader: 'varlock'` it reads it, and the tunnel's Discord credentials, from `varlock load` in the project instead —
  run the way the bot loads it, without `env.env`, which varlock ignores.

### Hooks

`hooks` registers lifecycle hooks of the `stars` CLI, run with [`hookable`](https://github.com/unjs/hookable) the way
Nuxt's own `hooks` are. Each hook is keyed by its full name or nested under its namespace, as a function or an array
of functions:

```typescript
export default defineConfig({
	hooks: {
		'env:options'(options) {
			if (process.env.CI) options.path = '.env.ci';
		},
		build: {
			done(outcome) {
				if (!outcome.ok) console.error(outcome.message);
			}
		}
	}
});
```

| Hook                | Arguments           | Runs                                                                     |
| ------------------- | ------------------- | ------------------------------------------------------------------------ |
| `config:resolved`   | `config`            | after `stars.config` is loaded and validated, in every command           |
| `env:options`       | `options`, `config` | before `env` is written into the build; mutate `options` to change it    |
| `prepare:before`    | `config`            | before `.stars/` is generated                                            |
| `prepare:done`      | `config`, `result`  | after `.stars/` is generated                                             |
| `builder:created`   | `builder`, `config` | once the builder for `build.tool` exists, before it builds               |
| `tsdown:options`    | `options`, `config` | before `tsdown.build()`; mutate `options` to change the build            |
| `nitro:config`      | `options`, `config` | before Nitro is created, for each build; mutate `options` to change it   |
| `nitro:init`        | `nitro`, `config`   | once Nitro exists, with its preset and output resolved, before it builds |
| `vite:extendConfig` | `options`, `config` | before a Vite or Nitro build; mutate `options` to change it              |
| `build:before`      | `config`            | before each build (every rebuild in `stars dev`)                         |
| `build:done`        | `outcome`, `config` | after each build, successful or not (`outcome.ok`)                       |
| `dev:start`         | `config`            | once `stars dev` is watching                                             |
| `dev:restart`       | `reason`, `config`  | before `stars dev` (re)starts the bot                                    |
| `dev:close`         | `config`            | when `stars dev` shuts down                                              |

Hooks run in the CLI process, never in the bot — `env:options` is how a hook changes what the bot receives. An unknown
hook name fails with `UNKNOWN_HOOK` rather than registering a hook that never runs. In `stars dev` a hook that throws
is logged and the watcher keeps going; in `stars build` it fails the build.

`stars build` and `stars dev` run them in the same order: `config:resolved` → `env:options` → `builder:created` →
`prepare:before` → `prepare:done`, then `build:before` → `build:done` for each build. `stars dev` adds `dev:start` once
it is watching, `dev:restart` before each (re)start of the bot, and `dev:close` on shutdown. `stars build` awaits every
hook. In `stars dev` the builder drives rebuilds on its own: `build:before` starts when it reports a build, without
delaying it, while `build:done`, `dev:restart` and `dev:close` run one after another — a slow `build:done` settles before
the restart it triggered, and before shutdown. `build:done` gets the final outcome, including a failure to copy
`src/locales`.

### Experimental flags

`experimental` is the same kind of block Nuxt's own `experimental` is: opt-in booleans, all `false` by default, each
guarding work that is still landing.

```typescript
export default defineConfig({
	entry: 'src/main.ts',
	// `build.tool: 'vite'` is only accepted with `enableVite`, and `'auto'` only then detects a vite.config.*
	build: { tool: 'vite' },
	experimental: {
		// Vite as the build tool and the HTTP server, in place of tsdown plus the framework's node:http listener.
		enableVite: true,
		// The project runs Vite itself: `stars dev` only watches the output and restarts the bot.
		enableExternalVite: false,
		// Build and serve through Nitro (itself a Vite plugin) instead of node:http, deployable to any of its
		// presets. The top-level `nitro` turns it on by itself, and is where its options go.
		enableNitro: false
	}
});
```

The resolved configuration is also available programmatically:

```typescript
import { loadStarsConfig } from '@wolfstar/http-framework/config';

const config = await loadStarsConfig({ cwd: process.cwd() });
console.log(config.entry, config.build.output);
```

`loadStarsConfig` only validates what the schema owns. A top-level key that is not built in is kept as `config.moduleOptions` (it may be the options of a module, `meta.configKey`), not rejected, so a misspelled key is reported by the `stars` commands once the modules are set up, not by `loadStarsConfig`. A tool that loads the configuration on its own and wants that check calls `assertModuleOptionsClaimed(config, claimedKeys)` from `@wolfstar/schema` (also exported by `@wolfstar/http-framework/config`) with the `meta.configKey`s of the modules it installed, or `[]` when it installs none.

Invalid options raise a `ConfigError` with a stable `code`, the offending option `path`, the `file` it came from, and
an actionable `hint`. See the [`@wolfstar/cli` README](../cli#configuration) for the full option reference and how the
`stars` commands (`dev`, `build`, `info`, `codegen`, `prepare`, `commands`) use it.

### ApplicationCommandRegistry

The `ApplicationCommandRegistry` is `@wolfstar/http-framework`'s centralized registry and uses [`@discordjs/rest`] to register them in Discord.

Registration is off by default. Enable it in the **Client options** to synchronize commands after `listen()` has
finished its `postListen` hooks:

```typescript
const client = new Client({
	commands: {
		register: 'on-start',
		onConflict: 'overwrite',
		removeUnknown: false
	}
});
await client.load();
await client.listen({ port: 3000 });
```

`on-start` always compares the deployed definitions first and writes only differences. It creates missing commands,
updates changed commands, and logs the result (`Commands: 33 up to date` or counts of created, updated and removed
commands). An API failure produces a warning and leaves the HTTP server running. Unknown remote commands are kept;
set `removeUnknown: true` only when this bot owns every command in the selected scopes. Removing or renaming a local
command therefore leaves its previous remote definition in place unless that option is enabled.

`onConflict: 'log'` reports proposed changes without writing. `'ignore'` skips synchronization and logs entirely.
Without `guildIds`, global commands go to the global scope and guild-restricted commands to their respective guilds.
With `guildIds: ['123']`, only those guilds are synchronized, each receiving the global commands plus commands
restricted to that guild. Global-only fields such as `contexts` and `integration_types` are excluded from guild writes.
Empty `guildIds` uses the default global and restricted-guild scopes. Guilds with no current restricted commands are
not discovered or cleaned automatically; pass their IDs explicitly or use the CLI's manual cleanup.

For sharder/broker deployments, **enable registration on one process only**. The framework does not take a distributed
lock or infer which plugin worker is primary. Use an asynchronous or synchronous `when` predicate, for example:

```typescript
commands: { register: 'on-start', when: () => shard.id === 0 }
```

Concurrent `registry.sync()` calls in one process share the running operation and its options. Across separate replicas,
choose a single registrar yourself. The `stars commands deploy|diff|clean|list` commands remain available for manual
operations and CI. Automatic registration is skipped in the CLI's `STARS_COMMANDS_DUMP=1` mode.

For fetch/Nitro bots that do not call `listen()`, synchronize explicitly after loading all pieces:

```typescript
await client.load();
const result = await client.registry.sync({ onConflict: 'overwrite', when: () => isRegistrar });
```

Manual `sync()` attempts every scope, logs partial results, then rejects with an `AggregateError` if any scope
failed, so the caller can retry or fail startup. Each error identifies the scope and retains the original failure
as its `cause`. It returns
`{ created, updated, removed, unchanged }`; with `'log'`, change counts describe proposed changes.
`fetchDeployed(guildId?)` reads deployed commands with full localization dictionaries. The comparison handles
Discord's response defaults and removal of options, localizations, or member permissions; omitted app-dependent
`contexts` and `integration_types` accept the deployed defaults. Configure those explicitly to change them.

This option belongs to `Client`, not to `stars.config`; exposing it through a CLI module is a follow-up.

```typescript
// For manual bulk registration, after loading commands on a Client with automatic registration off:

// Register all global commands:
await client.registry.pushGlobalCommands();

// Register all the guild-restricted commands:
await client.registry.pushGuildRestrictedCommands();
```

However, if you want to use the registry without the client, you can do so:

```typescript
import { applicationCommandRegistry } from '@wolfstar/http-framework';
import { REST } from '@discordjs/rest';

applicationCommandRegistry.setup({
	rest: new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN),
	clientId: process.env.DISCORD_CLIENT_ID
});

// Load all the commands:
await applicationCommandRegistry.loadCommands();

// Register all global commands:
await applicationCommandRegistry.pushGlobalCommands();

// Register all the guild-restricted commands:
await applicationCommandRegistry.pushGuildRestrictedCommands();
```

> **Note**: calling `applicationCommandRegistry.setup()` is not needed if you are using the `Client` class because it is
> already called automatically for you.

[all of chokidar's options]: https://github.com/paulmillr/chokidar#api
[`node:http`]: https://nodejs.org/api/http.html
[`@discordjs/rest`]: https://www.npmjs.com/package/@discordjs/rest
[`@sapphire/pieces`]: https://www.npmjs.com/package/@sapphire/pieces
[`@sapphire/framework`]: https://sapphirejs.dev/docs/Guide/commands/application-commands/application-command-registry/
