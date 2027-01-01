import { createServer, type IncomingMessage, type Server, type ServerOptions, type ServerResponse } from 'node:http';
import type { ListenOptions as NetListenOptions } from 'node:net';
import { Readable } from 'node:stream';
import type { Client, FetchOptions } from './Client.js';
import { Events } from './ClientEvents.js';
import { HttpCodes } from './api/HttpCodes.js';
import { ErrorMessages } from './utils/constants.js';

/**
 * Serves several Discord applications from one endpoint: each path routes to its own {@link Client}, which verifies
 * the request with its own public key and runs its own pieces with its own token. A request signed for one
 * application and sent to another application's path is rejected with `401`.
 *
 * Every client but one must be {@link ClientOptions.isolated isolated}, since a client that is not writes the global
 * `container`. The routes are static: add, replace or remove them through {@link ClientManager#set} and
 * {@link ClientManager#remove}.
 *
 * Like {@link Client#fetch}, the manager does not run the clients' `postListen` hooks nor
 * {@link ClientOptions.commands}'s registration on start: call `client.registry.sync()` for each client once its pieces
 * are loaded.
 *
 * @since 7.1.0
 * @example
 * ```typescript
 * const alpha = new Client({ isolated: true, discordToken: ALPHA_TOKEN, discordPublicKey: ALPHA_KEY });
 * const beta = new Client({ isolated: true, discordToken: BETA_TOKEN, discordPublicKey: BETA_KEY });
 * await alpha.load({ baseUserDirectory: new URL('alpha/', import.meta.url) });
 * await beta.load({ baseUserDirectory: new URL('beta/', import.meta.url) });
 *
 * const manager = new ClientManager({ routes: { '/alpha': alpha, '/beta': beta } });
 * await manager.listen({ port: 3000 });
 * ```
 */
export class ClientManager {
	public server: Server | null = null;
	readonly #routes = new Map<string, Client>();

	public constructor(options: ClientManagerOptions = {}) {
		for (const [path, client] of Object.entries(options.routes ?? {})) this.set(path as ClientManagerPath, client);
	}

	/**
	 * The routes, keyed by path.
	 */
	public get routes(): ReadonlyMap<string, Client> {
		return this.#routes;
	}

	/**
	 * Gets the client a path routes to.
	 * @param path The path.
	 * @returns The client, or `null` when nothing is routed there.
	 */
	public get(path: string): Client | null {
		return this.#routes.get(path) ?? null;
	}

	/**
	 * Routes a path to a client. A client already routed to that path is replaced and destroyed, which is how one
	 * application is reconfigured without touching the others.
	 * @param path The path Discord posts this application's interactions to.
	 * @param client The client serving it.
	 * @returns A promise resolving once the replaced client, if any, was destroyed.
	 */
	public set(path: ClientManagerPath, client: Client): Promise<void> {
		if (!path.startsWith('/')) throw new TypeError(`The path '${path}' must start with '/'`);

		const previous = this.#routes.get(path);
		if (previous === client) return Promise.resolve();

		if (!client.isolated) {
			for (const [other, routed] of this.#routes) {
				if (other !== path && !routed.isolated && routed !== client) {
					throw new Error(`The client for '${path}' must be isolated: the client for '${other}' already uses the global container`);
				}
			}
		}

		this.#routes.set(path, client);
		return previous && !this.#isRouted(previous) ? previous.destroy() : Promise.resolve();
	}

	/**
	 * Stops routing a path and destroys its client, unless it is still routed elsewhere. The other clients keep
	 * serving their interactions.
	 * @param path The path to remove.
	 * @returns Whether a client was routed there.
	 */
	public async remove(path: string): Promise<boolean> {
		const client = this.#routes.get(path);
		if (!client) return false;

		this.#routes.delete(path);
		if (!this.#isRouted(client)) await client.destroy();
		return true;
	}

	/**
	 * Handles a Web `Request` by handing it to the client routed to its path, see {@link Client#fetch}.
	 * @param request The interaction request.
	 * @param options The fetch options, but the path, which is the one of the route.
	 * @returns The client's response, or `404` when no client is routed to the path.
	 */
	public fetch(request: Request, options: Omit<FetchOptions, 'postPath'> = {}): Promise<Response> {
		const path = new URL(request.url).pathname;
		const client = this.#routes.get(path);
		if (!client) {
			return Promise.resolve(
				new Response(ErrorMessages.NotFound, { status: HttpCodes.NotFound, headers: { 'Content-Type': 'application/json' } })
			);
		}

		return client.fetch(request, { ...options, postPath: path });
	}

	/**
	 * Starts a `node:http` server routing every request through {@link ClientManager#fetch}.
	 * @param options The listen options.
	 */
	public async listen({ serverOptions, port, address, ...listenOptions }: ClientManagerListenOptions): Promise<Server> {
		const server = createServer(serverOptions ?? {});
		server.on('request', (request, response) => void this.#handleNodeRequest(request, response));
		await new Promise<void>((resolve) => server.listen({ ...listenOptions, port, host: address }, resolve));
		this.server = server;
		return server;
	}

	/**
	 * Closes the server {@link ClientManager#listen} opened and destroys every routed client.
	 */
	public async destroy(): Promise<void> {
		const { server } = this;
		this.server = null;
		if (server?.listening) await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));

		const clients = new Set(this.#routes.values());
		this.#routes.clear();
		await Promise.all([...clients].map((client) => client.destroy()));
	}

	#isRouted(client: Client): boolean {
		for (const routed of this.#routes.values()) if (routed === client) return true;
		return false;
	}

	async #handleNodeRequest(request: IncomingMessage, response: ServerResponse): Promise<void> {
		try {
			const result = await this.fetch(toRequest(request));
			response.statusCode = result.status;
			result.headers.forEach((value, name) => response.setHeader(name, value));
			response.end(Buffer.from(await result.arrayBuffer()));
		} catch (error) {
			this.#routes.get(new URL(request.url ?? '/', 'http://localhost').pathname)?.emit(Events.Error, error);
			if (response.writableEnded) return;
			response.statusCode = HttpCodes.InternalServerError;
			response.setHeader('Content-Type', 'application/json');
			response.end(ErrorMessages.InternalError);
		}
	}
}

function toRequest(request: IncomingMessage): Request {
	const headers = new Headers();
	for (const [name, value] of Object.entries(request.headers)) {
		if (value === undefined) continue;
		for (const item of Array.isArray(value) ? value : [value]) headers.append(name, item);
	}

	const method = request.method ?? 'GET';
	const hasBody = method !== 'GET' && method !== 'HEAD';
	// `duplex: 'half'` is required by Node.js for a streamed body.
	const init: RequestInit & { duplex?: 'half' } = {
		method,
		headers,
		body: hasBody ? (Readable.toWeb(request) as ReadableStream) : null,
		duplex: hasBody ? 'half' : undefined
	};
	return new Request(new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`), init);
}

export type ClientManagerPath = `/${string}`;

export interface ClientManagerOptions {
	/**
	 * The clients to serve, keyed by the path Discord posts each application's interactions to.
	 */
	routes?: Readonly<Record<ClientManagerPath, Client>>;
}

export interface ClientManagerListenOptions extends Omit<NetListenOptions, 'path' | 'readableAll' | 'writableAll'> {
	/**
	 * The port at which the server will listen for requests.
	 */
	port: number;

	/**
	 * The address at which the server will be started.
	 */
	address?: string;

	/**
	 * The options to pass to the `createServer` function.
	 */
	serverOptions?: ServerOptions;
}
