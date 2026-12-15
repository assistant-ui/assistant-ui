---
"@assistant-ui/core": patch
---

`AssistantCloudThreadHistoryAdapter.load` and `FormattedCloudHistory.load` now account for elapsed time since the thread run's `readAt` timestamp when judging whether a loaded run is still in progress.
