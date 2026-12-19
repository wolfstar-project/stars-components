---
'@wolfstar/shared-http-pieces': patch
---

Give `/info` explicit contexts (servers, direct messages with the bot, other private channels) and integration types (server and user install). Without them, Discord kept the contexts the command was first deployed with, and the command registry updated `/info` at every start.
