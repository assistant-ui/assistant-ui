---
"@assistant-ui/next": patch
---

Webpack builds now run the `"use generative"` loader on installed packages too, so a toolkit shipped in `node_modules` is split like an app file and its backend `execute` stays out of the client bundle.
