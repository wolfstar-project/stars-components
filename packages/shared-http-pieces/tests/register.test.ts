import { fileURLToPath } from 'node:url';

describe('register', () => {
	test('GIVEN the app activates plugin-i18next AFTER importing register THEN the bundled locales are still loaded', async () => {
		await import('../src/register.js');
		const { Client, container } = await import('@wolfstar/http-framework');
		const { default: i18nPlugin } = await import('@wolfstar/plugin-i18next/plugin');

		new Client({
			discordPublicKey: '0'.repeat(64),
			discordToken: 'MA.test.token',
			clientId: '0',
			plugins: [i18nPlugin()],
			i18n: {
				defaultLanguageDirectory: fileURLToPath(new URL('./fixtures/locales', import.meta.url)),
				defaultName: 'en-US'
			}
		});
		await container.i18n.init();

		const t = container.i18n.getT('en-US');
		expect(t('commands/consumer:hello')).toBe('Hello');
		expect(t('commands/shared:infoFieldUptimeTitle')).toBe('Uptime');
	});
});
