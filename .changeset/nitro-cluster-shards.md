---
'@wolfstar/nitro-server': minor
---

The Nitro entry runs a `node:cluster` shard manager, such as the `ClusterStrategy` of `@wolfstar/plugin-sharder`. The workers share one port, and the primary opens no server and exits once no shard is left. Needs Nitro `3.0.261029-rc` or later.
