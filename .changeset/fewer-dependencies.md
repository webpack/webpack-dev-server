---
"webpack-dev-server": patch
---

Drop the `graceful-fs`, `ipaddr.js`, `p-retry` and `@types/bonjour` dependencies in favour of `node:fs`, `node:net` and a plain retry loop.
