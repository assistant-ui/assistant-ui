---
"@assistant-ui/core": patch
---

The cloud running-threads store stops reading where nothing shows its state: a store switched off with `unstable_serverRuns` drops the threads it held instead of reporting them as running forever, and a hidden page holds no timer, so the tab no longer wakes every interval to skip the request — the visible edge reads again at once.
