---
"webpack-dev-server": patch
---

Generate the self-signed development certificate with `node:crypto` instead of the `selfsigned` package, which removes 21 packages from the install. The certificate has the same names, extensions, key size and 30-day lifetime as before.
