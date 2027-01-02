import type { LoaderPieceContext as LoaderContext } from '@sapphire/pieces';

export {
	AliasPiece,
	AliasStore,
	LoaderError,
	MissingExportsError,
	Piece,
	Store,
	StoreRegistry,
	container,
	getRootData,
	type AliasPieceOptions,
	type LoaderPieceContext,
	type PieceOptions,
	type StoreOptions,
	type StoreRegistryEntries
} from '@sapphire/pieces';

/**
 * @deprecated Use {@link LoaderPieceContext}. `@sapphire/pieces` 5 removed this alias.
 */
export type PieceContext = LoaderContext;

export * from './lib/Client.js';
export * from './lib/ClientManager.js';
export * from './lib/ClientEvents.js';
export * from './lib/api/HttpCodes.js';
export * from './lib/components/IIdParser.js';
export * from './lib/components/StringIdParser.js';
export * from './lib/errors/index.js';
export * from './lib/hmr/HotModuleReloader.js';
export * from './lib/interactions/index.js';
export * from './lib/interactions/router/CommandRouter.js';
export type * from './lib/interactions/utils/util-types.js';
export * from './lib/plugins/index.js';
export * from './lib/structures/Command.js';
export * from './lib/structures/CommandLoaderStrategy.js';
export * from './lib/structures/CommandStore.js';
export * from './lib/structures/CommandStoreRouter.js';
export * from './lib/structures/InteractionHandler.js';
export * from './lib/structures/InteractionHandlerStore.js';
export * from './lib/structures/Listener.js';
export * from './lib/structures/Precondition.js';
export * from './lib/structures/PreconditionStore.js';
export * from './lib/structures/ListenerLoaderStrategy.js';
export * from './lib/structures/ListenerStore.js';
export * from './lib/types/Enums.js';
export * from './lib/utils/bundled-locales.js';
export * from './lib/utils/bundled-pieces.js';
export * from './lib/utils/listen-host.js';
export * from './lib/utils/logger/index.js';
export * from './lib/utils/permissions.js';
export * from './lib/utils/preconditions.js';
export { ClientStoreRegistry } from './lib/utils/isolation.js';
