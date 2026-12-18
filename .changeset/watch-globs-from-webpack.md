---
"webpack-dev-server": minor
---

Match `watchFiles` and `static.watch` globs with `webpack.util.glob` when the compiler's webpack provides it (5.114.0 or later), so patterns follow webpack's glob dialect and `[!a]` is a negated class. Without it, globs fall back to `picomatch`.
