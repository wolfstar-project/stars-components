import { TestableClient } from '@wolfstar/http-framework-test-utils';
import { Client, definePlugin } from '../src/index.js';

describe('Client#afterListen', () => {
	afterEach(() => {
		Client.plugins.registry.clear();
	});

	test('GIVEN no server THEN it runs the postListen hooks once, for a host that owns the listener', async () => {
		const postListen = vi.fn();
		Client.use(definePlugin({ name: 'test:after-listen', postListen }));

		const client = new TestableClient();
		await client.load({ baseUserDirectory: null });
		await client.afterListen();
		await client.afterListen();

		expect(postListen).toHaveBeenCalledExactlyOnceWith(client, client.options);
	});

	test('GIVEN listen() ran THEN afterListen() does not run the hooks again', async () => {
		const postListen = vi.fn();
		Client.use(definePlugin({ name: 'test:after-listen', postListen }));

		const client = new TestableClient();
		await client.load({ baseUserDirectory: null });
		await client.listen({ port: 0 });
		try {
			await client.afterListen();
			expect(postListen).toHaveBeenCalledOnce();
		} finally {
			await new Promise<void>((resolve) => client.server.close(() => resolve()));
		}
	});

	test('GIVEN a hook that fails THEN the error is thrown and the next call runs the hooks again', async () => {
		const postListen = vi.fn().mockRejectedValueOnce(new Error('not yet')).mockResolvedValue(undefined);
		Client.use(definePlugin({ name: 'test:after-listen', postListen }));

		const client = new TestableClient();
		await client.load({ baseUserDirectory: null });
		await expect(client.afterListen()).rejects.toThrow('not yet');
		await client.afterListen();

		expect(postListen).toHaveBeenCalledTimes(2);
	});
});
