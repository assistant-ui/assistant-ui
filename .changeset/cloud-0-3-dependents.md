---
"@assistant-ui/core": patch
"@assistant-ui/react": patch
---

Depends on assistant-cloud 0.3.0, whose `CloudMessagePersistence` keeps the thread's run lease (Assistant Cloud v0.2.12 or newer). The Assistant Cloud runtime calls its `beginRun` and `threadRunOf`, which assistant-cloud 0.2.x does not have.
