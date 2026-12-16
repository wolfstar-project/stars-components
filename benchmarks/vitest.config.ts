import codspeedPlugin from '@codspeed/vitest-plugin';
import { defineConfig, mergeConfig } from 'vitest/config';
import configShared from '../vitest.shared.js';

// Workspace packages the sources import by name: resolved to their sources so that no build is needed first.
const source = (name: string, path: string) => ({ find: new RegExp(`^@wolfstar/${name}$`), replacement: new URL(path, import.meta.url).pathname });

export default mergeConfig(
	configShared,
	defineConfig({
		// CodSpeed only takes over when its runner drives the process; elsewhere Vitest runs the benchmarks itself.
		plugins: [codspeedPlugin()],
		root: import.meta.dirname,
		// Benchmark the syntax Node runs natively: the shared ES2021 target adds helpers for private fields and top-level `await`.
		oxc: { target: 'esnext' },
		resolve: {
			alias: [
				source('discord-utilities', '../packages/discord-utilities/src/index.ts'),
				source('schema', '../packages/schema/src/index.ts'),
				source('http-framework', '../packages/http-framework/src/index.ts')
			]
		},
		test: {
			// The shared config hides the logs of passing tests, which would hide CodSpeed's list of measured benchmarks.
			silent: false,
			// The default reporter prints no results table when the output is not a terminal, as in CI.
			reporters: ['verbose'],
			// Vite's module runner turns every export of the sources into a getter. The cost is the same on every run, so
			// it does not hide a regression; CodSpeed's own provider suppresses this warning too.
			benchmark: { suppressExportGetterWarnings: true }
		}
	})
);
