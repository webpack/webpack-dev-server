---
"webpack-dev-server": minor
---

Add `static.followSymlinks`. `false` refuses, with `403`, a request for anything a symbolic link (or a Windows junction) in a static directory leads to outside it; a link to somewhere inside the directory still works. The default stays `true`, and will be `false` in the next major release.
