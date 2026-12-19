import type { SlashCommandBuilder } from '@discordjs/builders';
import { ApplicationIntegrationType, InteractionContextType } from 'discord-api-types/v10';

/**
 * Makes `/info` available in servers, in direct messages with the bot and in other private channels, for a
 * server install and a user install. Without explicit contexts, Discord keeps the ones the command was
 * deployed with, and the registry sees a difference on `dm_permission` at every start.
 */
export function setInfoAvailability<T extends Pick<SlashCommandBuilder, 'setContexts' | 'setIntegrationTypes'>>(builder: T): T {
	builder.setContexts(InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel);
	builder.setIntegrationTypes(ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall);
	return builder;
}
