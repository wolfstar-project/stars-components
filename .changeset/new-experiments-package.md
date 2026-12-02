---
'@wolfstar/experiments': minor
---

Add `@wolfstar/experiments`: the feature-flag experiments of the WolfStar network, shared by WolfStar, Staryl, the dashboard and Ring. It has the MurmurHash3 bucketing (`computePosition`), a pure resolver over one definition or a snapshot (`resolveDefinition`, `resolveFromSnapshot`), a reader for Ring's snapshot (`parseSnapshot`) and `ExperimentClient`, which keeps the snapshot in memory with ETag polling so a check never waits on the network.
