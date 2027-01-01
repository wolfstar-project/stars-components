import { REST, type RESTOptions } from '@discordjs/rest';
import { container, type Container } from '@sapphire/pieces';
import { isNullishOrEmpty } from '@sapphire/utilities';
import { AsyncEventEmitter } from '@vladfrangu/async_event_emitter';
import { InteractionType, type APIInteraction, type APIPrimaryEntryPointCommandInteraction } from 'discord-api-types/v10';
import { createServer, type IncomingMessage, type Server, type ServerOptions, type ServerResponse } from 'node:http';
import type { ListenOptions as NetListenOptions } from 'node:net';
import { Events, type MappedClientEvents } from './ClientEvents.js';
import { HttpCodes } from './api/HttpCodes.js';
import { HotModuleReloader, type HMROptions } from './hmr/HotModuleReloader.js';
import type { IIdParser } from './components/IIdParser.js';
import { StringIdParser } from './components/StringIdParser.js';
import type { ApplicationCommandRegistry, RequestAuthPrefix } from './interactions/shared/ApplicationCommandRegistry.js';
import { PluginManager, toPluginEntries, type HttpFrameworkPluginHookEntry } from './plugins/PluginManager.js';
import type { Plugin } from './plugins/Plugin.js';
import type { PluginOption } from './plugins/definePlugin.js';
import { CommandStore } from './structures/CommandStore.js';
import { InteractionHandlerStore } from './structures/InteractionHandlerStore.js';
import { ListenerStore } from './structures/ListenerStore.js';
import { PreconditionStore } from './structures/PreconditionStore.js';
import { PluginHook } from './types/Enums.js';
import { ErrorMessages, Payloads } from './utils/constants.js';
import { createIsolatedContainer } from './utils/isolation.js';
import { FetchServerResponse, toIncomingMessage } from './utils/fetch-bridge.js';
import { getBundledPieces, registerBundledPieces } from './utils/bundled-pieces.js';
import { getListenHost } from './utils/listen-host.js';
import { LogLevel, type ILogger } from './utils/logger/ILogger.js';
import { Logger } from './utils/logger/Logger.js';
import { makeKey, verifyBody, type Key } from './utils/security.js';
import { getSafeTextBody } from './utils/streams.js';

container.stores.register(new CommandStore());
container.stores.register(new InteractionHandlerStore());
container.stores.register(new ListenerStore());
container.stores.register(new PreconditionStore());
container.logger ??= new Logger();

export class Client extends AsyncEventEmitter<MappedClientEvents> {
	public server!: Server;

	/**
	 * The Hot Module Reloader, set by {@link Client#load} when {@link ClientOptions.hmr} is enabled, and `null`
	 * otherwise.
	 *
	 * @since 3.3.0
	 */
	public hmr: HotModuleReloader | null = null;

	/**
	 * The logger the client and the framework internals write to. It defaults to a {@link Logger} writing to the
	 * console, and can be replaced with any {@link ILogger} through {@link ClientLoggerOptions.instance}, which is
	 * how a logger plugin swaps the built-in implementation for a richer one.
	 *
	 * @since 3.4.0
	 */
	public readonly logger: ILogger;

	/**
	 * The container this client reads and writes: the global `container` by default, or, when
	 * {@link ClientOptions.isolated} is set, a container of its own that inherits from the global one and holds this
	 * client's `client`, `rest`, `logger`, `stores` and `applicationCommandRegistry`.
	 *
	 * @since 7.1.0
	 */
	public readonly container: Container;

	public readonly id: string;
	public readonly options: ClientOptions;
	public readonly bodySizeLimit: number;
	public readonly httpReplyOnError: boolean;
	#discordPublicKey: string;
	#fetchKey: Promise<Key> | null = null;
	#afterListen: Promise<void> | null = null;
	#pluginEntries: readonly HttpFrameworkPluginHookEntry[];
	#applyDecisions = new Map<object, boolean>();

	public constructor(options: ClientOptions = {}) {
		super();

		// Persist the options without the Discord credentials: the token and public key are consumed
		// during construction (the token is handed to `container.rest`, the public key is hashed into
		// `#discordPublicKey`). Storing the sanitized copy first lets every lifecycle hook receive the
		// same credential-free options, so neither this public field nor the plugin hooks retain or
		// observe secrets for the lifetime of the client.
		this.options = { ...options, discordToken: undefined, discordPublicKey: undefined };
		this.#pluginEntries = toPluginEntries(options.plugins);
		this.container = options.isolated ? createIsolatedContainer(this, container.logger) : container;

		for (const plugin of Client.plugins.applicable(
			PluginHook.PreGenericsInitialization,
			this.options,
			this.#pluginEntries,
			this.#applyDecisions
		)) {
			plugin.run(this, this.options);
			this.emit(Events.PluginLoaded, plugin.type, plugin.name);
		}

		// Resolve the logger right after the pre-generics hooks so plugins registering an `ILogger` through
		// `options.logger.instance` are honoured, and every later hook already sees the final `container.logger`.
		this.logger = this.options.logger?.instance ?? new Logger(this.options.logger?.level ?? LogLevel.Info);
		this.container.logger = this.logger;

		for (const plugin of Client.plugins.applicable(PluginHook.PreInitialization, this.options, this.#pluginEntries, this.#applyDecisions)) {
			plugin.run(this, this.options);
			this.emit(Events.PluginLoaded, plugin.type, plugin.name);
		}

		this.bodySizeLimit = options.bodySizeLimit ?? 1024 * 1024;
		this.httpReplyOnError = options.httpReplyOnError ?? true;

		const discordPublicKey = options.discordPublicKey ?? process.env.DISCORD_PUBLIC_KEY;
		if (!discordPublicKey) throw new Error('The discordPublicKey cannot be empty');
		this.#discordPublicKey = discordPublicKey;

		this.container.rest = new REST(options.restOptions);
		const token = options.discordToken ?? process.env.DISCORD_TOKEN;
		if (!token) throw new Error('The discordToken cannot be empty');

		this.id = options.clientId ?? process.env.DISCORD_CLIENT_ID ?? Buffer.from(token.split('.')[0], 'base64').toString();

		this.container.client = this;
		this.container.rest.setToken(token);
		this.container.idParser ??= new StringIdParser();
		this.container.applicationCommandRegistry.setup({
			clientId: this.id,
			rest: this.container.rest,
			authPrefix: options.authPrefix
		});

		for (const plugin of Client.plugins.applicable(PluginHook.PostInitialization, this.options, this.#pluginEntries, this.#applyDecisions)) {
			plugin.run(this, this.options);
			this.emit(Events.PluginLoaded, plugin.type, plugin.name);
		}
	}

	/**
	 * The plugin manager, holding every registered plugin hook.
	 *
	 * @since 2.4.0
	 */
	public static readonly plugins = new PluginManager();

	/**
	 * Registers plugins onto the {@link Client}, applying all of their hooks. Accepts {@link StarsPlugin} objects
	 * (see {@link definePlugin}) and, deprecated, legacy {@link Plugin} classes.
	 *
	 * @since 2.4.0
	 * @param plugins The plugins to register.
	 */
	public static use(...plugins: (typeof Plugin | PluginOption)[]) {
		this.plugins.use(...plugins);
		return this;
	}

	/**
	 * Gets the application command registry.
	 *
	 * @since 2.0.0
	 * @returns The application command registry.
	 */
	public get registry(): ApplicationCommandRegistry {
		return this.container.applicationCommandRegistry;
	}

	/**
	 * The REST instance holding this client's token.
	 *
	 * @since 7.1.0
	 */
	public get rest(): REST {
		return this.container.rest;
	}

	/**
	 * Whether this client has a container of its own, see {@link ClientOptions.isolated}.
	 *
	 * @since 7.1.0
	 */
	public get isolated(): boolean {
		return this.container !== container;
	}

	/**
	 * Loads all the commands.
	 * @param options The load options.
	 */
	public async load(options: LoadOptions = {}) {
		for (const plugin of Client.plugins.applicable(PluginHook.PreLoad, this.options, this.#pluginEntries, this.#applyDecisions)) {
			await plugin.run(this, this.options);
			this.emit(Events.PluginLoaded, plugin.type, plugin.name);
		}

		// The pieces of the project are in the bundle when a build put them there, and its directory may not exist:
		const bundled = options.baseUserDirectory === undefined ? getBundledPieces() : null;

		// Register the user directory if not null:
		if (options.baseUserDirectory !== null && bundled === null) {
			this.container.stores.registerPath(options.baseUserDirectory);
		}
		if (bundled !== null) registerBundledPieces(this.container.stores, bundled);

		await this.container.stores.load();

		if (this.options.hmr && (this.options.hmr.enabled ?? true)) {
			this.hmr = new HotModuleReloader(this.options.hmr, this.container);
			await this.hmr.start();
		}
	}

	/**
	 * Stops this client: closes the server {@link Client#listen} opened, stops the {@link HotModuleReloader} and, for an
	 * isolated client, unloads every piece from its own stores. Other clients, and the global stores of a client that
	 * is not isolated, are left untouched.
	 *
	 * @since 7.1.0
	 */
	public async destroy(): Promise<void> {
		await this.hmr?.stop();
		this.hmr = null;

		if (this.server?.listening) {
			await new Promise<void>((resolve, reject) => this.server.close((error) => (error ? reject(error) : resolve())));
		}

		if (this.isolated) {
			await Promise.all(this.container.stores.map((store) => store.unloadAll()));
		}
	}

	/**
	 * Starts the HTTP server, listening for HTTP interactions.
	 *
	 * When a {@link ListenHost} owns the listener (the Nitro entry of `stars build` registers one), no port is bound:
	 * the client, the path and the port are handed to the host, which serves the client through {@link Client#fetch},
	 * and {@link Client#afterListen} runs as it would here. The same code runs on `node:http` and on Nitro.
	 * @param options The listen options.
	 */
	public async listen({ serverOptions, postPath, port, address, ...listenOptions }: ListenOptions) {
		const path = postPath ?? process.env.HTTP_POST_PATH ?? '/';

		// Something else owns the listener (the Nitro entry of `stars build`): hand it the client instead of binding a port.
		const host = getListenHost();
		if (host !== null) {
			await host.adopt(this, { postPath: path, ...(port === undefined ? {} : { port }), ...(address === undefined ? {} : { address }) });
			await this.afterListen();
			return;
		}

		const key = await makeKey(this.#discordPublicKey);

		this.server = createServer(serverOptions ?? {});
		this.server.on('request', (request, response) => void this.handleRawHttpMessage(request, response, path, key));

		await new Promise<void>((resolve) => this.server.listen({ ...listenOptions, port, host: address }, resolve));

		try {
			await this.afterListen();
		} catch (error) {
			// A postListen hook failed: close the server we just opened so it does not stay bound to the
			// port as an orphaned listener, then propagate the original error to the caller.
			await new Promise<void>((resolve) => this.server.close(() => resolve()));
			throw error;
		}
	}

	/**
	 * Runs what {@link Client#listen} runs once its server listens: the `postListen` hooks of the plugins, then the
	 * automatic registration of the commands (`commands.register: 'on-start'`). Call it once when something else owns
	 * the listener and hands the requests to {@link Client#fetch} (the Nitro entry of `stars build` calls it for you),
	 * or the plugins that start from that hook (an API server, a broker consumer, scheduled tasks) never start.
	 *
	 * It runs once per client: a second call, or one after {@link Client#listen}, waits for the first. A hook that throws
	 * rejects the call, and the next call runs the hooks again.
	 *
	 * @since 7.3.0
	 */
	public afterListen(): Promise<void> {
		this.#afterListen ??= this.#runAfterListen().catch((error: unknown) => {
			this.#afterListen = null;
			throw error;
		});
		return this.#afterListen;
	}

	async #runAfterListen(): Promise<void> {
		for (const plugin of Client.plugins.applicable(PluginHook.PostListen, this.options, this.#pluginEntries, this.#applyDecisions)) {
			await plugin.run(this, this.options);
			this.emit(Events.PluginLoaded, plugin.type, plugin.name);
		}
		if (this.options.commands?.register === 'on-start' && process.env.STARS_COMMANDS_DUMP !== '1') {
			try {
				await this.registry.sync(this.options.commands);
			} catch (error) {
				this.logger.warn('Commands: automatic registration failed; serving interactions with the existing commands', error);
			}
		}
	}

	/**
	 * Handles a single Web `Request`/`Response` interaction — the exact same signature verification, routing and
	 * replies `listen()`'s `node:http` server runs, `handleRawHttpMessage` called exactly the way it calls it on
	 * every request — without binding a port. This is `node:http`'s replacement whenever something else (Nitro, a
	 * Worker, `Bun.serve`) owns the actual listener instead of `Client`: build a `Request` from whatever that
	 * transport gives you and hand it here.
	 *
	 * The Discord public key given at construction is imported once and reused across every call, the same lifetime
	 * `listen()` gives its own signing key.
	 *
	 * The response is returned as soon as the handler replies, and the handler goes on: Discord waits 3 seconds for a
	 * reply, and a deferred one is edited later. See {@link FetchOptions.waitUntil}.
	 * @param request The interaction request.
	 * @param options The fetch options.
	 */
	public async fetch(request: Request, options: FetchOptions = {}): Promise<Response> {
		this.#fetchKey ??= makeKey(this.#discordPublicKey);
		const key = await this.#fetchKey;
		const path = options.postPath ?? process.env.HTTP_POST_PATH ?? '/';

		const incoming = toIncomingMessage(request);
		const outgoing = new FetchServerResponse();
		const handled = this.handleRawHttpMessage(incoming, outgoing as unknown as ServerResponse, path, key);
		await Promise.race([handled, outgoing.ended]);

		// The handler replied and may work on, as it does under `listen()`. Its errors have no response to go to anymore:
		const rest = handled.then(
			() => {},
			(error: unknown) => this.logger.error('An interaction handler failed after its reply:', error)
		);
		const waitUntil = options.waitUntil ?? (request as { waitUntil?: FetchOptions['waitUntil'] }).waitUntil?.bind(request);
		waitUntil?.(rest);

		return outgoing.toResponse();
	}

	protected async handleRawHttpMessage(request: IncomingMessage, response: ServerResponse, path: string, key: Key) {
		response.setHeader('Content-Type', 'application/json');

		if (request.url !== path) {
			response.statusCode = HttpCodes.NotFound;
			return response.end(ErrorMessages.NotFound);
		}

		if (request.method !== 'POST') {
			response.statusCode = HttpCodes.MethodNotAllowed;
			return response.end(ErrorMessages.UnsupportedHttpMethod);
		}

		const signature = request.headers['x-signature-ed25519'];
		const timestamp = request.headers['x-signature-timestamp'];

		if (isNullishOrEmpty(signature) || isNullishOrEmpty(timestamp)) {
			response.statusCode = HttpCodes.Unauthorized;
			return response.end(ErrorMessages.MissingSignatureInformation);
		}

		const result = await getSafeTextBody(request, this.bodySizeLimit);
		if (result.isErr()) {
			response.statusCode = HttpCodes.BadRequest;
			return response.end(result.unwrapErr());
		}

		const body = result.unwrap();
		const valid = await verifyBody(body, signature, timestamp, key);
		if (!valid) {
			response.statusCode = HttpCodes.Unauthorized;
			return response.end(ErrorMessages.InvalidSignature);
		}

		return this.handleHttpMessage(JSON.parse(body) as Exclude<APIInteraction, APIPrimaryEntryPointCommandInteraction>, response);
	}

	protected async handleHttpMessage(
		interaction: Exclude<APIInteraction, APIPrimaryEntryPointCommandInteraction>,
		response: ServerResponse
	): Promise<ServerResponse> {
		if (interaction.type === InteractionType.Ping) {
			response.statusCode = HttpCodes.OK;
			return response.end(Payloads.Pong);
		}

		switch (interaction.type) {
			case InteractionType.ApplicationCommand:
				return this.container.stores.get('commands').runApplicationCommand(response, interaction);
			case InteractionType.ApplicationCommandAutocomplete:
				return this.container.stores.get('commands').runApplicationCommandAutocomplete(response, interaction);
			case InteractionType.MessageComponent:
			case InteractionType.ModalSubmit:
				return this.container.stores.get('interaction-handlers').runHandler(response, interaction);
			default: {
				response.statusCode = HttpCodes.NotImplemented;
				return response.end(ErrorMessages.UnknownInteractionType);
			}
		}
	}
}

export interface ClientCommandOptions extends ApplicationCommandRegistry.SyncOptions {
	/** Register after postListen hooks. Defaults to off; on-start writes only differences. */
	register?: 'off' | 'on-start';
}

export interface ClientOptions {
	/**
	 * Opt-in startup command registration. Enable on only one process with `when` for sharder/broker workers.
	 * Bots using fetch instead of listen can call `registry.sync()` after loading their pieces.
	 */
	commands?: ClientCommandOptions;

	/**
	 * Whether this client gets a container of its own instead of the global `container`: its own REST instance and
	 * token, logger, command, interaction handler, listener and precondition stores, and application command registry.
	 * Several isolated clients can then serve different Discord applications in one process, with overlapping command
	 * names, see {@link ClientManager}.
	 *
	 * Pieces must be loaded into the client itself: give {@link LoadOptions.baseUserDirectory} a directory per client,
	 * or register them with `client.container.stores.loadPiece(...)`. Pieces and plugins should read
	 * `this.container` (or the `client` a hook receives) rather than the imported `container`, which still holds
	 * the default client.
	 *
	 * @default false
	 * @since 7.1.0
	 */
	isolated?: boolean;

	/**
	 * Plugins that apply to this client only, next to the ones registered globally with {@link Client.use}.
	 * Nested arrays are flattened and falsy entries are dropped.
	 */
	plugins?: PluginOption;

	/**
	 * The public key from Discord, available under "General Information" after opening an application from
	 * [Discord's applications](https://discord.com/developers/applications).
	 *
	 * @default process.env.DISCORD_PUBLIC_KEY
	 */
	discordPublicKey?: string;

	/**
	 * The Discord token used for authenticating requests outside of interaction responses.
	 *
	 * @default process.env.DISCORD_TOKEN
	 */
	discordToken?: string;

	/**
	 * The options to be passed to the underlying REST library.
	 */
	restOptions?: Partial<RESTOptions>;

	/**
	 * The body size limit in bytes.
	 * @default 1024 * 1024 // (1 MiB)
	 */
	bodySizeLimit?: number;

	/**
	 * Whether to reply with a 500 status code to Discord if an error occurs while processing an interaction.
	 * @default true
	 */
	httpReplyOnError?: boolean;

	/**
	 * The ID of the client.
	 *
	 * @default process.env.DISCORD_CLIENT_ID ?? Buffer.from(token.split('.')[0], 'base64').toString()
	 */
	clientId?: string;

	/**
	 * The prefix to use for authentication in REST calls.
	 * @default 'Bot'
	 * @since 2.0.0
	 */
	authPrefix?: RequestAuthPrefix;

	/**
	 * The Hot Module Reloading options. When {@link HMROptions.enabled} is `true`, {@link Client#load} starts a
	 * {@link HotModuleReloader} that watches every store path and reloads pieces as their files change.
	 *
	 * @remarks HMR is meant for development only, keep it disabled in production.
	 * @default undefined // HMR is not started
	 * @since 3.3.0
	 */
	hmr?: HMROptions;

	/**
	 * The options for {@link Client#logger}, which is also exposed as `container.logger`.
	 *
	 * @since 3.4.0
	 */
	logger?: ClientLoggerOptions;
}

export interface ClientLoggerOptions {
	/**
	 * The lowest {@link LogLevel} the built-in {@link Logger} writes. Ignored when
	 * {@link ClientLoggerOptions.instance} is set.
	 *
	 * @default LogLevel.Info
	 * @since 3.4.0
	 */
	level?: LogLevel;

	/**
	 * The {@link ILogger} to use instead of the built-in {@link Logger}. Plugins set this from a
	 * {@link PluginHook.PreGenericsInitialization} hook to extend the framework's logging.
	 *
	 * @default undefined // a new Logger is created
	 * @since 3.4.0
	 */
	instance?: ILogger;
}

export interface LoadOptions {
	/**
	 * The base user directory, if set to `null`, the library will not call {@link StoreRegistry.registerPath},
	 * meaning that you will need to manually set each folder for each store. Please read the aforementioned method's
	 * documentation for more information.
	 *
	 * When it is not set, a Nitro build of `stars build` loads the pieces it bundled instead of scanning a directory.
	 */
	baseUserDirectory?: string | null;
}

export interface ListenOptions extends Omit<NetListenOptions, 'path' | 'readableAll' | 'writableAll'> {
	/**
	 * The port at which the server will listen for requests.
	 */
	port: number;

	/**
	 * The address at which the server will be started.
	 */
	address?: string;

	/**
	 * The path the HTTP server will listen to.
	 * @default process.env.HTTP_POST_PATH ?? '/'
	 */
	postPath?: `/${string}`;

	/**
	 * The options to pass to the `createServer` function.
	 */
	serverOptions?: ServerOptions;
}

export interface FetchOptions {
	/**
	 * The path interactions are posted to.
	 * @default process.env.HTTP_POST_PATH ?? '/'
	 */
	postPath?: string;

	/**
	 * Keeps the runtime alive until a promise settles, such as the `ctx.waitUntil` of a Worker. It is given the rest of
	 * the handler once the reply is sent, so a deferred reply is still edited where the work of a request ends with its
	 * response. The `waitUntil` of the request is used by default, which Nitro and srvx set.
	 */
	waitUntil?(promise: Promise<unknown>): void;
}

export namespace Client {
	export type Options = ClientOptions;
	export type LoggerOptions = ClientLoggerOptions;
	export type CommandOptions = ClientCommandOptions;
	export type PieceLoadOptions = LoadOptions;
	export type ServerListenOptions = ListenOptions;
	export type ServerFetchOptions = FetchOptions;
}

declare module '@sapphire/pieces' {
	export interface StoreRegistryEntries {
		commands: CommandStore;
		'interaction-handlers': InteractionHandlerStore;
		listeners: ListenerStore;
		preconditions: PreconditionStore;
	}

	export interface Container {
		client: Client;
		idParser: IIdParser;
		rest: REST;
		applicationCommandRegistry: ApplicationCommandRegistry;
		logger: ILogger;
	}
}
