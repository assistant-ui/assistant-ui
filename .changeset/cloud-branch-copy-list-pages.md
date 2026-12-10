---
"assistant-cloud": patch
"@assistant-ui/core": patch
---

`assistant-cloud` exports `listThreadMessagePages(cloud.threads.messages, threadId, format?)`, the paging loop behind `threads.messages.listPages`, which needs only the client's `list`. Assistant Cloud branch copies in `@assistant-ui/core` page with it, so an `AssistantCloud` from `assistant-cloud` 0.2.x still copies branches.
