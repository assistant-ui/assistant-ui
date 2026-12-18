---
"@assistant-ui/core": patch
---

Changing the Cloud `scopeId` (or replacing the thread list adapter with one that declares a different `storeKey`) now drops the open new-thread draft, including its typed text, attachments and a first message still waiting for its thread to be created, and opens an empty draft in the new scope. A replacement within the same scope keeps the draft as before.
