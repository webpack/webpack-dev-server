---
"webpack-dev-server": patch
---

Refuse a request to open the editor that shows no page it came from, when the server is reached through a network address. Over `http:` anywhere but `localhost` a browser sends neither `Sec-Fetch-Site` nor `Origin`, so any page could have the developer's editor open a file of its choosing. The overlay's own request carries its `Referer` and keeps working, as does every request through `localhost`.

With `allowedOrigins` set, opening the editor is also limited to the server's own page, by its exact origin, and to a request that carries the hot token, which the overlay's does. An origin `allowedOrigins` lists, every origin with `"all"`, and `file:` and browser-extension pages can still use the server, but no longer open the developer's editor by that alone.
