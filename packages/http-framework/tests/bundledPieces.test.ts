import { TestableClient } from '@wolfstar/http-framework-test-utils';
import { Piece, Store } from '@sapphire/pieces';
import { ApplicationCommandOptionType, ApplicationCommandType } from 'discord-api-types/v10';
import { Command, InteractionHandler, ListenHostKey, RegisterCommand, RegisterSubcommand, type BundledPieces } from '../src/index.js';

class PingCommand extends Command {}
@RegisterCommand((builder) => builder.setName('pong').setDescription('A registered command'))
class PongCommand extends Command {}

@RegisterCommand((builder) => builder.setName('group').setDescription('A command with a subcommand'))
class GroupCommand extends Command {
	@RegisterSubcommand((builder) => builder.setName('first').setDescription('A subcommand'))
	public runFirst() {}
}

class AlphaPiece extends Piece {}
class BetaPiece extends Piece {}

class AlphaStore extends Store<AlphaPiece> {
	public constructor() {
		super(AlphaPiece, { name: 'alphas' });
	}
}

class BetaStore extends Store<BetaPiece> {
	public constructor() {
		super(BetaPiece, { name: 'betas' });
	}
}

function bundle(modules: BundledPieces['modules']) {
	(globalThis as Record<symbol, unknown>)[ListenHostKey] = { adopt() {}, pieces: { root: '/bundle', modules } };
}

const later = () => new Promise((resolve) => setTimeout(resolve, 5));

describe('Client#load with the pieces of a bundle', () => {
	afterEach(() => {
		delete (globalThis as Record<symbol, unknown>)[ListenHostKey];
	});

	test('GIVEN a module in nested directories THEN its piece keeps its name and location', async () => {
		bundle({ 'commands/Tools/ping.js': async () => ({ PingCommand }) });
		const client = new TestableClient();
		await client.load();

		const command = client.container.stores.get('commands').get('ping')!;
		expect(command).toBeInstanceOf(PingCommand);
		expect(command.location.directories).toEqual(['Tools']);
	});

	test('GIVEN a file the stores skip THEN it is not imported', async () => {
		const shared = vi.fn(async () => ({}));
		bundle({ 'commands/_shared.js': shared, 'lib/util.js': shared });
		await new TestableClient().load();

		expect(shared).not.toHaveBeenCalled();
	});

	test('GIVEN stores that share a strategy THEN each one loads all of its pieces', async () => {
		const client = new TestableClient();
		const alphas = new AlphaStore();
		const betas = new BetaStore();
		client.container.stores.register(alphas as never).register(betas as never);
		expect(alphas.strategy).toBe(betas.strategy);

		const slow = (module: Record<string, unknown>) => async () => {
			await later();
			return module;
		};
		bundle({
			'alphas/one.js': slow({ One: class extends AlphaPiece {} }),
			'betas/one.js': slow({ One: class extends BetaPiece {} }),
			'betas/two.js': slow({ Two: class extends BetaPiece {} }),
			'betas/three.js': slow({ Three: class extends BetaPiece {} })
		});
		await client.load();

		expect([...alphas.keys()]).toEqual(['one']);
		expect([...betas.keys()]).toEqual(['one', 'two', 'three']);
	});

	test('GIVEN a module that throws THEN it is reported and the others are loaded', async () => {
		const error = new Error('boom');
		bundle({
			'commands/broken.js': async () => {
				throw error;
			},
			'commands/ping.js': async () => ({ PingCommand })
		});
		const client = new TestableClient();
		const commands = client.container.stores.get('commands');
		const onError = vi.spyOn(commands.strategy, 'onError').mockImplementation(() => {});
		await client.load();

		expect(onError).toHaveBeenCalledExactlyOnceWith(error, expect.stringContaining('broken.js'));
		expect(commands.has('ping')).toBe(true);
	});

	test('GIVEN baseUserDirectory null THEN the bundle is left alone', async () => {
		const ping = vi.fn(async () => ({ PingCommand }));
		bundle({ 'commands/ping.js': ping });
		await new TestableClient().load({ baseUserDirectory: null });

		expect(ping).not.toHaveBeenCalled();
	});

	test('GIVEN isolated clients that load at once THEN each one loads all of its pieces', async () => {
		const names = ['a', 'b', 'c', 'd', 'e'];
		const load = async () => {
			await later();
			return { Handler: class extends InteractionHandler {} };
		};
		bundle(Object.fromEntries(names.map((name) => [`interaction-handlers/${name}.js`, load])));
		const clients = [new TestableClient({ isolated: true }), new TestableClient({ isolated: true })];
		const loads = [clients[0].load()];
		// The first client ends while the second still has pieces to load:
		await new Promise((resolve) => setTimeout(resolve, 12));
		loads.push(clients[1].load());
		await Promise.all(loads);

		for (const client of clients) {
			expect([...client.container.stores.get('interaction-handlers').keys()]).toEqual(names);
			await client.destroy();
		}
	});

	test('GIVEN a reload THEN the pieces and their registrations are still there', async () => {
		bundle({ 'commands/pong.js': async () => ({ PongCommand }) });
		const client = new TestableClient({ isolated: true });
		await client.load();
		await client.registry.loadCommands(null);

		expect(client.container.stores.get('commands').has('pong')).toBe(true);
		expect(client.registry.toJSON().map(({ name }) => name)).toEqual(['pong']);
		await client.destroy();
	});

	test('GIVEN a command that is loaded again after it was unloaded THEN its router still finds its method', async () => {
		bundle({ 'commands/group.js': async () => ({ GroupCommand }) });
		const client = new TestableClient({ isolated: true });
		const commands = client.container.stores.get('commands');
		await client.load();
		await commands.unload('group');
		expect(client.registry.toJSON()).toEqual([]);
		await client.registry.loadCommands(null);

		const { router } = commands.get('group')!;
		expect(router.chatInputName).toBe('group');
		expect(
			router.routeChatInputInteraction({
				id: '1',
				name: 'group',
				type: ApplicationCommandType.ChatInput,
				options: [{ name: 'first', type: ApplicationCommandOptionType.Subcommand }]
			})
		).toBe('runFirst');
		await client.destroy();
	});

	test('GIVEN a command that is also given to loadPiece THEN it stays registered', async () => {
		bundle({ 'commands/pong.js': async () => ({ PongCommand }) });
		const client = new TestableClient({ isolated: true });
		await client.container.stores.loadPiece({ name: 'pong', piece: PongCommand, store: 'commands' });
		await client.load();

		expect(client.container.stores.get('commands').size).toBe(1);
		expect(client.registry.toJSON().map(({ name }) => name)).toEqual(['pong']);
		await client.destroy();
	});
});
