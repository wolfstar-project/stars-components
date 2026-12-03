import type { CpuInfo } from 'node:os';
import { averageCpuUsage } from '../src/lib/cpu.js';

function core(times: Partial<CpuInfo['times']>): CpuInfo {
	return { model: 'test', speed: 0, times: { user: 0, nice: 0, sys: 0, idle: 0, irq: 0, ...times } };
}

describe('averageCpuUsage', () => {
	test('GIVEN no cores THEN it returns 0', () => {
		expect(averageCpuUsage([])).toBe(0);
	});

	test('GIVEN cores that never ran THEN it returns 0 instead of NaN', () => {
		expect(averageCpuUsage([core({})])).toBe(0);
	});

	test('GIVEN one busy and one idle core THEN it returns their mean share of busy time', () => {
		const cpus = [core({ user: 100 }), core({ idle: 100 })];

		expect(averageCpuUsage(cpus)).toBe(50);
	});

	test('GIVEN user, nice, sys and irq time THEN all of them count as busy', () => {
		expect(averageCpuUsage([core({ user: 10, nice: 10, sys: 10, irq: 10, idle: 60 })])).toBe(40);
	});
});
