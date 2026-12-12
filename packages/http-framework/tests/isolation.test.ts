import { webcrypto } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { InteractionResponseType, InteractionType, Routes, type APIChatInputApplicationCommandInteraction } from 'discord-api-types/v10';
import { Client, ClientManager, Command, container, Events, Listener, Precondition, type ClientOptions } from '../src/index.js';
import { ChatInputApplicationCommandInteractionData } from './shared.js';

interface App {
	client: Client;
	privateKey: CryptoKey;
}

async function generateKeyPair() {
	const { publicKey, privateKey } = (await webcrypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify'])) as CryptoKeyPair;
	const raw = Buffer.from(await webcrypto.subtle.exportKey('raw', publicKey));
	return { publicKeyHex: raw.toString('hex'), privateKey };
}

async function makeApp(id: string, options: Partial<ClientOptions> = {}): Promise<App> {
	const { publicKeyHex, privateKey } = await generateKeyPair();
	const client = new Client({ isolated: true, clientId: id, discordToken: `token-${id}`, discordPublicKey: publicKeyHex, ...options });
	return { client, privateKey };
}

/** A `ping` command answering with `label`, a new class per call, the way each client loads its own module. */
function pingCommand(label: string) {
	return class PingCommand extends Command {
		public override registerApplicationCommands(registry: Command.Registry) {
			registry.registerChatInputCommand({ name: 'ping', description: `Ping ${label}` });
		}

		public override async chatInputRun(interaction: Command.ChatInputInteraction) {
			await interaction.reply({ content: label });
			await interaction.followup({ content: `${label} follow-up` });
		}
	};
}

async function loadPing(app: App, label: string) {
	await app.client.container.stores.loadPiece({ store: 'commands', name: 'ping', piece: pingCommand(label) });
	await app.client.load({ baseUserDirectory: null });
}

function interaction(applicationId: string): APIChatInputApplicationCommandInteraction {
	return {
		...ChatInputApplicationCommandInteractionData,
		application_id: applicationId,
		token: `interaction-token-${applicationId}`,
		data: { ...ChatInputApplicationCommandInteractionData.data, name: 'ping' }
	};
}

async function signedRequest(url: string, privateKey: CryptoKey, payload: unknown): Promise<Request> {
	const timestamp = String(Math.floor(Date.now() / 1000));
	const body = JSON.stringify(payload);
	const signature = Buffer.from(await webcrypto.subtle.sign('Ed25519', privateKey, Buffer.from(`${timestamp}${body}`))).toString('hex');
	return new Request(url, {
		method: 'POST',
		headers: { 'x-signature-ed25519': signature, 'x-signature-timestamp': timestamp, 'content-type': 'application/json' },
		body
	});
}

function stubFollowups(app: App) {
	return vi.spyOn(app.client.rest, 'post').mockResolvedValue({ id: '1', content: '' });
}

describe('isolated clients', () => {
	const managers: ClientManager[] = [];
	afterEach(async () => {
		await Promise.all(managers.splice(0).map((manager) => manager.destroy()));
		vi.restoreAllMocks();
	});

	function manage(routes: ConstructorParameters<typeof ClientManager>[0]) {
		const manager = new ClientManager(routes);
		managers.push(manager);
		return manager;
	}

	test('GIVEN an isolated client THEN the global container keeps its own client, REST and registry', async () => {
		const globalClient = container.client;
		const globalRest = container.rest;
		const { client } = await makeApp('100');

		expect(client.isolated).toBe(true);
		expect(container.client).toBe(globalClient);
		expect(container.rest).toBe(globalRest);
		expect(client.container.client).toBe(client);
		expect(client.rest).not.toBe(globalRest);
		expect(client.registry).not.toBe(container.applicationCommandRegistry);
		expect(client.registry.isolated).toBe(true);
		expect(client.container.stores.get('commands')).not.toBe(container.stores.get('commands'));
	});

	test('GIVEN two apps with the same command name THEN each runs its own handler and follows up with its own token', async () => {
		const alpha = await makeApp('200');
		const beta = await makeApp('201');
		await loadPing(alpha, 'alpha');
		await loadPing(beta, 'beta');
		const alphaPost = stubFollowups(alpha);
		const betaPost = stubFollowups(beta);
		const manager = manage({ routes: { '/alpha': alpha.client, '/beta': beta.client } });

		const alphaResponse = await manager.fetch(await signedRequest('http://localhost/alpha', alpha.privateKey, interaction('200')));
		const betaResponse = await manager.fetch(await signedRequest('http://localhost/beta', beta.privateKey, interaction('201')));

		expect(alphaResponse.status).toBe(200);
		expect(await alphaResponse.json()).toEqual({ type: InteractionResponseType.ChannelMessageWithSource, data: { content: 'alpha' } });
		expect(betaResponse.status).toBe(200);
		expect(await betaResponse.json()).toEqual({ type: InteractionResponseType.ChannelMessageWithSource, data: { content: 'beta' } });

		expect(alphaPost).toHaveBeenCalledOnce();
		expect(alphaPost).toHaveBeenCalledWith(
			Routes.webhook('200', 'interaction-token-200'),
			expect.objectContaining({ body: { content: 'alpha follow-up' } })
		);
		expect(betaPost).toHaveBeenCalledOnce();
		expect(betaPost).toHaveBeenCalledWith(
			Routes.webhook('201', 'interaction-token-201'),
			expect.objectContaining({ body: { content: 'beta follow-up' } })
		);
	});

	test("GIVEN a request signed with one app's key on the other app's route THEN it is rejected", async () => {
		const alpha = await makeApp('300');
		const beta = await makeApp('301');
		await loadPing(alpha, 'alpha');
		await loadPing(beta, 'beta');
		const betaRun = vi.fn();
		beta.client.on(Events.CommandRun, betaRun);
		const manager = manage({ routes: { '/alpha': alpha.client, '/beta': beta.client } });

		const response = await manager.fetch(await signedRequest('http://localhost/beta', alpha.privateKey, interaction('300')));

		expect(response.status).toBe(401);
		expect(betaRun).not.toHaveBeenCalled();
	});

	test('GIVEN a listener loaded into one app THEN it only hears that app', async () => {
		const alpha = await makeApp('400');
		const beta = await makeApp('401');
		const heard = vi.fn();
		class RunListener extends Listener {
			public constructor(context: Listener.LoaderContext, options: Listener.Options) {
				super(context, { ...options, event: Events.CommandRun });
			}

			public run() {
				heard(this.container.client.id);
			}
		}
		await alpha.client.container.stores.loadPiece({ store: 'listeners', name: 'run', piece: RunListener });
		await loadPing(alpha, 'alpha');
		await loadPing(beta, 'beta');
		stubFollowups(alpha);
		stubFollowups(beta);
		const manager = manage({ routes: { '/alpha': alpha.client, '/beta': beta.client } });

		await manager.fetch(await signedRequest('http://localhost/beta', beta.privateKey, interaction('401')));
		expect(heard).not.toHaveBeenCalled();

		await manager.fetch(await signedRequest('http://localhost/alpha', alpha.privateKey, interaction('400')));
		expect(heard).toHaveBeenCalledExactlyOnceWith('400');
	});

	test("GIVEN a global precondition in one app THEN it only gates that app's commands", async () => {
		const alpha = await makeApp('450');
		const beta = await makeApp('451');
		class LockedPrecondition extends Precondition {
			public constructor(context: Precondition.LoaderContext, options: Precondition.Options) {
				super(context, { ...options, position: 0 });
			}

			public override chatInputRun() {
				return this.error({ message: 'Locked' });
			}
		}
		await beta.client.container.stores.loadPiece({ store: 'preconditions', name: 'locked', piece: LockedPrecondition });
		await loadPing(alpha, 'alpha');
		await loadPing(beta, 'beta');
		stubFollowups(alpha);
		const alphaDenied = vi.fn();
		const betaDenied = vi.fn();
		alpha.client.on(Events.ChatInputCommandDenied, alphaDenied);
		beta.client.on(Events.ChatInputCommandDenied, betaDenied);
		// A denial still answers through `handleError`, which emits `error`: an emitter without a listener would throw.
		beta.client.on(Events.Error, () => undefined);
		const manager = manage({ routes: { '/alpha': alpha.client, '/beta': beta.client } });

		const alphaResponse = await manager.fetch(await signedRequest('http://localhost/alpha', alpha.privateKey, interaction('450')));
		await manager.fetch(await signedRequest('http://localhost/beta', beta.privateKey, interaction('451')));

		expect(await alphaResponse.json()).toEqual({ type: InteractionResponseType.ChannelMessageWithSource, data: { content: 'alpha' } });
		expect(alphaDenied).not.toHaveBeenCalled();
		expect(betaDenied).toHaveBeenCalledOnce();
	});

	test('GIVEN two apps THEN each registry pushes only its own commands with its own credentials', async () => {
		const alpha = await makeApp('500');
		const beta = await makeApp('501');
		await loadPing(alpha, 'alpha');
		await loadPing(beta, 'beta');
		const alphaPut = vi.spyOn(alpha.client.rest, 'put').mockResolvedValue([]);
		const betaPut = vi.spyOn(beta.client.rest, 'put').mockResolvedValue([]);

		await alpha.client.registry.pushGlobalCommands();

		expect(alpha.client.registry.toJSON()).toEqual([expect.objectContaining({ name: 'ping', description: 'Ping alpha' })]);
		expect(beta.client.registry.toJSON()).toEqual([expect.objectContaining({ name: 'ping', description: 'Ping beta' })]);
		expect(alphaPut).toHaveBeenCalledExactlyOnceWith(Routes.applicationCommands('500'), {
			body: [expect.objectContaining({ description: 'Ping alpha' })],
			authPrefix: 'Bot'
		});
		expect(betaPut).not.toHaveBeenCalled();
	});

	test('GIVEN one app is removed THEN the other keeps serving', async () => {
		const alpha = await makeApp('600');
		const beta = await makeApp('601');
		await loadPing(alpha, 'alpha');
		await loadPing(beta, 'beta');
		stubFollowups(beta);
		const manager = manage({ routes: { '/alpha': alpha.client, '/beta': beta.client } });

		expect(await manager.remove('/alpha')).toBe(true);

		expect((await manager.fetch(await signedRequest('http://localhost/alpha', alpha.privateKey, interaction('600')))).status).toBe(404);
		expect(alpha.client.container.stores.get('commands').size).toBe(0);
		expect(alpha.client.registry.toJSON()).toEqual([]);
		const response = await manager.fetch(await signedRequest('http://localhost/beta', beta.privateKey, interaction('601')));
		expect(await response.json()).toEqual({ type: InteractionResponseType.ChannelMessageWithSource, data: { content: 'beta' } });
		expect(beta.client.registry.toJSON()).toEqual([expect.objectContaining({ description: 'Ping beta' })]);
	});

	test('GIVEN one app is reconfigured THEN only its route takes the new key and handlers', async () => {
		const alpha = await makeApp('700');
		const beta = await makeApp('701');
		const betaNext = await makeApp('701');
		await loadPing(alpha, 'alpha');
		await loadPing(beta, 'beta');
		await loadPing(betaNext, 'beta v2');
		stubFollowups(alpha);
		stubFollowups(betaNext);
		const manager = manage({ routes: { '/alpha': alpha.client, '/beta': beta.client } });

		await manager.set('/beta', betaNext.client);

		expect(beta.client.container.stores.get('commands').size).toBe(0);
		expect((await manager.fetch(await signedRequest('http://localhost/beta', beta.privateKey, interaction('701')))).status).toBe(401);
		const next = await manager.fetch(await signedRequest('http://localhost/beta', betaNext.privateKey, interaction('701')));
		expect(await next.json()).toEqual({ type: InteractionResponseType.ChannelMessageWithSource, data: { content: 'beta v2' } });
		const unchanged = await manager.fetch(await signedRequest('http://localhost/alpha', alpha.privateKey, interaction('700')));
		expect(await unchanged.json()).toEqual({ type: InteractionResponseType.ChannelMessageWithSource, data: { content: 'alpha' } });
	});

	test('GIVEN a manager listening on node:http THEN it routes by path', async () => {
		const alpha = await makeApp('800');
		const beta = await makeApp('801');
		await loadPing(alpha, 'alpha');
		await loadPing(beta, 'beta');
		stubFollowups(alpha);
		const manager = manage({ routes: { '/alpha': alpha.client, '/beta': beta.client } });
		const server = await manager.listen({ port: 0, address: '127.0.0.1' });
		const { port } = server.address() as AddressInfo;

		const ping = await fetch(await signedRequest(`http://127.0.0.1:${port}/alpha`, alpha.privateKey, { type: InteractionType.Ping }));
		const command = await fetch(await signedRequest(`http://127.0.0.1:${port}/alpha`, alpha.privateKey, interaction('800')));
		const missing = await fetch(`http://127.0.0.1:${port}/gamma`, { method: 'POST' });

		expect(await ping.json()).toEqual({ type: InteractionResponseType.Pong });
		expect(await command.json()).toEqual({ type: InteractionResponseType.ChannelMessageWithSource, data: { content: 'alpha' } });
		expect(missing.status).toBe(404);
	});

	test('GIVEN two clients sharing the global container THEN the manager refuses the second one', async () => {
		const { publicKeyHex } = await generateKeyPair();
		const first = new Client({ clientId: '900', discordToken: 'a', discordPublicKey: publicKeyHex });
		const second = new Client({ clientId: '901', discordToken: 'b', discordPublicKey: publicKeyHex });
		const manager = manage({ routes: { '/first': first } });

		expect(() => manager.set('/second', second)).toThrow("The client for '/second' must be isolated");
		expect(() => manager.set('second' as never, second)).toThrow(TypeError);
	});
});
