---
"webpack-dev-server": patch
---

Tighten the `Host` and `Origin` checks: an allowed `Host` no longer lets any origin through to the hot socket or a `ws: true` proxy without comparing the two, `client.webSocketURL.hostname` makes a name one the server answers to but no longer opens it to other origins, only a scheme ending in `-extension` counts as a browser extension (not `http://name-extension:8000`), and `Sec-Fetch-Site: none` no longer counts as same-origin on `/webpack-dev-server/invalidate`, `/webpack-dev-server/open-editor` and the lazy compilation stream. Visiting `/webpack-dev-server/invalidate` in the address bar now shows a button that recompiles.
