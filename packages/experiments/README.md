<div align="center">
  <picture>
    <img src="https://cdn.wolfstar.rocks/assets/stars-components/wordmark.webp" alt="Stars Components" width="440" />
  </picture>

# @wolfstar/experiments

**Feature-flag experiments for the WolfStar network, resolved the same way in every bot and site.**

[![version](https://npmx.dev/api/registry/badge/version/@wolfstar/experiments)](https://npmx.dev/package/@wolfstar/experiments)
[![downloads](https://npmx.dev/api/registry/badge/downloads/@wolfstar/experiments)](https://npmx.dev/package/@wolfstar/experiments)
[![license](https://img.shields.io/github/license/wolfstar-project/stars-components?style=flat-square&color=informational)](https://github.com/wolfstar-project/stars-components/blob/main/LICENSE)

</div>

## Description

Ring keeps the definitions of the experiments and their overrides. WolfStar, Staryl and the dashboard have to agree on which guild or user is in an experiment, so the hash and the order of the checks live here, once. The package has no dependencies and runs on Node.js, Workers and in the browser.

An experiment is a key (`{YYYYMMDD}-{category}-{slug}`), a rollout on a scale of 0 to 10000 and, optionally, a window, a bot and manual overrides. An entity is resolved in this order: disabled, outside the window (or of the wrong kind of entity), override, and then `MurmurHash3("{key}:{entityId}") % 10000` against the rollout, the same bucketing Discord uses.

## Usage

```typescript
import { ExperimentClient } from '@wolfstar/experiments';

const experiments = new ExperimentClient({
	url: 'https://ring.example/experiments/snapshot',
	token: process.env.INTERNAL_RING_TOKEN,
	botId: 'wolfstar'
});
await experiments.start(); // reads the snapshot, then again every minute; never throws

if (experiments.isEligible('20261202-logging-server-updated-v2', 'guild', guildId)) {
	// the new layout
}
```

`isEligible` reads memory only. Until a snapshot has been read, and for a key the snapshot does not hold, it answers `false`, so a feature behind an experiment stays off exactly as it is when no experiment exists. A failed read keeps the last good snapshot and is reported to `onError`.

Without a client, resolve against any snapshot with `resolveFromSnapshot(snapshot, key, 'guild', id, { botId })`, or against one definition with `resolveDefinition`.

## Scope of an experiment

An experiment with a `botId` only resolves for a consumer with that `botId`; one without applies to every consumer. A consumer ignores the keys it does not know.

## Keeping the bucketing stable

`computePosition` is a contract between repositories: a change in it moves guilds in and out of every running experiment. The tests pin it to values computed with an independent implementation of MurmurHash3.
