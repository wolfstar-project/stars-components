import {
	isCloudflareBuild,
	isNitroBuild,
	TYPESCRIPT_RC_VERSION,
	type BuildTool,
	type Formatter,
	type Language,
	type Linter,
	type Preset
} from './options.js';

async function fetchVersion(packageName: string): Promise<string> {
	const response = await fetch(`https://registry.npmjs.org/${packageName}/latest`);
	if (!response.ok) {
		throw new Error(`Failed to resolve latest version for ${packageName}: ${response.status} ${response.statusText}`);
	}
	const data = (await response.json()) as { version: string };
	return data.version;
}

/** Map of package name → resolved version (without a range prefix). */
export type DependencyVersions = Record<string, string>;

export interface VersionSelections {
	i18n: boolean;
	subcommands: boolean;
	subcommandsAdvanced: boolean;
	testing: boolean;
	gateway: boolean;
	cache: boolean;
	redis: boolean;
	sharder: boolean;
	/** Optional: the project depends on `varlock`. */
	varlock?: boolean;
	language: Language;
	buildTool: BuildTool;
	/** Optional: the Nitro preset the project is generated for. */
	preset?: Preset;
	linter: Linter;
	formatter: Formatter;
}

/**
 * Resolves the latest versions of only the packages required by the chosen selections.
 * `ts-node` is intentionally never included. TypeScript 7.0 (tsc7) is pinned to the rc instead
 * of being fetched, because `typescript@latest` resolves to the 6.x line. Nitro v3 is still a beta, so callers pin it exactly.
 */
export async function fetchDependencyVersions(selections: VersionSelections): Promise<DependencyVersions> {
	const names = new Set<string>([
		'@wolfstar/http-framework',
		'@sapphire/pieces',
		'discord-api-types',
		'@wolfstar/env-utilities',
		// Backs the dev/build scripts for every project kind.
		'@wolfstar/cli'
	]);

	// The entry of a Worker prints no banner.
	if (isCloudflareBuild(selections)) names.add('wrangler');
	else names.add('@wolfstar/start-banner').add('gradient-string');
	if (selections.i18n) names.add('@wolfstar/plugin-i18next').add('@wolfstar/i18next-type-generator');
	if (selections.testing) names.add('vitest').add('@wolfstar/http-framework-test-utils');
	if (selections.gateway) names.add('@wolfstar/plugin-gateway');
	if (selections.cache) names.add('@wolfstar/plugin-cache');
	if (selections.redis) names.add('ioredis');
	if (selections.sharder) names.add('@wolfstar/plugin-sharder');
	if (selections.varlock) names.add('varlock');

	// TypeScript toolchain (skipped entirely for plain JavaScript projects).
	if (selections.language === 'ts') {
		names.add('@types/node');
		switch (selections.buildTool) {
			case 'tsc6':
				names.add('typescript');
				break;
			case 'tsc7':
				// typescript is pinned to the rc below.
				break;
			case 'tsdown':
				names.add('tsdown').add('typescript');
				break;
			case 'vite':
			case 'vite-nitro':
				names.add('vite').add('typescript');
				if (isNitroBuild(selections.buildTool)) names.add('nitro');
				break;
		}
	}

	if (selections.linter === 'eslint') {
		names.add('eslint');
		names.add(selections.language === 'ts' ? 'typescript-eslint' : '@eslint/js');
	}
	if (selections.linter === 'oxlint') names.add('oxlint');
	// The framework's own lint rules, for either linter.
	if (selections.linter !== 'none') names.add('@wolfstar/eslint-plugin-http-framework');
	if (selections.formatter === 'prettier') names.add('prettier');
	if (selections.formatter === 'oxfmt') names.add('oxfmt');

	const list = [...names];
	const resolved = await Promise.all(list.map(fetchVersion));

	const versions: DependencyVersions = {};
	list.forEach((name, index) => {
		versions[name] = resolved[index]!;
	});

	if (selections.language === 'ts' && selections.buildTool === 'tsc7') versions['typescript'] = TYPESCRIPT_RC_VERSION;

	return versions;
}
