---
"webpack-dev-server": patch
---

With `allowedOrigins` set to a list, the page's own origin is now the host and port it reached the server by, exactly, rather than its hostname on any port with the loopback names counted as one. Before, a page another server served on `localhost` could read the bundles through CORS and receive hot updates.
