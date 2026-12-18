import { container } from '@sapphire/pieces';
import { TestableClient, type MockServerResponse } from '@wolfstar/http-framework-test-utils';
import { ComponentType, InteractionResponseType, InteractionType, MessageFlags } from 'discord-api-types/v10';
import {
	InteractionHandlerStore,
	makeInteraction,
	MessageComponentMenuActionItemInteraction,
	type InteractionHandler
} from '../../../../src/index.js';
import { MessageComponentButtonInteractionData, makeResponse } from '../../../shared.js';

const MenuActionItemData: MessageComponentMenuActionItemInteraction.Type = {
	...MessageComponentButtonInteractionData,
	data: { component_type: ComponentType.MenuActionItem, custom_id: 'automod.ban.123' }
};

function useHandler(name: string, run: InteractionHandler['run']) {
	const store = container.stores.get('interaction-handlers') as InteractionHandlerStore;
	const handler = { name, options: {}, run } as unknown as InteractionHandler;
	vi.spyOn(store, 'get').mockImplementation((key) => (key === name ? handler : undefined));
	return handler;
}

describe('Overflow menu action items', () => {
	let client: TestableClient;

	beforeEach(() => {
		client = new TestableClient();
		container.client = client;
		client.on('error', () => {});
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});

	test('GIVEN a menu action item payload THEN makeInteraction builds a MessageComponentMenuActionItemInteraction', () => {
		const interaction = makeInteraction(makeResponse(), MenuActionItemData);

		expect<MessageComponentMenuActionItemInteraction>(interaction).toBeInstanceOf(MessageComponentMenuActionItemInteraction);
		expect(interaction.customId).toBe('automod.ban.123');
		expect(interaction.message).toBe(MenuActionItemData.message);
		expect(interaction.resolved).toBeNull();
	});

	test('GIVEN a menu action item and a button THEN isMenuActionItem only accepts the menu action item', () => {
		expect(makeInteraction(makeResponse(), MenuActionItemData).isMenuActionItem()).toBe(true);
		expect(makeInteraction(makeResponse(), MessageComponentButtonInteractionData).isMenuActionItem()).toBe(false);
	});

	test('GIVEN a click on a menu action item THEN the handler named by its custom ID runs and answers it', async () => {
		const run = vi.fn((interaction: InteractionHandler.Interaction) =>
			interaction.isMenuActionItem() ? interaction.update({ content: 'Banned', flags: MessageFlags.IsComponentsV2 }) : null
		);
		useHandler('automod', run);
		const response = makeResponse();

		await client.handleHttpMessage(MenuActionItemData, response);

		expect(run).toHaveBeenCalledExactlyOnceWith(expect.any(MessageComponentMenuActionItemInteraction), ['ban', '123']);
		expect(response.statusCode).toBe(200);
		expect((response as unknown as MockServerResponse).getBodyAsJson()).toEqual({
			type: InteractionResponseType.UpdateMessage,
			data: { content: 'Banned', flags: MessageFlags.IsComponentsV2 }
		});
	});

	test('GIVEN a menu action item without a custom ID, as a Link item would be, THEN no handler runs and it answers 400', async () => {
		const run = vi.fn();
		useHandler('automod', run);
		const invalid = vi.fn();
		client.on('interactionHandlerNameInvalid', invalid);
		const response = makeResponse();
		const linkItem = { ...MenuActionItemData, data: { component_type: ComponentType.MenuActionItem } } as never;

		await client.handleHttpMessage(linkItem, response);

		expect(run).not.toHaveBeenCalled();
		expect(invalid).toHaveBeenCalledOnce();
		expect(response.statusCode).toBe(400);
	});

	test('GIVEN a component type the framework does not know THEN makeInteraction still throws', () => {
		const unknown = {
			...MenuActionItemData,
			type: InteractionType.MessageComponent,
			data: { component_type: ComponentType.OverflowMenu as unknown as ComponentType.MenuActionItem, custom_id: 'automod' }
		};

		expect(() => makeInteraction(makeResponse(), unknown)).toThrow('Unsupported message component interaction');
	});
});
