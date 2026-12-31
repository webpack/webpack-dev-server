---
"webpack-dev-server": patch
---

Compare the hostnames in `host`, `allowedHosts` and `client.webSocketURL.hostname` case-insensitively, so one written with capital letters no longer gets "Invalid Host header".
