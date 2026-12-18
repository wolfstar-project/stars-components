import type { Client } from '../Client.js';

/**
 * Where {@link ListenHost} is registered: a `Symbol.for` key on `globalThis`, so a host needs no import of this package
 * (the Nitro entry of `stars build` is generated code) and a second copy of the framework still finds it.
 */
export const ListenHostKey = Symbol.for('stars:listen-host');

/** What {@link Client#listen} hands to a {@link ListenHost} instead of binding a port. */
export interface ListenHostOptions {
	/** The path the interactions are posted to, as {@link Client#listen} resolved it. */
	postPath: string;
	/** The port given to {@link Client#listen}, when one was. */
	port?: number;
	/** The address given to {@link Client#listen}, when one was. */
	address?: string;
}

/**
 * Something that owns the listener and serves the client through {@link Client#fetch}, such as the Nitro entry of
 * `stars build`. While one is registered under {@link ListenHostKey}, {@link Client#listen} binds no port: it hands the
 * client to {@link ListenHost.adopt}, then runs {@link Client#afterListen}, so the same `main.ts` runs on `node:http`
 * and on Nitro.
 */
export interface ListenHost {
	adopt(client: Client, options: ListenHostOptions): void | Promise<void>;
}

/** The {@link ListenHost} registered on `globalThis`, if any. */
export function getListenHost(): ListenHost | null {
	const host = (globalThis as Record<symbol, unknown>)[ListenHostKey] as ListenHost | undefined;
	return typeof host?.adopt === 'function' ? host : null;
}
