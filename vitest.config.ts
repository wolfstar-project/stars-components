import { coverageConfigDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		globals: true,
		// Logs from tests that pass are expected noise; a failing test still prints its own.
		silent: 'passed-only',
		projects: [
			'./packages/**/vitest.config.ts',
			'./examples/**/vitest.config.ts',
			'./examples/**/vitest.config.js',
			'./scripts/vitest.config.ts'
		],
		coverage: {
			provider: 'v8',
			enabled: true,
			reporter: ['text', 'lcov', 'clover'],
			exclude: [...coverageConfigDefaults.exclude, '**/test/**', '**/tests/**', 'benchmarks', 'examples', 'scripts']
		}
	}
});
