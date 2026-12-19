---
'@wolfstar/http-framework': patch
---

Log why a command synchronization failed. Each failed scope now writes one warning with what it was doing, the command, and the reason Discord gave, such as `Commands: could not update /prune in global scope: Invalid Form Body; name[APPLICATION_COMMAND_TOO_LARGE]: Command exceeds maximum size (8000) (code 50035)`. Before, the log said only `1 scopes failed`: the causes stayed in the `AggregateError`, whose message is all a logger prints.
