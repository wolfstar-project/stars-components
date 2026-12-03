---
'@wolfstar/shared-http-pieces': patch
---

Show a single average CPU usage in `/info` instead of one value per core, which was unreadable on hosts with many cores. The value is now the share of time the cores spent busy rather than busy time divided by idle time.
