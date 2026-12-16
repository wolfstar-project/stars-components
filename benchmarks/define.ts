import { test } from 'vitest';

/**
 * Registers one test that runs each benchmark on its own through Vitest's `bench` fixture.
 * CodSpeed names each one `<file>::<group>::<benchmark>`.
 * Running them one by one, not with `bench.compare`, keeps Vitest from comparing unrelated functions.
 */
export function defineBenchmarks(group: string, benchmarks: Record<string, () => unknown>) {
	test(group, async ({ bench }) => {
		for (const [name, fn] of Object.entries(benchmarks)) await bench(name, fn).run();
	});
}
