---
"webpack-dev-server": patch
---

Fix `watchFiles` and `static.watch` not reloading the page when a folder on the path has characters such as `()` or `[]` in its name, as in `New folder (2)`.
