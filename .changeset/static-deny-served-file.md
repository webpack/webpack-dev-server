---
"webpack-dev-server": patch
---

Make `static.deny` judge the file a request is served with rather than the request path: a trailing `#` or an absolute-form target, a name `staticOptions.extensions` or `index` completes, another spelling the file system resolves to the same file, the build output when it shares the directory, and a `historyApiFallback` rewrite no longer get past it. Patterns are matched in linear time, `?` matches one character outside the Basic Multilingual Plane too, and denied files are no longer watched.
