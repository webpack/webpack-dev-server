---
"webpack-dev-server": patch
---

Harden the hot socket. An upgrade the hot endpoint does not take, with no other listener to answer it, gets a 404 and is closed, and a reset on any upgrade socket no longer crashes the server. The hot endpoint's Host/Origin check is in place as soon as the socket exists, so a socket on a port of its own is checked during plugin mode's first build. That socket also binds to `host`, or to loopback under `ipc`, unless `webSocketServer.options.host` says otherwise.
