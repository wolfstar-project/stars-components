import { LoaderStrategy } from '@sapphire/pieces';
import type { Command } from './Command.js';
import type { CommandStore } from './CommandStore.js';

/**
 * Represents a strategy for loading and unloading commands.
 *
 * @since 2.0.0
 */
export class CommandLoaderStrategy extends LoaderStrategy<Command> {
	/** How many loaded commands each class has: a command may take the place of one of the same class. */
	readonly #loaded = new WeakMap<Function, number>();

	/**
	 * Called when a command is loaded.
	 *
	 * @remarks An isolated client's registry starts tracking the command's class here, so it only pushes the commands
	 * loaded into its own store.
	 * @since 2.0.0
	 * @param store - The command store.
	 * @param piece - The command being loaded.
	 * @returns The loaded command.
	 */
	public override onLoad(store: CommandStore, piece: Command) {
		this.#loaded.set(piece.constructor, (this.#loaded.get(piece.constructor) ?? 0) + 1);
		store.container.applicationCommandRegistry.track(piece.constructor as typeof Command);

		if (piece.router.chatInputName) {
			store.router.addChatInputMapping(piece.router.chatInputName, piece);
		}

		for (const name of piece.router.contextMenuNames) {
			store.router.addContextMenuMapping(name, piece);
		}

		return piece;
	}

	/**
	 * Called when a command is unloaded.
	 *
	 * @remarks This also drops the command's {@link ApplicationCommandRegistryEntry} from the
	 * {@link ApplicationCommandRegistry}. The registry is keyed by command class, and reloading a command evaluates its
	 * module again, producing a brand new class: without this, the entry of the previous class would linger and the
	 * command would be pushed to Discord twice.
	 * @since 2.0.0
	 * @param store - The command store.
	 * @param piece - The command being unloaded.
	 * @returns The unloaded command.
	 */
	public override onUnload(store: CommandStore, piece: Command) {
		if (piece.router.chatInputName) {
			store.router.removeChatInputMapping(piece.router.chatInputName, piece);
		}

		for (const name of piece.router.contextMenuNames) {
			store.router.removeContextMenuMapping(name, piece);
		}

		const loaded = (this.#loaded.get(piece.constructor) ?? 1) - 1;
		this.#loaded.set(piece.constructor, loaded);
		if (loaded <= 0) store.container.applicationCommandRegistry.delete(piece.constructor as typeof Command);

		return piece;
	}
}
