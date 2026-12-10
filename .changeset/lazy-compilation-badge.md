---
"webpack-dev-server": minor
---

Tell the page which modules lazy compilation starts compiling when the page begins using them, so it does not look broken while it waits. The server publishes `{ action: "lazy-compiling", modules }` to the hot clients, and webpack-dev-middleware's client, from the release that adds it, names them in its building badge until that build finishes.
