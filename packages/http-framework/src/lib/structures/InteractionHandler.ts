import { Piece, type Container, type Store } from '@sapphire/pieces';
import type { Interactions } from '../interactions/index.js';
import type { PreconditionArrayResolvable, PreconditionFunction } from '../utils/preconditions.js';
import { storeContainer } from '../utils/piece-container.js';

export abstract class InteractionHandler<Options extends InteractionHandler.Options = InteractionHandler.Options> extends Piece<
	Options,
	'interaction-handlers'
> {
	public constructor(context: InteractionHandler.LoaderContext, options: Options = {} as Options) {
		super(context, options);
	}

	/**
	 * The container of the client this interaction handler was loaded into: an isolated client's own container, or the global
	 * `container`.
	 */
	public override get container(): Container {
		return storeContainer(this.store as Store<Piece> | undefined);
	}

	public abstract run(interaction: InteractionHandler.Interaction, customIdValue: unknown): Awaited<unknown>;
}

export namespace InteractionHandler {
	export type ButtonInteraction = Interactions.MessageComponentButton;
	export type MenuActionItemInteraction = Interactions.MessageComponentMenuActionItem;
	export type SelectMenuInteraction = Interactions.MessageComponentSelectMenu;
	export type ModalInteraction = Interactions.ModalSubmit;
	export type MessageComponentInteraction = Interactions.MessageComponent;

	export type ContextMenuInteraction = Interactions.ContextMenuCommand;
	export type ApplicationCommandInteraction = Interactions.ApplicationCommand;

	export type Interaction = Interactions.MessageComponent;
	export type InteractionData = Interaction['data'];

	// Piece re-exports
	/** @deprecated Use {@linkcode LoaderContext} instead. */
	export type Context = LoaderContext;
	export type LoaderContext = Piece.LoaderContext<'interaction-handlers'>;
	export type JSON = Piece.JSON;
	export type LocationJSON = Piece.LocationJSON;
	export interface Options extends Piece.Options {
		/**
		 * The checks to run, in order, before the handler, after the global preconditions. An entry is the name of a
		 * `Precondition` piece (which needs an `interactionHandlerRun` method to apply), that name with a `context`, a
		 * function, or an array of entries (see `Command.Options.preconditions`). The first denial stops the interaction: the handler is not run and the error is
		 * emitted as `interactionHandlerDenied`.
		 *
		 * @since 6.3.0
		 * @default []
		 */
		preconditions?: PreconditionArrayResolvable<PreconditionFunction<Interaction, InteractionHandler>>;
	}
}
