import type { ILoaderStrategy, ModuleData, Piece, Store, StoreRegistry } from '@sapphire/pieces';
import { resolve } from 'node:path';
import { ListenHostKey } from './listen-host.js';

/**
 * The pieces a bundler put in its output, for a runtime with no directory of the project to scan. The Nitro entry of
 * `stars build` registers them as the `pieces` of its {@link ListenHost}.
 */
export interface BundledPieces {
	/**
	 * The directory the pieces are located in, as far as {@link Piece.location} can tell. Nothing is read from it.
	 */
	root: string;
	/**
	 * What imports each module, by its path under {@link BundledPieces.root}, written with `/` and the extension of a
	 * built file: `commands/Moderation/ban.js`.
	 */
	modules: Record<string, () => Promise<Record<PropertyKey, unknown>>>;
}

/** The {@link BundledPieces} of the registered {@link ListenHost}, if any. */
export function getBundledPieces(): BundledPieces | null {
	const host = (globalThis as Record<symbol, unknown>)[ListenHostKey] as { pieces?: BundledPieces } | undefined;
	return host?.pieces ?? null;
}

/**
 * Registers the directories of `bundled` in the stores, as {@link StoreRegistry.registerPath} does with the ones of a
 * project, and gives each store the files of its own. The stores then load, skip, report and reload those pieces as they
 * do with files: names, skipped files and {@link Piece.location} are the same.
 *
 * Only the stores are changed. Their strategies may be shared, by stores and by isolated clients that load at once.
 */
export function registerBundledPieces(stores: StoreRegistry, { root, modules }: BundledPieces): void {
	for (const store of stores.values()) {
		const directory = resolve(root, store.name);
		const files = new Map(
			Object.entries(modules)
				.filter(([path]) => path.startsWith(`${store.name}/`))
				.map(([path, load]) => [resolve(root, path), load])
		);

		// `Store#loadPath` is private in the types only, and `Store#loadAll` has no other way in:
		const target = store as unknown as { loadPath(path: string): AsyncIterableIterator<Piece> };
		const loadPath = target.loadPath.bind(store);
		target.loadPath = (path) => (path === directory ? loadFiles(store, directory, files) : loadPath(path));
		store.registerPath(directory);
	}
}

async function* loadFiles(store: Store<Piece>, root: string, files: Map<string, () => Promise<Record<PropertyKey, unknown>>>) {
	// The strategy imports a file from its path. This one reads the bundle, and leaves the strategy of the store as it is:
	const strategy: ILoaderStrategy<Piece> = Object.create(store.strategy, {
		preload: { value: (file: ModuleData) => files.get(file.path)!() }
	});

	for (const path of files.keys()) {
		const data = strategy.filter(path);
		if (data === null) continue;
		try {
			const file = { root, ...data };
			for await (const Ctor of strategy.load(store, file)) yield store.construct(Ctor, file);
		} catch (error) {
			store.strategy.onError(error as Error, path);
		}
	}
}
