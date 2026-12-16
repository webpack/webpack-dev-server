---
"webpack-dev-server": patch
---

Fix a negated `watchFiles` path that is not a glob, such as `!public/skipped.txt`, not excluding anything.
