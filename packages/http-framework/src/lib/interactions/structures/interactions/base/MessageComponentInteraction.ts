import {
	InteractionResponseType,
	Routes,
	type APIMessageComponentButtonInteraction,
	type APIMessageComponentMenuActionItemInteraction,
	type APIMessageComponentSelectMenuInteraction,
	type RESTPostAPIInteractionFollowupResult
} from 'discord-api-types/v10';
import type { AsyncDiscordResult } from '../../../utils/util-types.js';
import { resultFromDiscord } from '../../../utils/util.js';
import { Message, PartialMessage } from '../../Message.js';
import { Data } from '../../common/symbols.js';
import { BaseInteraction } from './BaseInteraction.js';
import type {
	DeferResponseData,
	DeferResponseOptions,
	DeferUpdateResult,
	FollowupOptions,
	MessageResponseData,
	MessageResponseOptions,
	ModalResponseData,
	ModalResponseOptions,
	UpdateData,
	UpdateOptions
} from './common.js';

export type MessageComponentInteractionType =
	| APIMessageComponentButtonInteraction
	| APIMessageComponentMenuActionItemInteraction
	| APIMessageComponentSelectMenuInteraction;

/**
 * The `resolved` data of a message component interaction: the entities behind the selected values for the user, role,
 * channel and mentionable selects, and `null` for the button, the overflow menu item and the string select, which have none.
 */
export type MessageComponentResolved<T extends MessageComponentInteractionType> = T extends { data: { resolved: infer R } } ? R : null;

export abstract class MessageComponentInteraction<T extends MessageComponentInteractionType> extends BaseInteraction<T> {
	/**
	 * The entities behind the selected values (users, members, roles and channels), as Discord sent them.
	 *
	 * It is `null` for buttons, overflow menu items and string selects. Prefer the accessors of each select variant, such as
	 * `MessageComponentUserSelectInteraction#users`, when you want them paired with the selected IDs.
	 */
	public get resolved(): MessageComponentResolved<T> {
		const { data } = this;
		return ('resolved' in data ? data.resolved : null) as MessageComponentResolved<T>;
	}

	/**
	 * The `custom_id` of the component that was used.
	 * @since 7.2.0
	 */
	public get customId(): string {
		return this[Data].data.custom_id;
	}

	/**
	 * The message the interaction was attached to.
	 */
	public get message() {
		return this[Data].message;
	}

	/**
	 * ACK a button interaction and update it to a loading state.
	 */
	public async deferUpdate(): Promise<PartialMessage<this>> {
		const body: DeferUpdateResult = { type: InteractionResponseType.DeferredMessageUpdate };
		await this._sendReply(body);
		return new PartialMessage(this);
	}

	/**
	 * ACK an interaction and edit a response later. The user sees a loading state.
	 * @param data The data to be sent, if any.
	 */
	public async update(data?: UpdateOptions): Promise<PartialMessage<this>> {
		const body: UpdateData = { type: InteractionResponseType.UpdateMessage, data };
		await this._sendReply(body);
		return new PartialMessage(this);
	}

	/**
	 * Responds to the interaction with a message.
	 * @param data The data to be sent.
	 */
	public async reply(data: MessageResponseOptions): Promise<PartialMessage<this>> {
		const body: MessageResponseData = { type: InteractionResponseType.ChannelMessageWithSource, data };
		await this._sendReply(body);
		return new PartialMessage(this);
	}

	/**
	 * ACK an interaction and edit a response later. The user sees a loading state.
	 * @param data The data to be sent, if any.
	 */
	public async defer(data?: DeferResponseOptions): Promise<PartialMessage<this>> {
		const body: DeferResponseData = { type: InteractionResponseType.DeferredChannelMessageWithSource, data };
		await this._sendReply(body);
		return new PartialMessage(this);
	}

	/**
	 * Responds to the interaction with a popup modal.
	 * @param data The data to be sent.
	 */
	public showModal(data: ModalResponseOptions): Promise<void> {
		const body: ModalResponseData = { type: InteractionResponseType.Modal, data };
		return this._sendReply(body);
	}

	/**
	 * Sends a follow-up message.
	 * @param data The data to be sent.
	 */
	public async followup({ files, ...body }: FollowupOptions): AsyncDiscordResult<Message<this>> {
		const result = await resultFromDiscord(
			this.rest.post(Routes.webhook(this.applicationId, this.token), {
				body,
				files,
				auth: false
			}) as Promise<RESTPostAPIInteractionFollowupResult>
		);

		return result.map((message) => new Message(this, message));
	}
}
