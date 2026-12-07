import { defineConfig } from 'i18next-cli';

// Opt-in pilot: only `i18next-cli status` and `i18next-cli lint` are used (see README). Never run `extract` or `sync`
// against these files, `src/locales` is the managed source of truth (Tolgee) and `@wolfstar/i18next-type-generator`
// derives the key types from it.
export default defineConfig({
	locales: ['en-US', 'es-ES'],
	extract: {
		input: ['src/**/*.ts'],
		output: 'src/locales/{{language}}/{{namespace}}.json',
		primaryLanguage: 'en-US',
		secondaryLanguages: ['es-ES'],
		keySeparator: '.',
		nsSeparator: ':',
		functions: ['t'],
		useTranslationNames: ['getSupportedUserLanguageT', 'getSupportedLanguageT', 'fetchT']
	}
});
