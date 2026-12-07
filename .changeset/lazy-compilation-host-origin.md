---
"webpack-dev-server": patch
---

Put lazy compilation on the dev server's own port behind the `Host` and `Origin` checks: webpack's lazy compilation backend now gets a stand-in for the HTTP server, and its `/lazy-compilation-using-*` requests reach it only after those checks, instead of being answered before any middleware runs. Pages opened at another name for this machine (`app.localhost`, `127.0.0.2`) still reach it, and the stream's `Access-Control-Allow-Origin` names the page's origin instead of `*`.
