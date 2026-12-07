---
"webpack-dev-server": patch
---

Answer `400` from `/webpack-dev-server/open-editor` when `launch-editor` cannot read the `fileName`, instead of leaving a rejected promise that stops the server under a `connect` app, and send the status text rather than a stack trace with absolute paths from the default Express app's error pages.
