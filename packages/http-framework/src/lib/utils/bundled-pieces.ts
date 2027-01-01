import type { StoreRegistry } from '@sapphire/pieces';
import { join } from 'node:path';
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
 * Loads the modules of `bundled` into the stores their first directory names, the way {@link StoreRegistry.load} loads
 * a directory: with the strategy of each store, so names, skipped files and {@link Piece.location} are the same. A
 * module that fails goes to the `onError` of the strategy, and the others are still loaded.
 */
export async function loadBundledPieces(stores: StoreRegistry, { root, modules }: BundledPieces): Promise<void> {
	const files = new Map(Object.entries(modules).map(([path, load]) => [join(root, path), { path, load }]));

	// The strategies import a file from its path. Stores may share one, so each is given the bundle once, for all of them:
	const strategies = new Set([...stores.values()].map((store) => store.strategy));
	const restore = [...strategies].map((strategy) => {
		const original = Object.getOwnPropertyDescriptor(strategy, 'preload');
		const preload = strategy.preload.bind(strategy);
		// Each strategy types the module for its own pieces, which a bundle of every store cannot:
		strategy.preload = ((file) => files.get(file.path)?.load() ?? preload(file)) as typeof strategy.preload;
		return () => (original ? Object.defineProperty(strategy, 'preload', original) : Reflect.deleteProperty(strategy, 'preload'));
	});

	try {
		await Promise.all(
			[...stores.values()].map(async (store) => {
				const prefix = `${store.name}/`;
				for (const [full, { path }] of files) {
					if (!path.startsWith(prefix)) continue;
					try {
						await store.load(join(root, store.name), path.slice(prefix.length));
					} catch (error) {
						store.strategy.onError(error as Error, full);
					}
				}
			})
		);
	} finally {
		for (const undo of restore) undo();
	}
}
