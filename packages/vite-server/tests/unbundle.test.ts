import { access, mkdir, readFile, symlink, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { ViteBuilder } from '../src/index.js';
import { fixture } from './helpers.js';

async function exists(path: string): Promise<boolean> {
	return access(path).then(
		() => true,
		() => false
	);
}

test('emits every source file next to the entry, so pieces and workers loaded from disk are built', async () => {
	const f = await fixture();
	await mkdir(join(f.root, 'src/commands'));
	await writeFile(join(f.root, 'src/commands/ping.ts'), 'export const name: string = "ping";');
	await writeFile(join(f.root, 'src/worker.ts'), 'export const worker: boolean = true;');
	await writeFile(join(f.root, 'src/main.test.ts'), 'export {};');
	await writeFile(join(f.root, 'src/env.d.ts'), 'declare const value: string;');
	const builder = new ViteBuilder(f.config);
	try {
		expect((await builder.build()).ok).toBe(true);
		const outDir = dirname(f.config.build.output);
		expect(await readFile(f.config.build.output, 'utf8')).toContain('x-stars');
		expect(await readFile(join(outDir, 'commands/ping.js'), 'utf8')).toContain('ping');
		expect(await readFile(join(outDir, 'worker.js'), 'utf8')).toContain('worker');
		expect(await exists(join(outDir, 'main.test.js'))).toBe(false);
		expect(await exists(join(outDir, 'env.d.js'))).toBe(false);
	} finally {
		await builder.close();
		await f.cleanup();
	}
});

test('builds only the inputs a project chose itself', async () => {
	const f = await fixture();
	await writeFile(join(f.root, 'src/worker.ts'), 'export const worker: boolean = true;');
	const config = { ...f.config, vite: { ...(f.config.vite as object), build: { rollupOptions: { input: join(f.root, 'src/main.ts') } } } };
	const builder = new ViteBuilder(config);
	try {
		expect((await builder.build()).ok).toBe(true);
		expect(await exists(join(dirname(f.config.build.output), 'worker.js'))).toBe(false);
	} finally {
		await builder.close();
		await f.cleanup();
	}
});

test('leaves a linked workspace package in node_modules, as tsdown does', async () => {
	const f = await fixture();
	await mkdir(join(f.root, 'packages/linked'), { recursive: true });
	await writeFile(join(f.root, 'packages/linked/package.json'), '{"name":"linked","type":"module","main":"index.js"}');
	await writeFile(join(f.root, 'packages/linked/index.js'), 'export const linked = "from the workspace";');
	await mkdir(join(f.root, 'node_modules'));
	await symlink(join(f.root, 'packages/linked'), join(f.root, 'node_modules/linked'), 'dir');
	await writeFile(join(f.root, 'src/main.ts'), 'import { linked } from "linked";\nexport default { fetch: () => new Response(linked) };');
	const builder = new ViteBuilder(f.config);
	try {
		expect((await builder.build()).ok).toBe(true);
		const main = await readFile(f.config.build.output, 'utf8');
		expect(main).toMatch(/from ["']linked["']/);
		expect(main).not.toContain('from the workspace');
	} finally {
		await builder.close();
		await f.cleanup();
	}
});
