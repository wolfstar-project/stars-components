import { Store } from '@sapphire/pieces';
import { Result } from '@sapphire/result';
import type { Awaitable } from '@sapphire/utilities';
import {
	ApplicationCommandType,
	type APIApplicationCommandAutocompleteInteraction,
	type APIApplicationCommandInteraction,
	type APIApplicationCommandInteractionData,
	type APIPrimaryEntryPointCommandInteraction
} from 'discord-api-types/v10';
import type { ServerResponse } from 'node:http';
import { Events, type ClientEventAutocompleteContext, type ClientEventCommandContext } from '../ClientEvents.js';
import { HttpCodes } from '../api/HttpCodes.js';
import { isUserError } from '../errors/UserError.js';
import {
	transformAutocompleteInteraction,
	transformInteraction,
	transformMessageInteraction,
	transformUserInteraction
} from '../interactions/index.js';
import { handleError, makeInteraction } from '../interactions/utils/util.js';
import { ErrorMessages } from '../utils/constants.js';
import { runPreconditions } from '../utils/preconditions.js';
import { Command } from './Command.js';
import { CommandLoaderStrategy } from './CommandLoaderStrategy.js';
import { CommandStoreRouter } from './CommandStoreRouter.js';

export class CommandStore extends Store<Command, 'commands'> {
	/**
	 * The router instance for handling commands in the CommandStore.
	 *
	 * @since 2.0.0
	 */
	public router = new CommandStoreRouter();

	public constructor() {
		super(Command, { name: 'commands', strategy: new CommandLoaderStrategy() });
	}

	/**
	 * Runs an application command.
	 *
	 * @since 1.0.0
	 * @param response - The server response object.
	 * @param interaction - The API application command interaction object.
	 * @returns A promise that resolves to the server response.
	 */
	public async runApplicationCommand(
		response: ServerResponse,
		interaction: Exclude<APIApplicationCommandInteraction, APIPrimaryEntryPointCommandInteraction>
	): Promise<ServerResponse> {
		const command = this.router.get(interaction);
		if (!command) {
			this.container.client.emit(Events.CommandNameUnknown, interaction, response);
			response.statusCode = HttpCodes.NotImplemented;
			return response.end(ErrorMessages.UnknownCommandName);
		}

		const context = { command, interaction, response };
		const method = this.#routeCommandMethodName(command, interaction.data);
		if (!method) {
			this.container.client.emit(Events.CommandMethodUnknown, context);
			response.statusCode = HttpCodes.NotImplemented;
			return response.end(ErrorMessages.UnknownCommandHandler);
		}

		const kind = interaction.data.type === ApplicationCommandType.ChatInput ? 'chatInput' : 'contextMenu';
		if (kind === 'chatInput') this.container.client.emit(Events.PreChatInputCommandRun, context);
		else this.container.client.emit(Events.PreContextMenuCommandRun, context);

		const checked = await Result.fromAsync(async () => {
			const commandInteraction = makeInteraction(response, interaction, this.container.client);
			const preconditions = await runPreconditions(command, kind, commandInteraction, this.container.stores.get('preconditions'));
			// Rethrown so that a denial takes the same route as a `UserError` thrown by the command itself.
			if (preconditions.isErr()) throw preconditions.unwrapErr();

			return commandInteraction;
		});

		if (checked.isErr()) {
			const error = checked.unwrapErr();
			this.#emitCommandFailure(error, context);
			handleError(response, error, this.container.client);
			this.container.client.emit(Events.CommandFinish, context);
			return response;
		}

		if (kind === 'chatInput') this.container.client.emit(Events.ChatInputCommandAccepted, context);
		else this.container.client.emit(Events.ContextMenuCommandAccepted, context);

		this.container.client.emit(Events.CommandRun, context);
		const result = await Result.fromAsync(() => this.#runCommandMethod(command, method, checked.unwrap()));
		result
			.inspect((value) => this.container.client.emit(Events.CommandSuccess, context, value))
			.inspectErr((error) => (this.#emitCommandFailure(error, context), handleError(response, error, this.container.client)));

		this.container.client.emit(Events.CommandFinish, context);
		return response;
	}

	/**
	 * Runs the application command autocomplete.
	 *
	 * @since 1.0.0
	 * @param response - The server response object.
	 * @param interaction - The API application command autocomplete interaction object.
	 * @returns A promise that resolves to the server response.
	 */
	public async runApplicationCommandAutocomplete(
		response: ServerResponse,
		interaction: APIApplicationCommandAutocompleteInteraction
	): Promise<ServerResponse> {
		if (!interaction.data?.name) {
			this.container.client.emit(Events.CommandNameMissing, interaction, response);
			response.statusCode = HttpCodes.BadRequest;
			return response.end(ErrorMessages.MissingCommandName);
		}

		const command = this.router.getChatInput(interaction.data.name);
		if (!command) {
			this.container.client.emit(Events.CommandNameUnknown, interaction, response);
			response.statusCode = HttpCodes.NotImplemented;
			return response.end(ErrorMessages.UnknownCommandName);
		}

		const context = { command, interaction, response };
		const options = transformAutocompleteInteraction(interaction.data.resolved ?? {}, interaction.data.options);

		const checked = await Result.fromAsync(async () => {
			const autocompleteInteraction = makeInteraction(response, interaction, this.container.client);
			const preconditions = await runPreconditions(
				command,
				'autocomplete',
				autocompleteInteraction,
				this.container.stores.get('preconditions')
			);
			if (preconditions.isErr()) throw preconditions.unwrapErr();

			return autocompleteInteraction;
		});

		if (checked.isErr()) {
			this.#emitAutocompleteFailure(checked.unwrapErr(), context, response);
			this.container.client.emit(Events.AutocompleteFinish, context);
			return response;
		}

		this.container.client.emit(Events.AutocompleteAccepted, context);
		this.container.client.emit(Events.AutocompleteRun, context);
		const result = await Result.fromAsync(() => command.autocompleteRun(checked.unwrap(), options));
		result
			.inspect((value) => this.container.client.emit(Events.AutocompleteSuccess, context, value))
			.inspectErr((error) => this.#emitAutocompleteFailure(error, context, response));

		this.container.client.emit(Events.AutocompleteFinish, context);
		return response;
	}

	/**
	 * Emits `autocompleteDenied` for a {@link UserError} and `autocompleteError` otherwise, then replies as for any
	 * other thrown error.
	 *
	 * @param error - The value that was thrown.
	 * @param context - The context of the run.
	 * @param response - The server response object.
	 */
	#emitAutocompleteFailure(error: unknown, context: ClientEventAutocompleteContext, response: ServerResponse): void {
		if (isUserError(error)) this.container.client.emit(Events.AutocompleteDenied, error, context);
		else this.container.client.emit(Events.AutocompleteError, error, context);
		handleError(response, error, this.container.client);
	}

	/**
	 * Emits the event matching a failed command run: a `*Denied` one for a {@link UserError}, `commandError` otherwise.
	 *
	 * @param error - The value the command threw.
	 * @param context - The context of the run.
	 */
	#emitCommandFailure(error: unknown, context: ClientEventCommandContext): void {
		if (!isUserError(error)) {
			this.container.client.emit(Events.CommandError, error, context);
		} else if (context.interaction.data.type === ApplicationCommandType.ChatInput) {
			this.container.client.emit(Events.ChatInputCommandDenied, error, context);
		} else {
			this.container.client.emit(Events.ContextMenuCommandDenied, error, context);
		}
	}

	/**
	 * Executes a command method on a command object.
	 *
	 * @since 1.0.0
	 * @param command - The command object.
	 * @param method - The name of the method to execute.
	 * @param interaction - The application command interaction.
	 * @returns A promise that resolves to the result of the method execution.
	 */
	#runCommandMethod(command: Command, method: string, interaction: Command.ApplicationCommandInteraction): Awaitable<unknown> {
		return Reflect.apply(Reflect.get(command, method), command, [interaction, this.#createArguments(interaction.data)]);
	}

	/**
	 * Determines the method name to route a command based on the type of interaction data.
	 *
	 * @since 1.0.0
	 * @param command - The command object.
	 * @param data - The interaction data.
	 * @returns The method name to route the command, or null if no method is found.
	 * @throws Error - If the interaction data type is not recognized.
	 */
	#routeCommandMethodName(command: Command, data: Command.ApplicationCommandInteraction['data']): string | null {
		switch (data.type) {
			case ApplicationCommandType.ChatInput:
				return command.router.routeChatInputInteraction(data);
			case ApplicationCommandType.User:
			case ApplicationCommandType.Message:
				return command.router.routeContextMenuInteraction(data);
			default:
				throw new Error('Unreachable');
		}
	}

	/**
	 * Creates arguments based on the provided {@linkcode APIApplicationCommandInteractionData}.
	 *
	 * @since 1.0.0
	 * @param data The {@linkcode APIApplicationCommandInteractionData} object.
	 * @returns The transformed arguments based on the interaction data.
	 * @throws Error - If the {@linkcode ApplicationCommandType} is unsupported.
	 */
	#createArguments(data: APIApplicationCommandInteractionData) {
		switch (data.type) {
			case ApplicationCommandType.ChatInput:
				return transformInteraction(data.resolved ?? {}, data.options ?? []);
			case ApplicationCommandType.User:
				return transformUserInteraction(data);
			case ApplicationCommandType.Message:
				return transformMessageInteraction(data);
			default:
				throw new Error('Unknown ApplicationCommandType');
		}
	}
}
