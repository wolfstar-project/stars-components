# with-i18n

Full [`@wolfstar/plugin-i18next`](https://www.npmjs.com/package/@wolfstar/plugin-i18next) flow: the `i18n` client
option, `applyLocalizedBuilder`, `getSupportedUserLanguageT`, and locale JSON under
`src/locales/{{lng}}/{{ns}}.json`.

Ships `en-US` and `es-ES`. Change your Discord client language (or the guild preferred
locale) to see `/greet` switch.

```bash
cp .env.example src/.env
pnpm --filter with-i18n dev
```

The plugin is activated by the `stars` CLI (it is a runtime dependency with a `register` entry) and by
`@wolfstar/shared-http-pieces/register`; its `preLoad` hook initializes i18next before the commands are localized.

## Optional: checking translations with `i18next-cli`

This example is the pilot for [`i18next-cli`](https://www.i18next.com/cli) as a usage check next to the generated
key types (`@wolfstar/i18next-type-generator`) and the translation sync (Tolgee). It is a development dependency of
this example only, and **not** part of `pnpm lint`, CI or the quality gates.

```bash
pnpm --filter with-i18n i18n:status   # missing/absent translations per locale (exits 1 when incomplete)
pnpm --filter with-i18n i18n:lint     # interpolation checks (exits 1 on findings)
pnpm --filter with-i18n exec i18next-cli status --unused   # read-only unused key report
```

Only run `status` and `lint`. **Never run `extract` or `sync`** here: `src/locales/**` is managed (Tolgee) and they
rewrite those files. [`i18next.config.ts`](./i18next.config.ts) is the configuration used:

| Option                                                        | Why                                                                                                                                                                        |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `locales` / `extract.primaryLanguage`                         | `en-US` is the source, `es-ES` the secondary locale                                                                                                                        |
| `extract.output: src/locales/{{language}}/{{namespace}}.json` | The repository layout is `<lng>/<namespace>.json`; a namespace such as `commands/greet` is a subfolder                                                                     |
| `extract.nsSeparator: ':'`                                    | Keys are written `commands/greet:reply`                                                                                                                                    |
| `extract.functions: ['t']`                                    | The translate function is conventionally called `t`                                                                                                                        |
| `extract.useTranslationNames`                                 | Teaches the CLI that `getSupportedUserLanguageT`/`getSupportedLanguageT`/`fetchT` return a `t` function, so `const translate = getSupportedLanguageT(...)` is followed too |

### What it catches, what it misses

Checked against temporary fixtures (removed afterwards; `git diff src/locales` stayed empty):

| Case                                                                                                     | Result                                                                                                                                                                         |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `t('commands/greet:reply', { name })` through `getSupportedUserLanguageT` (nested namespace)             | Found                                                                                                                                                                          |
| Key used in code but absent from every locale                                                            | **Caught** by `status` (reported absent for both locales)                                                                                                                      |
| Key present in `en-US` but missing from `es-ES`                                                          | **Caught** by `status` (`es-ES` progress drops, key listed as absent)                                                                                                          |
| Locale text `{{nam}}` called with `{ name }`                                                             | **Caught** by `lint` (`nam` not provided, `name` not used)                                                                                                                     |
| Locale text `{{who}}` called without options                                                             | **Caught** by `lint`                                                                                                                                                           |
| Call through a variable not named `t` (`const translate = getSupportedLanguageT(...)`)                   | **Missed** with `functions: ['t']` alone; found once `useTranslationNames` lists the factory                                                                                   |
| Call with `count` while the locale has no plural forms                                                   | Reported as absent `key_one`/`key_other` (a true positive for plural keys, a surprise otherwise)                                                                               |
| Localized slash-command names/descriptions: `applyLocalizedBuilder(builder, 'commands/greet:name', ...)` | **Missed**: not a `t()` call, so a missing key there is not reported                                                                                                           |
| Option keys: `applyLocalizedBuilder(option, 'commands/greet:optionsName')`                               | **Missed** and the suffixed keys it adds at runtime (`optionsNameName`, `optionsNameDescription`) show up as false-positive "unused" keys, along with `name` and `description` |

Takeaways:

- Missing-locale reporting and interpolation checks are useful on direct `t()` calls, which the generated types do not
  cover (types check the key, not the other locales or the arguments).
- The Discord command localization helpers are invisible to the CLI. Treat `status --unused` as informational only, or
  pass `status.ignoreKeys` for those keys, and never let it delete keys (`extract` would).
- Dynamic keys are flagged by `wolfstar/no-dynamic-translation-key`
  (`@wolfstar/eslint-plugin-http-framework`), not by the CLI.
- Keep `@wolfstar/i18next-type-generator` (including `CustomResources`) as it is. `i18next-cli types` was not
  evaluated and stays deferred until nested namespaces and `CustomResources` compatibility are verified.
- Do not make this blocking in CI until more patterns and false positives are understood.
