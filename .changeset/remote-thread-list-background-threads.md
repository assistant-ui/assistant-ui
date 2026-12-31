---
"@assistant-ui/core": patch
"@assistant-ui/react-langchain": patch
---

feat(core): expose `backgroundThreads` on `useRemoteThreadListRuntime` and `useStreamRuntime`

Passing `backgroundThreads: false` keeps only the active thread mounted: a switch unmounts the previous body and stops its hosted runtime instead of leaving it running. A hosted visible thread is wrapped in `RemoteThreadBody` in every mode, so its runtime has the `threadListItem` scope.
