---
"webpack-dev-server": patch
---

Keep what an `allowedOrigins` list decided for a response when a proxy target, or another handler, sets headers of its own. `Vary` keeps `Origin`, and now also names `Referer`, `Sec-Fetch-Site` and `Sec-Fetch-Mode`, which a request without `Origin` is judged by, so a cache does not hand one page's answer to another. A target's `Access-Control-Allow-Credentials` is dropped when this server allowed the origin without credentials and the target named no origin of its own.
