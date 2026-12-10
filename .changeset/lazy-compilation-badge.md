---
"webpack-dev-server": minor
---

Tell the page which modules lazy compilation starts compiling when the page begins using them, so it does not look broken while it waits. The server publishes `{ action: "lazy-compiling", modules }` to the hot clients, and the client names them in its building badge until that build finishes. webpack-dev-middleware is now required at `^8.8.0`, the release whose client shows them.
