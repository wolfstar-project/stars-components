import { fileURLToPath } from 'node:url';
import { defineProject } from 'vitest/config';

const source = (path: string) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));

/**
 * The tests of the host Nitro detects. Nitro reads it once, when it is loaded, and the other tests of this package share
 * one process (`isolate: false`), so these run apart, a process for each file.
 */
export default defineProject({
	resolve: {
		alias: [
			{ find: '@wolfstar/vite-server/internal', replacement: source('vite-server/src/internal.ts') },
			{ find: '@wolfstar/vite-server', replacement: source('vite-server/src/index.ts') },
			{ find: '@wolfstar/nitro-server', replacement: source('nitro-server/src/index.ts') },
			{ find: '@wolfstar/schema', replacement: source('schema/src/index.ts') },
			{ find: '@wolfstar/http-framework/auto-imports', replacement: source('http-framework/src/auto-imports.ts') }
		]
	},
	oxc: { target: 'es2022' },
	test: {
		name: '@wolfstar/cli:host',
		globals: true,
		isolate: true,
		// The one of `vitest.shared.ts`: Vitest refuses to run projects with different ones in the same group.
		maxWorkers: 1,
		testTimeout: process.platform === 'win32' ? 60_000 : 30_000
	}
});
