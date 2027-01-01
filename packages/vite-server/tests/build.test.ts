import { join } from 'node:path';
import { ViteBuilder } from '../src/index.js';
import { fixture, saveUntil } from './helpers.js';

test('a throwing afterBuild hook turns a watch rebuild into a reported failure, without stopping the watcher', async () => {
	const f = await fixture();
	const builder = new ViteBuilder(f.config, undefined, {
		afterBuild: () => {
			throw new Error('afterBuild boom');
		}
	});
	const failures: string[] = [];
	builder.on('failure', (outcome) => failures.push(outcome.message ?? ''));
	try {
		await new Promise<void>((resolve) => {
			builder.once('failure', () => resolve());
			void builder.watch();
		});
		expect(failures).toEqual(['Error: afterBuild boom']);

		await saveUntil(join(f.root, 'src/main.ts'), 'export default { fetch: () => new Response("v2") };', () => {
			expect(failures.length).toBeGreaterThan(1);
		});
		expect(new Set(failures)).toEqual(new Set(['Error: afterBuild boom']));
	} finally {
		await builder.close();
		await f.cleanup();
	}
});
