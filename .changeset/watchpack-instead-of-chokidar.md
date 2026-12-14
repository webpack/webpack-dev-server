---
"webpack-dev-server": minor
---

Watch `watchFiles` and `static.watch` with watchpack, which webpack already watches with, instead of chokidar. The chokidar options still work: `usePolling` and `interval` become watchpack's `poll` (every 100ms unless told otherwise, as chokidar polls), an ignore function that takes two arguments still gets the stats, and globs keep matching files created later. A watcher in `server.staticWatchers` reports new files as a `change` of kind `add` instead of an `add` event.
