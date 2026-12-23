import { envParseString, setup as envRun } from '@wolfstar/env-utilities';
import { initializeSentry, setInvite, setRepository } from '@wolfstar/shared-http-pieces';
/* oxlint-disable import/first -- side-effect setup modules must run after env load preparation */
// Adds the shared commands, listeners and locales. `src/main.js` activates `@wolfstar/plugin-i18next` itself.
import '@wolfstar/shared-http-pieces/register';

export function setup() {
	// From src/lib/setup → src/.env
	envRun();

	setRepository('stars-components');
	setInvite(envParseString('DISCORD_CLIENT_ID'), '0');
	initializeSentry();
}
