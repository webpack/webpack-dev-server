---
"webpack-dev-server": patch
---

Resolve relative literal watch ignores against the configured working directory. Continue honoring the legacy Chokidar polling environment variables for dev-server watchers after the move to Watchpack.
