import type { APIMessageComponentMenuActionItemInteraction } from 'discord-api-types/v10';
import { MessageComponentInteraction } from './base/MessageComponentInteraction.js';

/**
 * A click on an item of an overflow menu (Components V2). Only the `Default` and `Danger` items send one: a `Link` item
 * opens its URL and Discord sends no interaction.
 *
 * @remarks Discord marks overflow menus as a preview feature, so the payload can still change.
 * @since 7.2.0
 */
export class MessageComponentMenuActionItemInteraction extends MessageComponentInteraction<MessageComponentMenuActionItemInteraction.Type> {}

export namespace MessageComponentMenuActionItemInteraction {
	export type Type = APIMessageComponentMenuActionItemInteraction;
}
