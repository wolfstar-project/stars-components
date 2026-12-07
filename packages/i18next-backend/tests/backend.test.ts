import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import i18next from 'i18next';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { Backend } from '../src/index.js';

describe('Backend', () => {
	let directory: string;

	beforeAll(async () => {
		directory = await mkdtemp(join(tmpdir(), 'i18next-backend-'));
		await mkdir(join(directory, 'en'));
		await writeFile(join(directory, 'en', 'common.json'), JSON.stringify({ greeting: 'Hello {{name}}' }));
	});

	afterAll(async () => {
		await rm(directory, { recursive: true, force: true });
	});

	test('GIVEN the backend THEN it declares the callback calling convention i18next 27 reads', () => {
		expect(new Backend().callbackApi).toBe(true);
	});

	test.each([
		['asynchronously', false],
		['synchronously', true]
	])('GIVEN a locale file THEN i18next loads it %s through the backend', async (_, initAsync) => {
		const instance = i18next.createInstance();
		await instance.use(Backend).init({
			lng: 'en',
			fallbackLng: 'en',
			ns: ['common'],
			defaultNS: 'common',
			initAsync,
			backend: { paths: [join(directory, '{{lng}}', '{{ns}}.json')] }
		});

		expect(instance.t('greeting', { name: 'Wolf' })).toBe('Hello Wolf');
	});

	test('GIVEN no registered path THEN reading answers with an error through the callback', () => {
		const backend = new Backend();
		backend.init({} as never, { paths: [] }, {});

		const results: unknown[] = [];
		backend.read('en', 'common', (error, data) => results.push(error, data));

		expect(results).toEqual([new Error('No files registered'), null]);
	});
});
