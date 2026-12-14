---
"webpack-dev-server": patch
---

Drop the `graceful-fs`, `ipaddr.js`, `p-retry` and `@types/bonjour` dependencies in favour of `node:fs`, `node:net` and a plain retry loop. The `IPv4` and `IPv6` type aliases, which only re-exported the `ipaddr.js` types and were not used by any option or method, are gone with it.
