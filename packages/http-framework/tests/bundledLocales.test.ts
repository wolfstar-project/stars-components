import { getBundledLocales, ListenHostKey } from '../src/index.js';

describe('getBundledLocales', () => {
	const scope = globalThis as Record<symbol, unknown>;

	afterEach(() => {
		delete scope[ListenHostKey];
	});

	test('GIVEN no host, or one with no translations THEN resolves to null', async () => {
		expect(await getBundledLocales()).toBeNull();

		scope[ListenHostKey] = { adopt() {} };
		expect(await getBundledLocales()).toBeNull();

		scope[ListenHostKey] = { adopt() {}, locales: () => Promise.resolve(null) };
		expect(await getBundledLocales()).toBeNull();
	});

	test('GIVEN a host with translations THEN resolves to them', async () => {
		const locales = { 'en-US': { 'commands/ping': { name: 'ping' } } };
		scope[ListenHostKey] = { adopt() {}, locales: () => Promise.resolve(locales) };

		expect(await getBundledLocales()).toBe(locales);
	});
});
