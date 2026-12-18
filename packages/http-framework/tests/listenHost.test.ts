import { TestableClient } from '@wolfstar/http-framework-test-utils';
import { Client, ListenHostKey, definePlugin, type ListenHost } from '../src/index.js';

describe('Client#listen with a listen host', () => {
	afterEach(() => {
		Client.plugins.registry.clear();
		delete (globalThis as Record<symbol, unknown>)[ListenHostKey];
	});

	test('GIVEN a host THEN listen() hands it the client and the path instead of binding a port, then runs afterListen()', async () => {
		const adopt = vi.fn<ListenHost['adopt']>();
		(globalThis as Record<symbol, unknown>)[ListenHostKey] = { adopt } satisfies ListenHost;
		const postListen = vi.fn();
		Client.use(definePlugin({ name: 'test:listen-host', postListen }));

		const client = new TestableClient();
		await client.load({ baseUserDirectory: null });
		await client.listen({ port: 3000, address: '127.0.0.1', postPath: '/interactions' });

		expect(adopt).toHaveBeenCalledExactlyOnceWith(client, { postPath: '/interactions', port: 3000, address: '127.0.0.1' });
		expect(client.server?.listening ?? false).toBe(false);
		expect(postListen).toHaveBeenCalledOnce();
	});

	test('GIVEN no host THEN listen() binds its own server', async () => {
		const client = new TestableClient();
		await client.load({ baseUserDirectory: null });
		await client.listen({ port: 0 });
		try {
			expect(client.server.listening).toBe(true);
		} finally {
			await new Promise<void>((resolve) => client.server.close(() => resolve()));
		}
	});
});
