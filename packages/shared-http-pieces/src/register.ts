import { Client } from '@wolfstar/http-framework';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import './commands/_load.js';
import './listeners/_load.js';
import { registerSharedLocales } from './lib/register-i18n.js';

/**
 * Path pattern for this package's bundled locales, in the format
 * `@wolfstar/plugin-i18next` expects for `i18n.backend.paths`.
 */
export const localesPath = join(fileURLToPath(new URL('../src/locales', import.meta.url)), '{{lng}}', '{{ns}}.json');

/**
 * Splices this package's locales into the `i18n` option of the client, so consumers do not have to list
 * {@link localesPath} themselves. `@wolfstar/plugin-i18next` reads that option once, in its
 * `preGenericsInitialization` hook, so this plugin runs `pre`: before it, whatever order they are registered in.
 *
 * It does not activate `@wolfstar/plugin-i18next`: the application does that.
 */
Client.use({
	name: '@wolfstar/shared-http-pieces:locales',
	enforce: 'pre',
	preGenericsInitialization(_client, options) {
		if (options.i18n) options.i18n = registerSharedLocales(options.i18n, localesPath);
	}
});
