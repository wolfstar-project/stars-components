import type { REST } from '@discordjs/rest';
import { container, StoreRegistry, type Container, type Piece, type Store } from '@sapphire/pieces';
import type { Client } from '../Client.js';
import { ApplicationCommandRegistry } from '../interactions/shared/ApplicationCommandRegistry.js';
import { CommandStore } from '../structures/CommandStore.js';
import { InteractionHandlerStore } from '../structures/InteractionHandlerStore.js';
import { ListenerStore } from '../structures/ListenerStore.js';
import { PreconditionStore } from '../structures/PreconditionStore.js';
import type { ILogger } from './logger/ILogger.js';

/**
 * The store registry of an isolated {@link Client}. A store registered here reads the client's container through
 * `store.container`, and so do the framework's pieces loaded into it (`piece.container`), instead of the global one.
 *
 * @since 7.1.0
 */
export class ClientStoreRegistry extends StoreRegistry {
	readonly #owner: Container;

	public constructor(owner: Container) {
		super();
		this.#owner = owner;
	}

	public override register<T extends Piece>(store: Store<T>): this {
		// `Store#container` is a prototype getter returning the global container; an own property shadows it for this
		// store only, so every store, a plugin's included, resolves the isolated container once registered here.
		Object.defineProperty(store, 'container', { value: this.#owner, configurable: true, enumerable: false });
		return super.register(store);
	}

	public override deregister<T extends Piece>(store: Store<T>): this {
		if (Object.hasOwn(store, 'container')) Reflect.deleteProperty(store, 'container');
		return super.deregister(store);
	}
}

/**
 * Creates the container of an isolated {@link Client}: an object inheriting from the global `container`, so values
 * plugins put there (`container.idParser`, a database client, …) stay reachable, with its own `client`, `rest`,
 * `logger`, `stores` and `applicationCommandRegistry` shadowing the global ones.
 * @param client The isolated client.
 * @param logger The logger until the client resolves its own.
 * @returns The isolated container.
 */
export function createIsolatedContainer(client: Client, logger: ILogger): Container {
	const scoped = Object.create(container) as Container;
	const stores = new ClientStoreRegistry(scoped);
	Object.defineProperties(scoped, {
		client: { value: client, writable: true, enumerable: true, configurable: true },
		logger: { value: logger, writable: true, enumerable: true, configurable: true },
		// Shadowed until the client creates its REST instance, so nothing reads another application's token meanwhile.
		rest: { value: undefined as REST | undefined, writable: true, enumerable: true, configurable: true },
		stores: { value: stores, writable: false, enumerable: true, configurable: true }
	});

	scoped.applicationCommandRegistry = new ApplicationCommandRegistry(scoped);
	stores.register(new CommandStore());
	stores.register(new InteractionHandlerStore());
	stores.register(new ListenerStore());
	stores.register(new PreconditionStore());
	return scoped;
}
