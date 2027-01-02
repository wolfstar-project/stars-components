import { NitroBuilder as ServerBuilder } from '@wolfstar/nitro-server';
import type { ResolvedStarsConfig, StarsNitroConfig, StarsViteConfig } from '@wolfstar/schema';
import { autoImportsPlugin } from '../utils/framework-auto-imports.js';
import type { StarsHookable } from '../utils/hooks.js';
import { pluginRegistrations } from '../utils/plugin-registrations.js';
import { importFromProject } from '../utils/project.js';

/** Connect the server integration to the CLI's diagnostics and plugin discovery. */
export class NitroBuilder extends ServerBuilder {
	public constructor(config: ResolvedStarsConfig, hooks?: StarsHookable) {
		super(
			config,
			{ importFromProject, pluginRegistrations, autoImports: (resolved) => autoImportsPlugin(resolved, 'vite') },
			{
				configureNitro: (options) => hooks?.callHook('nitro:config', options as StarsNitroConfig, config),
				initNitro: (nitro) => hooks?.callHook('nitro:init', nitro, config),
				configureVite: (options) => hooks?.callHook('vite:extendConfig', options as StarsViteConfig, config)
			}
		);
	}
}
