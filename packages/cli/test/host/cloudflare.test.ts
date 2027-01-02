import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { loadStarsConfig } from '@wolfstar/schema';
import { NitroBuilder } from '../../src/builders/nitro.js';
import { createHostFixture, useHost } from './_fixture.js';

useHost('WORKERS_CI');

/** Sends a request to a built Worker on Node, which lacks the one module of the Workers runtime the output imports. */
const serve = (output: string) => `
import { registerHooks } from 'node:module';
const workers = 'data:text/javascript,export class DurableObject {}; export const env = {}; export const waitUntil = () => {};';
registerHooks({
	resolve: (specifier, context, next) => (specifier === 'cloudflare:workers' ? { url: workers, shortCircuit: true } : next(specifier, context))
});
const { default: worker } = await import(${JSON.stringify(pathToFileURL(output).href)});
console.log('loaded');
const response = await worker.fetch(new Request('http://localhost/'), {}, { waitUntil() {}, passThroughOnException() {} });
console.log(await response.text());
`;

test('GIVEN a Cloudflare build and no preset THEN makes a Worker that starts the client with its first request', async () => {
	const fixture = await createHostFixture();
	try {
		const config = await loadStarsConfig({ cwd: fixture.root, env: {} });
		expect(config.experimental.nitro.preset).toBeNull();

		const outcome = await new NitroBuilder(config).build();
		expect(outcome.ok, outcome.message ?? '').toBe(true);
		expect(outcome.output).toBe(config.build.output);
		const { preset } = JSON.parse(await readFile(join(config.build.outDir, 'nitro.json'), 'utf-8')) as { preset: string };
		expect(preset).toBe('cloudflare-module');

		const { stdout } = await promisify(execFile)(process.execPath, ['--input-type=module', '--eval', serve(config.build.output)]);
		expect(stdout.trim().split('\n')).toEqual(['loaded', 'started', 'served']);
	} finally {
		await fixture.cleanup();
	}
});
