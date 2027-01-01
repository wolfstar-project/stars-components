import { webcrypto } from 'node:crypto';
import { InteractionResponseType, InteractionType } from 'discord-api-types/v10';
import { Client } from '../src/lib/Client.js';
import { Command, RegisterCommand } from '../src/index.js';

async function generateDiscordKeyPair() {
	const { publicKey, privateKey } = (await webcrypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify'])) as CryptoKeyPair;
	const raw = Buffer.from(await webcrypto.subtle.exportKey('raw', publicKey));
	return { publicKeyHex: raw.toString('hex'), privateKey };
}

async function sign(privateKey: CryptoKey, timestamp: string, body: string): Promise<string> {
	const data = Buffer.from(`${timestamp}${body}`);
	const signature = await webcrypto.subtle.sign('Ed25519', privateKey, data);
	return Buffer.from(signature).toString('hex');
}

describe('Client#fetch', () => {
	test('verifies the signature and replies to a Ping the same way listen() does', async () => {
		const { publicKeyHex, privateKey } = await generateDiscordKeyPair();
		const client = new Client({ clientId: '1', discordToken: 'x', discordPublicKey: publicKeyHex });

		const timestamp = String(Math.floor(Date.now() / 1000));
		const body = JSON.stringify({ type: InteractionType.Ping });
		const signature = await sign(privateKey, timestamp, body);

		const response = await client.fetch(
			new Request('http://localhost/interactions', {
				method: 'POST',
				headers: { 'x-signature-ed25519': signature, 'x-signature-timestamp': timestamp, 'content-type': 'application/json' },
				body
			}),
			{ postPath: '/interactions' }
		);

		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ type: 1 });
		expect(response.headers.get('content-type')).toBe('application/json');
	});

	test('rejects a bad signature the same way listen() does', async () => {
		const { publicKeyHex } = await generateDiscordKeyPair();
		const client = new Client({ clientId: '1', discordToken: 'x', discordPublicKey: publicKeyHex });

		const response = await client.fetch(
			new Request('http://localhost/interactions', {
				method: 'POST',
				headers: { 'x-signature-ed25519': '00'.repeat(64), 'x-signature-timestamp': '0' },
				body: JSON.stringify({ type: InteractionType.Ping })
			}),
			{ postPath: '/interactions' }
		);

		expect(response.status).toBe(401);
	});

	test('404s outside the configured path, 405s on the wrong method', async () => {
		const { publicKeyHex } = await generateDiscordKeyPair();
		const client = new Client({ clientId: '1', discordToken: 'x', discordPublicKey: publicKeyHex });

		expect((await client.fetch(new Request('http://localhost/nope', { method: 'POST' }), { postPath: '/interactions' })).status).toBe(404);
		expect((await client.fetch(new Request('http://localhost/interactions', { method: 'GET' }), { postPath: '/interactions' })).status).toBe(405);
	});

	test('reuses the same imported key across calls', async () => {
		const { publicKeyHex, privateKey } = await generateDiscordKeyPair();
		const client = new Client({ clientId: '1', discordToken: 'x', discordPublicKey: publicKeyHex });

		for (let i = 0; i < 2; i++) {
			const timestamp = String(Math.floor(Date.now() / 1000));
			const body = JSON.stringify({ type: InteractionType.Ping });
			const signature = await sign(privateKey, timestamp, body);

			const response = await client.fetch(
				new Request('http://localhost/interactions', {
					method: 'POST',
					headers: { 'x-signature-ed25519': signature, 'x-signature-timestamp': timestamp, 'content-type': 'application/json' },
					body
				}),
				{ postPath: '/interactions' }
			);

			expect(response.status).toBe(200);
		}
	});

	describe('with a command that works on after its reply', () => {
		const steps: string[] = [];
		let finish!: () => void;
		let fail!: (error: Error) => void;

		@RegisterCommand((builder) => builder.setName('slow').setDescription('Replies, then works on'))
		class SlowCommand extends Command {
			public override async chatInputRun(interaction: Command.ChatInputInteraction) {
				await interaction.defer();
				steps.push('deferred');
				await new Promise<void>((resolve, reject) => {
					finish = resolve;
					fail = reject;
				});
				steps.push('finished');
			}
		}

		async function run(options: Client.ServerFetchOptions = {}, extra: object = {}) {
			steps.length = 0;
			const { publicKeyHex, privateKey } = await generateDiscordKeyPair();
			const client = new Client({ clientId: '1', discordToken: 'x', discordPublicKey: publicKeyHex, isolated: true });
			await client.container.stores.loadPiece({ name: 'slow', piece: SlowCommand, store: 'commands' });
			await client.load({ baseUserDirectory: null });

			const timestamp = String(Math.floor(Date.now() / 1000));
			const body = JSON.stringify({
				id: '1',
				application_id: '1',
				type: InteractionType.ApplicationCommand,
				token: 'token',
				version: 1,
				data: { id: '2', name: 'slow', type: 1 },
				user: { id: '3', username: 'user', discriminator: '0', avatar: null },
				entitlements: [],
				authorizing_integration_owners: {}
			});
			const request = new Request('http://localhost/', {
				method: 'POST',
				headers: { 'x-signature-ed25519': await sign(privateKey, timestamp, body), 'x-signature-timestamp': timestamp },
				body
			});
			const response = await client.fetch(Object.assign(request, extra), { postPath: '/', ...options });
			steps.push('responded');
			return { client, response };
		}

		test('responds when the command replies, before the command goes on', async () => {
			const { response } = await run();
			expect(await response.json()).toMatchObject({ type: InteractionResponseType.DeferredChannelMessageWithSource });

			await vi.waitFor(() => expect(steps).toEqual(['responded', 'deferred']));
			finish();
			await vi.waitFor(() => expect(steps).toEqual(['responded', 'deferred', 'finished']));
		});

		test.each(['option', 'request'])('gives the rest of the command to the waitUntil of the %s', async (source) => {
			const waitUntil = vi.fn<(promise: Promise<unknown>) => void>();
			await (source === 'option' ? run({ waitUntil }) : run({}, { waitUntil }));

			expect(waitUntil).toHaveBeenCalledOnce();
			await vi.waitFor(() => expect(steps).toContain('deferred'));
			finish();
			await waitUntil.mock.calls[0][0];
			expect(steps).toContain('finished');
		});

		test('logs an error nothing handles after the reply, and never rejects what it gives to waitUntil', async () => {
			const waitUntil = vi.fn<(promise: Promise<unknown>) => void>();
			const { client } = await run({ waitUntil });
			const log = vi.spyOn(client.logger, 'error').mockImplementation(() => {});
			await vi.waitFor(() => expect(steps).toContain('deferred'));
			const error = new Error('boom');
			fail(error);

			await expect(waitUntil.mock.calls[0][0]).resolves.toBeUndefined();
			expect(log).toHaveBeenCalledWith(expect.any(String), error);
		});
	});
});
