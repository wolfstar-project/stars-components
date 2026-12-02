import {
	ExperimentBucket,
	ExperimentClient,
	computePosition,
	murmurHash3,
	parseSnapshot,
	resolveDefinition,
	resolveFromSnapshot
} from '../src/index.js';
import type { ExperimentDefinition, ExperimentSnapshot } from '../src/index.js';

const Key = '20261202-logging-server-updated-v2';

function definition(overrides: Partial<ExperimentDefinition> = {}): ExperimentDefinition {
	return { id: Key, entityType: 'GUILD', enabled: true, rollout: 10_000, startDate: null, endDate: null, botId: null, overrides: [], ...overrides };
}

function snapshot(...experiments: ExperimentDefinition[]): ExperimentSnapshot {
	return { version: 1, generatedAt: '2026-12-02T00:00:00.000Z', experiments };
}

describe('murmurHash3', () => {
	// Known MurmurHash3 x86 32-bit values, so the assignment never drifts between the consumers.
	test.each([
		['', 0, 0],
		['', 1, 0x514e28b7],
		['a', 0, 0x3c2569b2],
		['ab', 0, 0x9bbfd75f],
		['abc', 0, 0xb3dd93fa],
		['abcd', 0, 0x43ed676a],
		['Hello, world!', 0, 0xc0363e43],
		['The quick brown fox jumps over the lazy dog', 0, 0x2e4ff723]
	])('hashes %j with seed %i', (key, seed, expected) => {
		expect(murmurHash3(key, seed)).toBe(expected);
	});

	test('the position of a guild is fixed, so every consumer assigns it alike', () => {
		// Computed with an independent implementation of MurmurHash3.
		expect(computePosition(Key, '123456789012345678')).toBe(5342);
	});

	test('positions stay inside the scale', () => {
		for (let i = 0; i < 1000; i++) {
			const position = computePosition(Key, `${1_000_000_000_000_000n + BigInt(i)}`);
			expect(position).toBeGreaterThanOrEqual(0);
			expect(position).toBeLessThan(10_000);
		}
	});

	test('a rollout of 50% lands near half of the guilds', () => {
		const eligible = Array.from({ length: 5000 }, (_, i) => `${800_000_000_000_000_000n + BigInt(i) * 7919n}`).filter(
			(id) => resolveDefinition(definition({ rollout: 5000 }), 'guild', id).bucket === ExperimentBucket.Eligible
		).length;
		expect(eligible).toBeGreaterThan(2300);
		expect(eligible).toBeLessThan(2700);
	});
});

describe('resolveDefinition', () => {
	const now = new Date('2026-12-02T12:00:00.000Z');

	test('a disabled experiment is not eligible', () => {
		expect(resolveDefinition(definition({ enabled: false }), 'guild', '1', now)).toEqual({
			bucket: ExperimentBucket.NotEligible,
			source: 'disabled'
		});
	});

	test('a guild experiment does not resolve for a user, a BOTH one does', () => {
		expect(resolveDefinition(definition(), 'user', '1', now).source).toBe('disabled');
		expect(resolveDefinition(definition({ entityType: 'BOTH' }), 'user', '1', now)).toEqual({
			bucket: ExperimentBucket.Eligible,
			source: 'hash'
		});
	});

	test('the window opens and closes', () => {
		expect(resolveDefinition(definition({ startDate: '2026-12-03T00:00:00.000Z' }), 'guild', '1', now).source).toBe('disabled');
		expect(resolveDefinition(definition({ endDate: '2026-12-01T00:00:00.000Z' }), 'guild', '1', now).source).toBe('expired');
	});

	test('an override beats a rollout of zero and a rollout of everyone', () => {
		const on = definition({ rollout: 0, overrides: [{ entityType: 'GUILD', entityId: '1', bucket: ExperimentBucket.Override }] });
		const off = definition({ rollout: 10_000, overrides: [{ entityType: 'GUILD', entityId: '1', bucket: ExperimentBucket.NotEligible }] });
		expect(resolveDefinition(on, 'guild', '1', now)).toEqual({ bucket: ExperimentBucket.Override, source: 'override' });
		expect(resolveDefinition(off, 'guild', '1', now)).toEqual({ bucket: ExperimentBucket.NotEligible, source: 'override' });
	});

	test('an override of a user does not apply to a guild with the same id', () => {
		const user = definition({
			entityType: 'BOTH',
			rollout: 0,
			overrides: [{ entityType: 'USER', entityId: '1', bucket: ExperimentBucket.Override }]
		});
		expect(resolveDefinition(user, 'guild', '1', now).bucket).toBe(ExperimentBucket.NotEligible);
		expect(resolveDefinition(user, 'user', '1', now).bucket).toBe(ExperimentBucket.Override);
	});

	test('a rollout of zero assigns nobody', () => {
		expect(resolveDefinition(definition({ rollout: 0 }), 'guild', '1', now).bucket).toBe(ExperimentBucket.NotEligible);
	});
});

describe('resolveFromSnapshot', () => {
	test('an unknown experiment or a missing snapshot is not eligible', () => {
		expect(resolveFromSnapshot(snapshot(), Key, 'guild', '1').bucket).toBe(ExperimentBucket.NotEligible);
		expect(resolveFromSnapshot(null, Key, 'guild', '1').bucket).toBe(ExperimentBucket.NotEligible);
	});

	test('an experiment of one bot does not leak to another', () => {
		const scoped = snapshot(definition({ botId: 'wolfstar' }));
		expect(resolveFromSnapshot(scoped, Key, 'guild', '1', { botId: 'wolfstar' }).bucket).toBe(ExperimentBucket.Eligible);
		expect(resolveFromSnapshot(scoped, Key, 'guild', '1', { botId: 'staryl' }).bucket).toBe(ExperimentBucket.NotEligible);
		expect(resolveFromSnapshot(scoped, Key, 'guild', '1').bucket).toBe(ExperimentBucket.NotEligible);
	});

	test('a global experiment applies to every bot', () => {
		expect(resolveFromSnapshot(snapshot(definition()), Key, 'guild', '1', { botId: 'staryl' }).bucket).toBe(ExperimentBucket.Eligible);
	});
});

describe('parseSnapshot', () => {
	test('reads what Ring sends', () => {
		const sent = snapshot(definition({ overrides: [{ entityType: 'GUILD', entityId: '1', bucket: ExperimentBucket.Override }] }));
		expect(parseSnapshot(JSON.parse(JSON.stringify(sent)))).toEqual(sent);
	});

	test.each([null, 'x', [], {}, { version: 2, generatedAt: '', experiments: [] }])('refuses %j', (value) => {
		expect(parseSnapshot(value)).toBeNull();
	});

	test('leaves a broken experiment out and a broken override', () => {
		const parsed = parseSnapshot({
			version: 1,
			generatedAt: '2026-12-02T00:00:00.000Z',
			experiments: [
				{ ...definition(), rollout: 20_000 },
				{
					...definition({ id: 'ok' }),
					overrides: [
						{ entityType: 'GUILD', entityId: '1', bucket: 9 },
						{ entityType: 'USER', entityId: '2', bucket: 0 }
					]
				}
			]
		});
		expect(parsed?.experiments.map((experiment) => experiment.id)).toEqual(['ok']);
		expect(parsed?.experiments[0]?.overrides).toEqual([{ entityType: 'USER', entityId: '2', bucket: 0 }]);
	});
});

describe('ExperimentClient', () => {
	const json = (body: unknown, init: ResponseInit = {}) => new Response(JSON.stringify(body), { status: 200, ...init });

	test('is not eligible before the first read, and after one that failed', async () => {
		const errors: unknown[] = [];
		const client = new ExperimentClient({
			url: 'https://ring.test/experiments/snapshot',
			token: 't',
			fetch: () => Promise.reject(new Error('offline')),
			onError: (error) => errors.push(error)
		});
		await client.refresh();
		expect(client.loaded).toBe(false);
		expect(client.isEligible(Key, 'guild', '1')).toBe(false);
		expect(errors).toHaveLength(1);
	});

	test('sends the token, the scope and the etag, and keeps the snapshot on 304 and on errors', async () => {
		const calls: { url: string; headers: Record<string, string> }[] = [];
		const answers = [
			() => json(snapshot(definition()), { headers: { etag: '"v1"' } }),
			() => new Response(null, { status: 304 }),
			() => new Response('no', { status: 500 })
		];
		const client = new ExperimentClient({
			url: 'https://ring.test/experiments/snapshot',
			token: 'secret',
			botId: 'wolfstar',
			fetch: (input, init) => {
				calls.push({ url: String(input), headers: init?.headers as Record<string, string> });
				return Promise.resolve(answers[calls.length - 1]!());
			}
		});

		expect(await client.refresh()).toBe(true);
		expect(await client.refresh()).toBe(false);
		expect(await client.refresh()).toBe(false);

		expect(calls[0]).toMatchObject({ url: 'https://ring.test/experiments/snapshot?botId=wolfstar', headers: { authorization: 'secret' } });
		expect(calls[0]?.headers['if-none-match']).toBeUndefined();
		expect(calls[1]?.headers['if-none-match']).toBe('"v1"');
		expect(client.isEligible(Key, 'guild', '1')).toBe(true);
	});

	test('overlapping reads share one request', async () => {
		let count = 0;
		const client = new ExperimentClient({
			url: 'https://ring.test/experiments/snapshot',
			token: 't',
			fetch: () => {
				count++;
				return Promise.resolve(json(snapshot(definition())));
			}
		});
		await Promise.all([client.refresh(), client.refresh(), client.refresh()]);
		expect(count).toBe(1);
	});

	test('a body that is no snapshot is an error and changes nothing', async () => {
		const errors: unknown[] = [];
		const client = new ExperimentClient({
			url: 'https://ring.test/s',
			token: 't',
			fetch: () => Promise.resolve(json({ nope: true })),
			onError: (e) => errors.push(e)
		});
		expect(await client.refresh()).toBe(false);
		expect(client.loaded).toBe(false);
		expect(errors).toHaveLength(1);
	});

	describe('start and stop', () => {
		afterEach(() => vi.useRealTimers());

		test('reads at once, again on every interval, and stops', async () => {
			vi.useFakeTimers();
			let count = 0;
			const client = new ExperimentClient({
				url: 'https://ring.test/experiments/snapshot',
				token: 't',
				refreshInterval: 1000,
				fetch: () => {
					count++;
					return Promise.resolve(json(snapshot(definition())));
				}
			});

			await client.start();
			expect(count).toBe(1);
			expect(client.isEligible(Key, 'guild', '1')).toBe(true);

			await vi.advanceTimersByTimeAsync(2000);
			expect(count).toBe(3);

			client.stop();
			await vi.advanceTimersByTimeAsync(5000);
			expect(count).toBe(3);
		});

		test('a second start waits for the first read instead of returning early', async () => {
			let release: () => void = () => {};
			const gate = new Promise<void>((resolve) => (release = resolve));
			const client = new ExperimentClient({
				url: 'https://ring.test/experiments/snapshot',
				token: 't',
				fetch: async () => {
					await gate;
					return json(snapshot(definition()));
				}
			});

			const first = client.start();
			let secondDone = false;
			const second = client.start().then(() => (secondDone = true));
			await Promise.resolve();
			expect(secondDone).toBe(false);

			release();
			await Promise.all([first, second]);
			expect(client.loaded).toBe(true);
			client.stop();
		});
	});
});
