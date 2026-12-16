---
"webpack-dev-server": patch
---

Fix `watchFiles` and `static.watch` not reloading the page when a folder on the path has characters such as `()` or `[]` in its name, as in `New folder (2)`.

Keep ignored and negated glob exclusions effective when paths with glob characters already exist.
