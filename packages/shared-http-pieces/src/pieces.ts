import { definePlugin } from '@wolfstar/http-framework';
import './commands/_load.js';
import './listeners/_load.js';

/**
 * The runtime half of {@link ./module.ts}. Importing this file registers the shared commands and listeners with the
 * stores, the way `./register.ts` does, so the plugin itself has no hooks: it only gives the registration a name.
 */
export default definePlugin({ name: '@wolfstar/shared-http-pieces' });
