import { ViteBuilder as ServerBuilder } from '@wolfstar/vite-server';
import type { ResolvedStarsConfig, StarsViteConfig } from '@wolfstar/schema';
import { autoImportsPlugin } from '../utils/framework-auto-imports.js';
import type { StarsHookable } from '../utils/hooks.js';
import { pluginRegistrations } from '../utils/plugin-registrations.js';
import { importFromProject } from '../utils/project.js';

/** Connect the server integration to the CLI's diagnostics and plugin discovery. */
export class ViteBuilder extends ServerBuilder {
	public constructor(config: ResolvedStarsConfig, hooks?: StarsHookable) {
		super(
			config,
			{ importFromProject, pluginRegistrations, autoImports: (resolved) => autoImportsPlugin(resolved, 'vite') },
			{
				configure: (options) => hooks?.callHook('vite:extendConfig', options as StarsViteConfig, config)
			}
		);
	}
}
