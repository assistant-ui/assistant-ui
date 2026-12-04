---
"@assistant-ui/core": patch
"@assistant-ui/react": patch
"@assistant-ui/vue": patch
---

React and Vue reasoning scroll locks run on one shared DOM implementation in core. When React and Vue lock the same scroller, it stays locked until both release it.
