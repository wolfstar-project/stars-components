import { container } from '@sapphire/pieces';
import { Result } from '@sapphire/result';
import {
	ApplicationCommandType,
	ComponentType,
	InteractionType,
	type APIChatInputApplicationCommandInteraction,
	type APIMessageApplicationCommandInteraction,
	type APIMessageComponentButtonInteraction,
	type APIUserApplicationCommandInteraction
} from 'discord-api-types/v10';
import type { ServerResponse } from 'node:http';
import type { Client } from '../../Client.js';
import { Events } from '../../ClientEvents.js';
import { HttpCodes } from '../../api/HttpCodes.js';
import { ErrorMessages } from '../../utils/constants.js';
import {
	AutocompleteInteraction,
	ChatInputCommandInteraction,
	MessageComponentButtonInteraction,
	MessageComponentChannelSelectInteraction,
	MessageComponentMentionableSelectInteraction,
	MessageComponentMenuActionItemInteraction,
	MessageComponentRoleSelectInteraction,
	MessageComponentStringSelectInteraction,
	MessageComponentUserSelectInteraction,
	MessageContextMenuCommandInteraction,
	ModalSubmitInteraction,
	UserContextMenuCommandInteraction,
	type BaseInteractionType
} from '../structures/interactions/index.js';
import type { AsyncDiscordResult } from './util-types.js';

export function makeInteraction<T extends BaseInteractionType>(response: ServerResponse, interaction: T, client?: Client): TransformRaw<T>;
export function makeInteraction(response: ServerResponse, interaction: BaseInteractionType, client?: Client) {
	switch (interaction.type) {
		case InteractionType.ApplicationCommand: {
			switch (interaction.data.type) {
				case ApplicationCommandType.ChatInput:
					return new ChatInputCommandInteraction(response, interaction as APIChatInputApplicationCommandInteraction, client);
				case ApplicationCommandType.User:
					return new UserContextMenuCommandInteraction(response, interaction as APIUserApplicationCommandInteraction, client);
				case ApplicationCommandType.Message:
					return new MessageContextMenuCommandInteraction(response, interaction as APIMessageApplicationCommandInteraction, client);
				case ApplicationCommandType.PrimaryEntryPoint:
					throw new Error('PrimaryEntryPoint is not supported');
			}
		}
		case InteractionType.MessageComponent:
			switch (interaction.data.component_type) {
				case ComponentType.Button:
					return new MessageComponentButtonInteraction(response, interaction as APIMessageComponentButtonInteraction, client);
				case ComponentType.ChannelSelect:
					return new MessageComponentChannelSelectInteraction(
						response,
						interaction as MessageComponentChannelSelectInteraction.Type,
						client
					);
				case ComponentType.MentionableSelect:
					return new MessageComponentMentionableSelectInteraction(
						response,
						interaction as MessageComponentMentionableSelectInteraction.Type,
						client
					);
				case ComponentType.MenuActionItem:
					return new MessageComponentMenuActionItemInteraction(
						response,
						interaction as MessageComponentMenuActionItemInteraction.Type,
						client
					);
				case ComponentType.RoleSelect:
					return new MessageComponentRoleSelectInteraction(response, interaction as MessageComponentRoleSelectInteraction.Type, client);
				case ComponentType.StringSelect:
					return new MessageComponentStringSelectInteraction(response, interaction as MessageComponentStringSelectInteraction.Type, client);
				case ComponentType.UserSelect:
					return new MessageComponentUserSelectInteraction(response, interaction as MessageComponentUserSelectInteraction.Type, client);
				default:
					throw new Error('Unsupported message component interaction');
			}
		case InteractionType.ApplicationCommandAutocomplete:
			return new AutocompleteInteraction(response, interaction, client);
		case InteractionType.ModalSubmit:
			return new ModalSubmitInteraction(response, interaction, client);
	}
}

export type TransformRaw<T extends BaseInteractionType> = T extends AutocompleteInteraction.Type
	? AutocompleteInteraction
	: T extends ChatInputCommandInteraction.Type
		? ChatInputCommandInteraction
		: T extends UserContextMenuCommandInteraction.Type
			? UserContextMenuCommandInteraction
			: T extends MessageContextMenuCommandInteraction.Type
				? MessageContextMenuCommandInteraction
				: T extends MessageComponentButtonInteraction.Type
					? MessageComponentButtonInteraction
					: T extends MessageComponentMenuActionItemInteraction.Type
						? MessageComponentMenuActionItemInteraction
						: T extends MessageComponentChannelSelectInteraction.Type
							? MessageComponentChannelSelectInteraction
							: T extends MessageComponentMentionableSelectInteraction.Type
								? MessageComponentMentionableSelectInteraction
								: T extends MessageComponentRoleSelectInteraction.Type
									? MessageComponentRoleSelectInteraction
									: T extends MessageComponentStringSelectInteraction.Type
										? MessageComponentStringSelectInteraction
										: T extends MessageComponentUserSelectInteraction.Type
											? MessageComponentUserSelectInteraction
											: T extends ModalSubmitInteraction.Type
												? ModalSubmitInteraction
												: never;

/**
 * Handles a received error.
 *
 * This function has a special case for string errors, which are translated to a
 * regular message with content as the error.
 *
 * When an error is thrown, the error is emitted in client, and a generic error
 * message is sent back to Discord, unless the response was already ended or
 * closed (the interaction was answered before the error was thrown): writing to
 * it again would emit an unhandled `ERR_STREAM_WRITE_AFTER_END`.
 * @param response The HTTP request we can response to.
 * @param error The error to handle.
 * @param client The client that received the interaction. Defaults to `container.client`.
 * @returns The response object.
 */
export function handleError(response: ServerResponse, error: unknown, client: Client = container.client): ServerResponse {
	client.emit(Events.Error, error);

	if (!client.httpReplyOnError || response.writableEnded || response.closed) return response;

	response.statusCode = HttpCodes.InternalServerError;
	return response.end(ErrorMessages.InternalError);
}

export function resultFromDiscord<T>(promise: Promise<T>): AsyncDiscordResult<T> {
	return Result.fromAsync(promise);
}
