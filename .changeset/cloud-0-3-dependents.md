---
"@assistant-ui/core": patch
"@assistant-ui/react": patch
---

Depends on the `assistant-cloud` npm package 0.3.0. The Assistant Cloud runtime calls its `CloudMessagePersistence.beginRun` and `threadRunOf`, which `assistant-cloud` 0.2.x does not have. Run leases need an Assistant Cloud server at v0.2.12 or newer. If your app depends on `assistant-cloud` directly, upgrade it to 0.3.0 together with this release.
