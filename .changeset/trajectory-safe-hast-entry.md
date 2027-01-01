---
"@assistant-ui/trajectory": minor
---

feat!: the entry point `@assistant-ui/trajectory/safe-hast-element` is gone. To draw messages, give `TrajectoryMessage` from `/react/tree` what `messageTree` returns. To draw a `SafeHast` root alone, use any hast renderer, such as `hast-util-to-dom`: the root is ordinary hast. A renderer leaves out the colors in `data.tokens`, and a root with `data.written` needs `white-space: pre-wrap`.

<!-- caret-break: intended -->
