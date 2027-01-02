import { getPresetError, isCloudflareBuild, isNitroBuild, isViteBuild, resolveGatewayFeatures } from '../src/tools/options.js';

describe('build tool helpers', () => {
	test.each([
		['tsc6', false, false],
		['tsc7', false, false],
		['tsdown', false, false],
		['vite', true, false],
		['vite-nitro', true, true]
	] as const)('GIVEN %s THEN isViteBuild is %s and isNitroBuild is %s', (buildTool, vite, nitro) => {
		expect(isViteBuild(buildTool)).toBe(vite);
		expect(isNitroBuild(buildTool)).toBe(nitro);
	});
});

describe('resolveGatewayFeatures', () => {
	const none = { gateway: false, cache: false, redis: false, sharder: false };

	test('GIVEN nothing selected THEN nothing is implied', () => {
		expect(resolveGatewayFeatures(none)).toStrictEqual({ features: none, implied: [] });
	});

	test('GIVEN the cache THEN the gateway is implied', () => {
		expect(resolveGatewayFeatures({ ...none, cache: true })).toStrictEqual({
			features: { ...none, cache: true, gateway: true },
			implied: ['gateway']
		});
	});

	test('GIVEN the sharder THEN the gateway is implied', () => {
		expect(resolveGatewayFeatures({ ...none, sharder: true }).features).toStrictEqual({ ...none, sharder: true, gateway: true });
	});

	test('GIVEN redis alone THEN the cache and the gateway are implied', () => {
		expect(resolveGatewayFeatures({ ...none, redis: true })).toStrictEqual({
			features: { gateway: true, cache: true, redis: true, sharder: false },
			implied: ['cache', 'gateway']
		});
	});

	test('GIVEN every dependency already selected THEN nothing is implied', () => {
		const all = { gateway: true, cache: true, redis: true, sharder: true };
		expect(resolveGatewayFeatures(all)).toStrictEqual({ features: all, implied: [] });
	});
});

describe('preset', () => {
	const features = { gateway: false, cache: false, redis: false, sharder: false };

	test.each([
		['ts', 'vite-nitro', 'cloudflare-module', true],
		['ts', 'vite-nitro', 'node-server', false],
		['ts', 'vite-nitro', undefined, false],
		['ts', 'tsdown', 'cloudflare-module', false],
		['js', 'vite-nitro', 'cloudflare-module', false]
	] as const)('GIVEN %s, %s and %s THEN isCloudflareBuild is %s', (language, buildTool, preset, expected) => {
		expect(isCloudflareBuild({ language, buildTool, preset })).toBe(expected);
	});

	test('GIVEN no preset, or one that fits THEN there is no error', () => {
		expect(getPresetError({ language: 'ts', buildTool: 'tsdown', features: { ...features, gateway: true } })).toBeUndefined();
		expect(getPresetError({ language: 'ts', buildTool: 'vite-nitro', preset: 'cloudflare-module', features })).toBeUndefined();
		expect(
			getPresetError({ language: 'ts', buildTool: 'vite-nitro', preset: 'node-server', features: { ...features, gateway: true } })
		).toBeUndefined();
	});

	test.each([
		['ts', 'tsdown'],
		['js', 'vite-nitro']
	] as const)('GIVEN a %s project built with %s THEN a preset is refused', (language, buildTool) => {
		expect(getPresetError({ language, buildTool, preset: 'node-server', features })).toContain('--build vite-nitro');
	});

	test('GIVEN the Cloudflare preset THEN what needs the gateway is refused by name', () => {
		const error = getPresetError({
			language: 'ts',
			buildTool: 'vite-nitro',
			preset: 'cloudflare-module',
			features: { ...features, cache: true, redis: true }
		});
		expect(error).toContain('--cache, --redis cannot be combined');
	});
});
