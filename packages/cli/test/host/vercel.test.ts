import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PassThrough } from 'node:stream';
import { loadStarsConfig } from '@wolfstar/schema';
import { NitroBuilder } from '../../src/builders/nitro.js';
import { runBuild } from '../../src/commands/build.js';
import { createHostFixture, useHost } from './_fixture.js';

useHost('VERCEL');

test.each([
	['no `build.outDir`', '{ nitro: {} }', '.vercel/output'],
	['a `build.outDir`', "{ build: { outDir: 'deploy' }, nitro: {} }", 'deploy']
])('GIVEN a Vercel build and %s THEN writes what Vercel deploys there', async (_name, config, directory) => {
	const fixture = await createHostFixture(config);
	try {
		const outcome = await new NitroBuilder(await loadStarsConfig({ cwd: fixture.root, env: {} })).build();
		expect(outcome.ok, outcome.message ?? '').toBe(true);

		expect(outcome.output).toBe(join(fixture.root, directory));
		expect(existsSync(join(fixture.root, directory, 'config.json'))).toBe(true);
		expect(existsSync(join(fixture.root, '.output', 'server'))).toBe(false);
	} finally {
		await fixture.cleanup();
	}
});

test.each([
	['the directory of the preset', '{ nitro: {} }', '.output', false],
	['`build.outDir`', "{ build: { outDir: 'deploy' }, nitro: {} }", 'deploy', true]
])('GIVEN a build that writes to %s THEN copies the locales only where it writes', async (_name, config, directory, copied) => {
	const fixture = await createHostFixture(config);
	try {
		await mkdir(join(fixture.root, 'src', 'locales', 'en-US'), { recursive: true });
		await writeFile(join(fixture.root, 'src', 'locales', 'en-US', 'app.json'), '{}');
		await runBuild({ cwd: fixture.root, stdout: new PassThrough() });

		expect(existsSync(join(fixture.root, directory, 'locales', 'en-US', 'app.json'))).toBe(copied);
	} finally {
		await fixture.cleanup();
	}
});
