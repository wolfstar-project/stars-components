import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { loadStarsConfig } from '@wolfstar/schema';
import { NitroBuilder } from '../../src/builders/nitro.js';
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
