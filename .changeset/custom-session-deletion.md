---
"@assistant-ui/core": patch
---

without `cloud`, deleting a thread calls the `delete` callback with the external id that `create` returned, and keeps the thread if that call fails.
