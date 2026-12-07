---
"webpack-dev-server": patch
---

Guard the hot endpoint of a middleware that `setupMiddlewares` assigned to `devServer.middleware`. A refused upgrade now gets its status line before it is closed, including over https. Under `ipc`, a hot socket on a port of its own binds to `host` when one is given.
