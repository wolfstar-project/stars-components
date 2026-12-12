import { container, type Container, type Piece, type Store } from '@sapphire/pieces';

/**
 * The container a piece belongs to: its store's, which is an isolated client's container when the store was
 * registered on that client, and the global `container` otherwise.
 * @param store The piece's store.
 * @returns The container.
 */
export function storeContainer(store: Store<Piece> | undefined): Container {
	return store?.container ?? container;
}
