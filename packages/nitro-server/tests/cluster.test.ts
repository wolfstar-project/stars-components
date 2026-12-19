import { spawn } from 'node:child_process';
import { request } from 'node:http';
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

// fetch keeps its connection alive, and node:cluster balances connections, not requests: a new one each time.
function postOnNewConnection(port: number): Promise<string> {
	return new Promise((resolve, reject) => {
		const outgoing = request({ host: '127.0.0.1', port, method: 'POST', path: '/', agent: false }, (response) => {
			let body = '';
			response.on('data', (chunk: Buffer) => (body += chunk));
			response.on('end', () => resolve(body));
		});
		outgoing.on('error', reject);
		outgoing.end();
	});
}

// A shard manager in the way of plugin-sharder's ClusterStrategy: the primary forks the same script into two
// node:cluster workers, waits for each one to be ready and binds no port, and each worker calls `listen()` on one port.
// With `STOP_SHARDS`, the primary kills its workers once they are ready, and holds nothing else open.
function clusterEntry(port: number) {
	return [
		'import cluster from "node:cluster";',
		'if (cluster.isPrimary) {',
		'	for (let index = 0; index < 2; index++) {',
		'		const worker = cluster.fork();',
		'		await new Promise((resolve) => worker.once("message", resolve));',
		'	}',
		'	if (process.env.STOP_SHARDS) for (const worker of Object.values(cluster.workers ?? {})) worker?.process.kill("SIGKILL");',
		'} else {',
		'	setInterval(() => {}, 60_000);',
		'	const client = {',
		'		fetch: () => new Response(String(process.pid)),',
		'		async listen(options: { port: number; address: string; postPath: string }) {',
		'			await (globalThis as Record<symbol, any>)[Symbol.for("stars:listen-host")].adopt(client, options);',
		'		}',
		'	};',
		`	await client.listen({ port: ${port}, address: "127.0.0.1", postPath: "/" });`,
		'	setTimeout(() => process.send?.("ready"), 200);',
		'}'
	].join('\n');
}

async function runManager(env: Record<string, string>, use: (manager: ReturnType<typeof spawn>, port: number) => Promise<void>) {
	const f = await fixture(true);
	const port = await freePort();
	await writeFile(join(f.root, 'src/main.ts'), clusterEntry(port));
	const builder = new NitroBuilder(f.config);
	const { PORT: _port, NITRO_PORT: _nitroPort, HOST: _host, NITRO_HOST: _nitroHost, ...rest } = process.env;
	const child = { current: null as ReturnType<typeof spawn> | null };
	try {
		expect((await builder.build()).ok).toBe(true);
		const manager = spawn(process.execPath, [join(f.config.build.outDir, 'server/index.mjs')], { env: { ...rest, ...env }, stdio: 'ignore' });
		child.current = manager;
		await use(manager, port);
	} finally {
		if (child.current?.exitCode === null && child.current.signalCode === null) child.current.kill('SIGKILL');
		await builder.close();
		await f.cleanup();
	}
}

test('a node-server build serves one port from every node:cluster worker, and not from their primary', async () => {
	await runManager({}, async (manager, port) => {
		const pids = new Set<string>();
		await vi.waitFor(
			async () => {
				pids.add(await postOnNewConnection(port));
				expect(pids.size).toBe(2);
			},
			{ timeout: 20000, interval: 50 }
		);
		expect(pids).not.toContain(String(manager.pid));
		expect(manager.exitCode).toBeNull();
	});
}, 60000);

test('a node-server build ends its shard manager with code 0 once no shard is left', async () => {
	await runManager({ STOP_SHARDS: '1' }, async (manager) => {
		const exited = once(manager, 'exit') as Promise<[number | null, NodeJS.Signals | null]>;
		const timeout = new Promise<'timeout'>((resolve) => setTimeout(() => resolve('timeout'), 20000).unref());
		expect(await Promise.race([exited, timeout])).toStrictEqual([0, null]);
	});
}, 60000);
