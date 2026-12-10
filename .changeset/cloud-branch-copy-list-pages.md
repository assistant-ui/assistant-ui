---
"assistant-cloud": patch
"@assistant-ui/core": patch
---

`assistant-cloud` exports `listThreadMessagePages(cloud.threads.messages, threadId, format?)`, the paging loop behind `threads.messages.listPages`, which needs only the client's `list`. Assistant Cloud branch copies in `@assistant-ui/core` page with it, so an `AssistantCloud` from `assistant-cloud` 0.2.x still copies branches.

`instanceof CloudAPIError` matches a `CloudAPIError` thrown by any copy of `assistant-cloud`, by its `name` and numeric `status`, so the runtime treats an error from an app's own `assistant-cloud` 0.2.x client as the cloud error it is: a refused branch copy is skipped, and a rate-limited run report can be sent again.
