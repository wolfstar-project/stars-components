import { container } from '@sapphire/pieces';
import { Result, err } from '@sapphire/result';
import { isNullish, isNullishOrEmpty, type NonNullObject } from '@sapphire/utilities';
import {
	ComponentType,
	InteractionType,
	Routes,
	type APIChannel,
	type APIGuild,
	type APIInteraction,
	type APIPingInteraction,
	type APIUser,
	type RESTGetAPIChannelResult,
	type RESTGetAPIGuildResult
} from 'discord-api-types/v10';
import type { REST } from '@discordjs/rest';
import type { ServerResponse } from 'node:http';
import type { Client } from '../../../../Client.js';
import { HttpCodes } from '../../../../api/HttpCodes.js';
import type { DiscordResult } from '../../../utils/util-types.js';
import { resultFromDiscord } from '../../../utils/util.js';
import { Data, Owner, Response } from '../../common/symbols.js';
import type { MessageComponentMenuActionItemInteraction } from '../MessageComponentMenuActionItemInteraction.js';

export type BaseInteractionType = Exclude<APIInteraction, APIPingInteraction>;

export abstract class BaseInteraction<T extends BaseInteractionType = BaseInteractionType> {
	protected readonly [Data]: T;
	protected readonly [Response]: ServerResponse;
	protected readonly [Owner]: Client | null;

	/**
	 * @param response The HTTP response the interaction is answered through.
	 * @param data The raw interaction payload.
	 * @param client The client that received the interaction. The framework always passes it, so an isolated client's
	 * interactions reply and fetch with that client's credentials. When omitted, {@link client} and {@link rest} read
	 * the global `container`.
	 */
	public constructor(response: ServerResponse, data: T, client?: Client) {
		this[Data] = data;
		this[Response] = response;
		this[Owner] = client ?? null;
	}

	/**
	 * The client that received the interaction, or `container.client` when the interaction was built without one.
	 *
	 * @since 7.1.0
	 */
	public get client(): Client {
		return this[Owner] ?? container.client;
	}

	/**
	 * The REST instance of the client that received the interaction, holding that application's token. Follow-ups,
	 * message edits and fetches go through it.
	 *
	 * @since 7.1.0
	 */
	public get rest(): REST {
		return this[Owner]?.rest ?? container.rest;
	}

	public get replied() {
		return this[Response].writableEnded;
	}

	/**
	 * The ID of the interaction.
	 */
	public get id(): T['id'] {
		return this[Data].id;
	}

	/**
	 * The type of the interaction.
	 */
	public get type(): T['type'] {
		return this[Data].type;
	}

	/**
	 * Bitwise set of permissions the app or bot has within the channel the interaction was sent from.
	 */
	public get app_permissions(): T['app_permissions'] {
		return this[Data].app_permissions;
	}

	/**
	 * Bitwise set of permissions the app or bot has within the channel the interaction was sent from.
	 *
	 * @seealso {@link app_permissions} for the raw data.
	 */
	public get applicationPermissions() {
		return typeof this.app_permissions === 'string' ? BigInt(this.app_permissions) : undefined;
	}

	/**
	 * The ID of the application the interaction is for.
	 */
	public get application_id(): T['application_id'] {
		return this[Data].application_id;
	}

	/**
	 * The ID of the application the interaction is for.
	 *
	 * @seealso {@link application_id} for the raw data.
	 */
	public get applicationId(): T['application_id'] {
		return this.application_id;
	}

	/**
	 * Mapping of installation contexts that the interaction was authorized for
	 * to related user or guild IDs.
	 */
	public get authorizing_integration_owners(): T['authorizing_integration_owners'] {
		return this[Data].authorizing_integration_owners;
	}

	/**
	 * Mapping of installation contexts that the interaction was authorized for
	 * to related user or guild IDs.
	 *
	 * @seealso {@link authorizing_integration_owners} for the raw data.
	 */
	public get authorizingIntegrationOwners(): T['authorizing_integration_owners'] {
		return this.authorizing_integration_owners;
	}

	/**
	 * The channel of the interaction.
	 */
	public get channel(): T['channel'] {
		return this[Data].channel;
	}

	/**
	 * The channel the interaction was sent from.
	 * @deprecated Use {@link channel}.id instead.
	 */
	public get channel_id(): T['channel_id'] {
		return this.channel?.id;
	}

	/**
	 * The channel the interaction was sent from.
	 * @deprecated Use {@link channel}.id instead.
	 *
	 * @seealso {@link channel_id} for the raw data.
	 */
	public get channelId(): T['channel_id'] {
		return this.channel?.id;
	}

	/**
	 * Context where the interaction was triggered from.
	 */
	public get context(): T['context'] {
		return this[Data].context;
	}

	/**
	 * The command data payload.
	 */
	public get data(): T['data'] {
		return this[Data].data;
	}

	/**
	 * For monetized apps, any entitlements for the invoking user, representing
	 * access to premium SKUs.
	 */
	public get entitlements(): T['entitlements'] {
		return this[Data].entitlements;
	}

	/**
	 * The guild the interaction was sent from.
	 */
	public get guild_id(): T['guild_id'] {
		return this[Data].guild_id;
	}

	/**
	 * The guild the interaction was sent from.
	 *
	 * @seealso {@link guild_id} for the raw data.
	 */
	public get guildId(): T['guild_id'] {
		return this.guild_id;
	}

	/**
	 * The guild's preferred locale, if invoked in a guild.
	 */
	public get guild_locale(): T['guild_locale'] {
		return this[Data].guild_locale;
	}

	/**
	 * The guild's preferred locale, if invoked in a guild.
	 *
	 * @seealso {@link guild_locale} for the raw data.
	 */
	public get guildLocale(): T['guild_locale'] {
		return this.guild_locale;
	}

	/**
	 * The selected language of the invoking user.
	 */
	public get locale(): T['locale'] {
		return this[Data].locale;
	}

	/**
	 * Guild member data for the invoking user, including permissions.
	 *
	 * **This is only sent when an interaction is invoked in a guild**.
	 */
	public get member(): T['member'] {
		return this[Data].member;
	}

	/**
	 * A continuation token for responding to the interaction.
	 */
	public get token(): T['token'] {
		return this[Data].token;
	}

	/**
	 * User object for the invoking user.
	 *
	 * Discord sends `member` (with its nested `user`) in a guild and `user` in a DM, and never neither, so this always
	 * resolves for a payload that came from Discord.
	 *
	 * @remarks Use {@link inGuild} or {@link inDM} to narrow the context the interaction was sent from.
	 */
	public get user(): APIUser {
		const data = this[Data];
		return (data.member?.user ?? data.user) as APIUser;
	}

	/**
	 * Read-only property, always `1`.
	 */
	public get version(): T['version'] {
		return this[Data].version;
	}

	/**
	 * Determines whether or not the interaction was sent from a guild.
	 * @returns The casted interaction type.
	 */
	public inGuild(): this is InGuild<this> {
		return !isNullish(this.guild_id);
	}

	/**
	 * Determines whether or not the interaction was sent from a DM, that is, without a guild.
	 * @returns The casted interaction type.
	 */
	public inDM(): this is InDM<this> {
		return isNullish(this.guild_id);
	}

	/**
	 * Determines whether or not the interaction is a click on an overflow menu item.
	 * @returns The casted interaction type.
	 * @since 7.2.0
	 */
	public isMenuActionItem(): this is MessageComponentMenuActionItemInteraction {
		const data = this[Data];
		return data.type === InteractionType.MessageComponent && data.data.component_type === ComponentType.MenuActionItem;
	}

	/**
	 * Fetches the channel the interaction was sent from.
	 * @returns The fetched channel.
	 * @remarks **This requires REST to have a token.**
	 * @seealso {@link channel}.
	 */
	public async fetchChannel(): Promise<Result.Err<Error> | DiscordResult<APIChannel>> {
		if (isNullishOrEmpty(this.channel)) return err(new Error('The interaction was not sent from a channel'));
		return resultFromDiscord(this.rest.get(Routes.channel(this.channel.id)) as Promise<RESTGetAPIChannelResult>);
	}

	/**
	 * Fetches the channel the interaction was sent from.
	 * @returns The fetched channel.
	 * @remarks **This requires REST to have a token.**
	 */
	public async fetchGuild(): Promise<Result.Err<Error> | DiscordResult<APIGuild>> {
		if (isNullishOrEmpty(this.guildId)) return err(new Error('The interaction was not sent from a guild'));
		return resultFromDiscord(this.rest.get(Routes.guild(this.guildId)) as Promise<RESTGetAPIGuildResult>);
	}

	protected _sendReply(data: NonNullObject) {
		const response = this[Response];
		if (response.writableEnded) throw new Error('Cannot send response, the request has already been replied.');

		response.statusCode = HttpCodes.OK;
		return new Promise<void>((resolve) => {
			response.on('close', () => {
				resolve();
			});
			response.end(JSON.stringify(data));
		});
	}
}

export type InGuild<T extends BaseInteraction> = T & {
	get guild_id(): NonNullable<T['guild_id']>;
	get guildId(): NonNullable<T['guildId']>;
	get guild_locale(): NonNullable<T['guild_locale']>;
	get guildLocale(): NonNullable<T['guildLocale']>;
	get member(): NonNullable<T['member']>;
	get user(): NonNullable<T['member']>['user'];
};

export type InDM<T extends BaseInteraction> = T & {
	get guild_id(): undefined;
	get guildId(): undefined;
	get guild_locale(): undefined;
	get guildLocale(): undefined;
	get member(): undefined;
	get user(): APIUser;
};
