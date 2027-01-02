import { ListenHostKey } from './listen-host.js';

/** Translations by language, then by namespace (`commands/ping`): what i18next takes as its `resources`. */
export type BundledLocales = Record<string, Record<string, Record<string, unknown>>>;

/**
 * The translations a bundler put in its output, for a runtime with no directory of the project to read: the files of
 * `src/locales`, and the ones the modules added with `ctx.addLocales`. The Nitro entry of `stars build` registers them as
 * the `locales` of its {@link ListenHost}. They are only evaluated when this is called.
 *
 * @returns `null` when nothing bundled any.
 */
export async function getBundledLocales(): Promise<BundledLocales | null> {
	const host = (globalThis as Record<symbol, unknown>)[ListenHostKey] as { locales?: () => Promise<BundledLocales | null> } | undefined;
	return (await host?.locales?.()) ?? null;
}
