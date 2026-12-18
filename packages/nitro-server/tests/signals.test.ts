import { spawn } from 'node:child_process';
import { once } from 'node:events';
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

// The entry keeps a timer open, as a gateway WebSocket or a Redis connection would. Nitro's graceful shutdown handles
// SIGINT and SIGTERM itself, so without a handler of the project the process has to end on the signal as it does on
// node:http. `CI` and `TEST` are left out: srvx turns its graceful shutdown off when either is set.
async function runUntilSignal(signal: 'SIGINT' | 'SIGTERM', extra: string[] = [], extraEnv: Record<string, string> = {}) {
	const f = await fixture(true);
	const port = await freePort();
	await writeFile(
		join(f.root, 'src/main.ts'),
		[
			'setInterval(() => {}, 60_000);',
			...extra,
			'const client = {',
			'	fetch: () => new Response("ok"),',
			'	async listen(options: { port: number; address: string; postPath: string }) {',
			'		await (globalThis as Record<symbol, any>)[Symbol.for("stars:listen-host")].adopt(client, options);',
			'	}',
			'};',
			`await client.listen({ port: ${port}, address: "127.0.0.1", postPath: "/" });`
		].join('\n')
	);
	const builder = new NitroBuilder(f.config);
	const { PORT: _port, NITRO_PORT: _nitroPort, HOST: _host, NITRO_HOST: _nitroHost, CI: _ci, TEST: _test, ...env } = process.env;
	const child = { current: null as ReturnType<typeof spawn> | null };
	try {
		expect((await builder.build()).ok).toBe(true);
		const current = spawn(process.execPath, [join(f.config.build.outDir, 'server/index.mjs')], {
			env: { ...env, ...extraEnv },
			stdio: ['ignore', 'pipe', 'ignore']
		});
		child.current = current;
		let stdout = '';
		current.stdout.on('data', (chunk: Buffer) => (stdout += chunk));
		const exited = once(current, 'exit') as Promise<[number | null, NodeJS.Signals | null]>;
		await vi.waitFor(async () => expect((await fetch(`http://127.0.0.1:${port}/`, { method: 'POST' })).ok).toBe(true), {
			timeout: 15000,
			interval: 200
		});
		current.kill(signal);
		const timeout = new Promise<'timeout'>((resolve) => setTimeout(() => resolve('timeout'), 10000).unref());
		const result = await Promise.race([exited, timeout]);
		return { result, stdout };
	} finally {
		if (child.current?.exitCode === null && child.current.signalCode === null) child.current.kill('SIGKILL');
		await builder.close();
		await f.cleanup();
	}
}

test.each([
	['SIGINT', 130],
	['SIGTERM', 143]
] as const)(
	'a node-server build that holds a handle exits on %s once Nitro closed',
	async (signal, code) => {
		const { result } = await runUntilSignal(signal);
		expect(result).toStrictEqual([code, null]);
	},
	60000
);

test('a node-server build leaves the end of the process to a handler of the project', async () => {
	const { result, stdout } = await runUntilSignal('SIGTERM', [
		'process.on("SIGTERM", () => setTimeout(() => { console.log("project handler"); process.exit(7); }, 1500));'
	]);
	expect(result).toStrictEqual([7, null]);
	expect(stdout).toContain('project handler');
}, 60000);

test('a node-server build still ends on the signal when Nitro does not handle it (TEST set)', async () => {
	const { result } = await runUntilSignal('SIGTERM', [], { TEST: '1' });
	expect(result).toStrictEqual([null, 'SIGTERM']);
}, 60000);
