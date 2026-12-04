---
"@assistant-ui/react-a2a": patch
---

A history append that fails after a new history is applied no longer forgets a message id the new history reuses, so later tool updates still reach that message.
