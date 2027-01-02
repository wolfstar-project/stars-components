import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const PACKAGE = join(import.meta.dirname, '..', '..');

/** A project whose entry exports the function that makes its client, built with `nitro` in `stars.config`. */
export async function createHostFixture(config = '{ nitro: {} }'): Promise<{ root: string; cleanup(): Promise<void> }> {
	const directory = join(PACKAGE, 'test', 'fixtures', 'nitro-host');
	await mkdir(directory, { recursive: true });
	const root = await mkdtemp(join(directory, 'run-'));
	await symlink(join(PACKAGE, 'node_modules'), join(root, 'node_modules'), 'dir');
	await mkdir(join(root, 'src'), { recursive: true });
	await writeFile(join(root, 'package.json'), JSON.stringify({ name: 'nitro-fixture', type: 'module' }));
	await writeFile(join(root, 'stars.config.mjs'), `export default ${config};\n`);
	await writeFile(
		join(root, 'src', 'main.ts'),
		'export default () => {\n\tconsole.log("started");\n\treturn { fetch: () => new Response("served") };\n};\n'
	);
	return { root, cleanup: () => rm(root, { recursive: true, force: true }) };
}

/** Nitro reads the host from the environment when it is loaded: call it at the top of the file, before any build. */
export function useHost(name: string): void {
	// Detected before the ones under test, when the tests run there:
	delete process.env.CI;
	delete process.env.GITHUB_ACTIONS;
	process.env[name] = '1';
}
