---
"webpack-dev-server": major
---

Match `watchFiles` and `static.watch` globs with `webpack.util.glob` instead of `picomatch`. A glob now needs a webpack version that provides `webpack.util.glob`, while literal paths still work without webpack, and patterns follow webpack's glob dialect, so `[!a]` is a negated class.
