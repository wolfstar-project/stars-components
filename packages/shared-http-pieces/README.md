<div align="center">
  <picture>
    <img src="https://cdn.wolfstar.rocks/assets/stars-components/wordmark.webp" alt="Stars Components" width="440" />
  </picture>

# @wolfstar/shared-http-pieces

**The shared commands and pieces used by Star Network's HTTP-only bots.**

[![version](https://npmx.dev/api/registry/badge/version/@wolfstar/shared-http-pieces)](https://npmx.dev/package/@wolfstar/shared-http-pieces)
[![downloads](https://npmx.dev/api/registry/badge/downloads/@wolfstar/shared-http-pieces)](https://npmx.dev/package/@wolfstar/shared-http-pieces)
[![license](https://img.shields.io/github/license/wolfstar-project/stars-components?style=flat-square&color=informational)](https://github.com/wolfstar-project/stars-components/blob/main/LICENSE)
[![Tolgee](https://img.shields.io/badge/Localization-Tolgee-1D2A3A?style=flat-square&logo=tolgee&logoColor=white)](https://app.tolgee.io/projects/33773)

</div>

## Description

The shared commands used for Star Network's HTTP-only bots.

## Setup

- Define `locales/{{lng}}/commands/shared:infoEmbedDescription` as a string. This is the content displayed in `/info`'s embed description.
- Define the information variables.
- Activate [`@wolfstar/plugin-i18next`](https://www.npmjs.com/package/@wolfstar/plugin-i18next) 5 yourself (a peer
  dependency): this package does not do it. See [Internationalization](#internationalization).
- Importing `@wolfstar/shared-http-pieces/register` adds this package's bundled locales and `commands/shared` namespace
  to your `Client`'s `i18n` option, while retaining the consumer's own locale path and namespaces. Import it before
  `new Client(...)`. The resolved path is also exported as `localesPath`, if you need it directly.

## Internationalization

With the Stars CLI, list the plugin's module in `modules`:

```ts
// stars.config.ts
import { defineConfig } from '@wolfstar/http-framework/config';

export default defineConfig({ modules: ['@wolfstar/plugin-i18next/module', '@wolfstar/shared-http-pieces'] });
```

Without it, pass the plugin's factory to the client:

```ts
import i18nPlugin from '@wolfstar/plugin-i18next/plugin';
import '@wolfstar/shared-http-pieces/register';

const client = new Client({ plugins: [i18nPlugin()], i18n: { defaultName: 'en-US' } });
```

In both cases, pass `i18n` to the `Client`: the shared locales are merged into that option. Set
`defaultLanguageDirectory`, `backend` and `i18next` there too, not in the plugin's factory or in the `i18n` key of
`stars.config`: the merge cannot see those, and overwrites them.

## As a module

Instead of importing `register`, list the package in `modules` in `stars.config` (it needs `@wolfstar/kit`, an
optional peer dependency):

```ts
// stars.config.ts
import { defineConfig } from '@wolfstar/http-framework/config';

export default defineConfig({ modules: ['@wolfstar/plugin-i18next/module', '@wolfstar/shared-http-pieces'] });
```

The module adds this package's locales with `ctx.addLocales` (the generated `stars:locales` plugin merges them into
the `i18n` option before `@wolfstar/plugin-i18next` builds its handler, keeping the project's own languages) and
registers the `@wolfstar/shared-http-pieces/pieces` plugin, which loads the shared commands and listeners. Importing `@wolfstar/shared-http-pieces/register` keeps working; use one or the
other, not both. Sentry and the information variables below are set up the same way either way.

The module owns the `httpPieces` key of `stars.config` (`meta.configKey`, read by `@wolfstar/kit` 0.2 and later). It takes
no options yet and only reserves the name. When it does, options written under the key and options given in the
`['@wolfstar/shared-http-pieces', options]` tuple of `modules` both work, and the tuple wins. To type the key in `defineConfig`,
import the package's types in `stars.config.ts` (`import type {} from '@wolfstar/shared-http-pieces/module';`), with
`@wolfstar/schema` installed.

## Usage

You can either register after setting environment parameters:

```typescript
process.env.CLIENT_REPOSITORY = 'https://github.com/wolfstar-project/wolfstar';
process.env.CLIENT_INVITE =
	'https://discord.com/oauth2/authorize?client_id=266624760782258186&permissions=534185897078&scope=bot%20applications.commands';

import '@wolfstar/shared-http-pieces/register';
```

Or import its utilities as well as registering:

```typescript
import { setRepository, setInvite } from '@wolfstar/shared-http-pieces';
import '@wolfstar/shared-http-pieces/register';

setRepository('wolfstar'); // setRepository('https://github.com/wolfstar-project/wolfstar');
setInvite('266624760782258186', '534185897078');
```

Furthermore, error handling can be enabled by setting the `SENTRY_DSN`, `@wolfstar/shared-http-pieces` includes a way to register [Sentry](https://docs.sentry.io) and registers handlers to handle errors into Sentry. The plugin also reads `SENTRY_ROOT` to set [`RewriteFrames`](https://docs.sentry.io/platforms/node/configuration/integrations/pluggable-integrations/#rewriteframes)'s root, defaults to `process.cwd()`.
