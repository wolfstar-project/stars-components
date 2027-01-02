export { ServerBuilder, type ServerHooks } from './lifecycle.js';
export { defaultBuilderContext } from './context.js';
export {
	envModuleSource,
	findUnlistedPlugins,
	modulesModuleSource,
	pluginRegistrations,
	REGISTER_PLUGIN_SOURCE,
	STARS_ENV_MODULE,
	STARS_MODULES_MODULE
} from './plugins.js';
export type { ModulesModuleSourceOptions } from './plugins.js';
export { createBuildLogger } from './logger.js';
export { autoImportsPlugin, copyOptions, listSources, SOURCE_EXTENSIONS, toArray, type ViteModule, type ViteHooks } from './config.js';
