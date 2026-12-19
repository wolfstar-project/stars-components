import { SlashCommandBuilder } from '@discordjs/builders';
import { ApplicationIntegrationType, InteractionContextType } from 'discord-api-types/v10';
import { setInfoAvailability } from '../src/lib/availability.js';

describe('setInfoAvailability', () => {
	test('GIVEN a command THEN it sends its contexts and integration types to Discord', () => {
		const body = setInfoAvailability(new SlashCommandBuilder().setName('info').setDescription('Info')).toJSON();

		expect(body.contexts).toEqual([InteractionContextType.Guild, InteractionContextType.BotDM, InteractionContextType.PrivateChannel]);
		expect(body.integration_types).toEqual([ApplicationIntegrationType.GuildInstall, ApplicationIntegrationType.UserInstall]);
	});
});
