import { ApplicationCommandOptionType, ApplicationCommandType, type APIChatInputApplicationCommandInteractionData } from 'discord-api-types/v10';
import { Command, RegisterCommand, RegisterSubcommand, RegisterSubcommandGroup } from '../packages/http-framework/src/index.js';
import { makeCommand } from '../packages/http-framework-test-utils/src/commands.js';
import { defineBenchmarks } from './define.js';

@RegisterCommand({ name: 'tools', description: 'Benchmarks the router' })
class ToolsCommand extends Command {
	@RegisterSubcommand({ name: 'ping', description: 'Pings' })
	public runPing(interaction: Command.ChatInputInteraction) {
		return interaction.reply({ content: 'Pong!' });
	}

	@RegisterSubcommandGroup({ name: 'group', description: 'A group' })
	@RegisterSubcommand({ name: 'nested', description: 'Nested' }, 'group')
	public runNested(interaction: Command.ChatInputInteraction) {
		return interaction.reply({ content: 'Nested!' });
	}
}

const base: APIChatInputApplicationCommandInteractionData = { id: '1', name: 'tools', type: ApplicationCommandType.ChatInput };
const subcommand: APIChatInputApplicationCommandInteractionData = {
	...base,
	options: [{ name: 'ping', type: ApplicationCommandOptionType.Subcommand, options: [] }]
};
const grouped: APIChatInputApplicationCommandInteractionData = {
	...base,
	options: [
		{
			name: 'group',
			type: ApplicationCommandOptionType.SubcommandGroup,
			options: [{ name: 'nested', type: ApplicationCommandOptionType.Subcommand, options: [] }]
		}
	]
};

// `makeCommand` is typed against the built `@wolfstar/http-framework`, the command against its sources: two nominal types.
const make = () => makeCommand(ToolsCommand as never);

const command = make();
// Fail here, loudly, instead of inside a benchmark.
if (command.router.routeChatInputInteraction(grouped) !== 'runNested') throw new Error('The router did not resolve the subcommand group');

defineBenchmarks('router', {
	'build a command with subcommands': () => {
		make();
	},
	'route a top-level chat input interaction': () => {
		command.router.routeChatInputInteraction(base);
	},
	'route a subcommand': () => {
		command.router.routeChatInputInteraction(subcommand);
	},
	'route a subcommand inside a group': () => {
		command.router.routeChatInputInteraction(grouped);
	}
});
