import { TestableClient } from '@wolfstar/http-framework-test-utils';
import { Piece, Store } from '@sapphire/pieces';
import { Command, ListenHostKey, type BundledPieces } from '../src/index.js';

class PingCommand extends Command {}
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
		expect(Object.hasOwn(alphas.strategy, 'preload')).toBe(false);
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
});
