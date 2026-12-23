import { envParseInteger, envParseString } from '@wolfstar/env-utilities';
import { Client, container } from '@wolfstar/http-framework';
import i18nPlugin from '@wolfstar/plugin-i18next/plugin';
import { registerCommands } from '@wolfstar/shared-http-pieces';
import { createStarsBanner } from '@wolfstar/start-banner';
import { morning } from 'gradient-string';
import { fileURLToPath } from 'node:url';
import { setup } from './lib/setup/all.js';

await setup();

const client = new Client({
	plugins: [i18nPlugin()],
	i18n: {
		// `stars build` copies `src/locales` next to the compiled entry point.
		defaultLanguageDirectory: fileURLToPath(new URL('./locales', import.meta.url)),
		defaultName: 'en-US'
	}
});
await client.load();

void registerCommands();

const address = envParseString('HTTP_ADDRESS', '0.0.0.0');
const port = envParseInteger('HTTP_PORT', 3000);
await client.listen({ address, port });

console.log(
	morning.multiline(
		createStarsBanner({
			name: ['Stars Components', 'with-subcommands example'],
			extra: [
				'',
				`Loaded: ${container.stores.get('commands').size} commands`,
				`      : ${container.stores.get('interaction-handlers').size} interaction handlers`,
				`Listening: ${address}:${port}`
			]
		})
	)
);

container.logger.info('Ready');
