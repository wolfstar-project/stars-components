import { test } from 'vitest';

type Fn = () => unknown;

/**
 * The CodSpeed instrument a benchmark is measured with.
 * `simulation` counts CPU instructions and leaves system calls out, so a benchmark dominated by file reads or
 * cryptography runs on `walltime` instead, on the dedicated runner of the `walltime` job in `.github/workflows/codspeed.yml`.
 */
type Instrument = 'simulation' | 'walltime';

interface Benchmark {
	instrument: Instrument;
	fn: Fn;
}

/** Marks a benchmark dominated by system calls, which only the `walltime` instrument measures. */
export function walltime(fn: Fn): Benchmark {
	return { instrument: 'walltime', fn };
}

/** The instrument the CodSpeed runner drives this process with, or `null` when it runs outside CodSpeed. */
function currentInstrument(env: NodeJS.ProcessEnv): Instrument | null {
	if (env.CODSPEED_ENV === undefined) return null;
	return env.CODSPEED_RUNNER_MODE === 'walltime' ? 'walltime' : 'simulation';
}

/**
 * Registers one test that runs each benchmark on its own through Vitest's `bench` fixture.
 * CodSpeed names each one `<file>::<group>::<benchmark>`.
 * Running them one by one, not with `bench.compare`, keeps Vitest from comparing unrelated functions.
 * Under CodSpeed, only the benchmarks of the current instrument run; outside it, all of them do.
 */
export function defineBenchmarks(group: string, benchmarks: Record<string, Fn | Benchmark>) {
	const instrument = currentInstrument(process.env);
	const selected = Object.entries(benchmarks)
		.map(([name, entry]) => ({ name, ...(typeof entry === 'function' ? { instrument: 'simulation' as const, fn: entry } : entry) }))
		.filter((benchmark) => instrument === null || benchmark.instrument === instrument);

	test.skipIf(selected.length === 0)(group, async ({ bench }) => {
		for (const { name, fn } of selected) await bench(name, fn).run();
	});
}
