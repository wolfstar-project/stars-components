import type { CpuInfo } from 'node:os';

/**
 * Averages the share of time the cores spent busy since boot, as a percentage.
 *
 * Listing one value per core makes the `/info` embed unreadable on a large host, and the value is
 * cumulative since boot anyway, so a single average carries the same information.
 */
export function averageCpuUsage(cpus: readonly CpuInfo[]): number {
	let busy = 0;
	let total = 0;
	for (const { times } of cpus) {
		const coreBusy = times.user + times.nice + times.sys + times.irq;
		busy += coreBusy;
		total += coreBusy + times.idle;
	}

	return total === 0 ? 0 : (busy / total) * 100;
}
