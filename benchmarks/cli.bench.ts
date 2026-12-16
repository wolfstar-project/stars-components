import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll } from 'vitest';
import type { ResolvedStarsConfig } from '../packages/schema/src/config/resolve.js';
import { changedFiles, snapshotFiles, type HashCache } from '../packages/cli/src/dev/changed-files.js';
import { buildRows, highlight, initialLogView, matchesView } from '../packages/cli/src/dev/tui/log-view.js';
import { LogBuffer, type LogInput } from '../packages/cli/src/utils/log-buffer.js';
import { defineBenchmarks, walltime } from './define.js';

const CHANNELS = ['bot', 'cli', 'hmr', 'http', 'commands', 'build'];

function fillLogs(count: number) {
	const logs = new LogBuffer(count);
	for (let index = 0; index < count; index++) {
		const input: LogInput = {
			source: 'stars',
			channel: CHANNELS[index % CHANNELS.length],
			level: index % 50 === 0 ? 'error' : index % 7 === 0 ? 'warn' : index % 3 === 0 ? 'trace' : 'info',
			text: `POST https://bot.example.com/interactions 200 ${index}ms\nat ./src/commands/ping.ts:${index}:12`,
			detail: index % 10 === 0 ? ['changed ping', 'added pong'] : undefined
		};
		logs.push(input);
	}

	return logs.entries();
}

function writeFixture() {
	const root = mkdtempSync(join(tmpdir(), 'stars-bench-'));
	for (let directory = 0; directory < 10; directory++) {
		mkdirSync(join(root, `commands-${directory}`), { recursive: true });
		for (let file = 0; file < 20; file++) {
			writeFileSync(join(root, `commands-${directory}`, `piece-${file}.js`), `export const piece = ${directory * file};\n`.repeat(50));
		}
	}

	afterAll(() => rmSync(root, { recursive: true, force: true }));
	return root;
}

const entries = fillLogs(2000);
const config = { dev: { logs: { channels: null, levels: ['error', 'warn', 'info', 'debug'], dir: null, keep: 10 } } };
// Only `dev.logs` is read: the rest of the resolved configuration is not needed to build a view.
const filter = initialLogView(config as unknown as Pick<ResolvedStarsConfig, 'dev'>);
const searching = { ...filter, query: 'ping' };
const line = 'POST https://bot.example.com/interactions 200 12ms from ./src/commands/ping.ts:42:7 `ping` slash:ping';

const root = writeFixture();
const warm: HashCache = new Map();
const snapshot = snapshotFiles([root], [], warm);
const edited = new Map(snapshot);
for (const path of [...edited.keys()].filter((_, index) => index % 10 === 0)) edited.set(path, 'changed');

defineBenchmarks('cli', {
	'buildRows (2000 entries, by time)': () => {
		buildRows(entries);
	},
	'buildRows (2000 entries, grouped by channel)': () => {
		buildRows(entries, { group: true });
	},
	'matchesView (2000 entries, search query)': () => {
		for (const entry of entries) matchesView(entry, searching);
	},
	'highlight (one http line)': () => {
		highlight(line, 'http');
	},
	'snapshotFiles (200 files, cold cache)': walltime(() => {
		snapshotFiles([root]);
	}),
	'snapshotFiles (200 files, warm cache)': walltime(() => {
		snapshotFiles([root], [], warm);
	}),
	'changedFiles (200 files, 10% edited)': () => {
		changedFiles(snapshot, edited);
	}
});
