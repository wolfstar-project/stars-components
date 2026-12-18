import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { NitroBuilder } from '../src/index.js';
import { fixture } from './helpers.js';

function freePort(): Promise<number> {
	return new Promise((resolve, reject) => {
		const server = createServer();
		server.once('error', reject);
		server.listen(0, '127.0.0.1', () => {
			const { port } = server.address() as { port: number };
			server.close(() => resolve(port));
		});
	});
}

test('a node-server build listens where the entry asked listen() to, with no PORT set', async () => {
	const f = await fixture(true);
	const port = await freePort();
	await writeFile(
		join(f.root, 'src/main.ts'),
		[
			'const client = {',
			'	fetch: (_request: Request, options?: { postPath?: string }) => new Response(`served ${options?.postPath}`),',
			'	async listen(options: { port: number; address: string; postPath: string }) {',
			'		const host = (globalThis as Record<symbol, any>)[Symbol.for("stars:listen-host")];',
			'		await host.adopt(client, options);',
			'	}',
			'};',
			`await client.listen({ port: ${port}, address: "127.0.0.1", postPath: "/interactions" });`
		].join('\n')
	);
	const builder = new NitroBuilder(f.config);
	const { PORT: _port, NITRO_PORT: _nitroPort, HOST: _host, NITRO_HOST: _nitroHost, ...env } = process.env;
	const child = { current: null as ReturnType<typeof spawn> | null };
	try {
		expect((await builder.build()).ok).toBe(true);
		child.current = spawn(process.execPath, [join(f.config.build.outDir, 'server/index.mjs')], { env, stdio: 'ignore' });
		await vi.waitFor(
			async () => {
				const response = await fetch(`http://127.0.0.1:${port}/interactions`, { method: 'POST' });
				expect(await response.text()).toBe('served /interactions');
			},
			{ timeout: 15000, interval: 200 }
		);
	} finally {
		child.current?.kill();
		await builder.close();
		await f.cleanup();
	}
}, 60000);
