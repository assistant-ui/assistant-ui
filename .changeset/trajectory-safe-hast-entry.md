---
"@assistant-ui/trajectory": minor
---

feat!: the entry point `@assistant-ui/trajectory/safe-hast-element` is gone, and with it the type names `SafeHast`, `SafeNode`, `SafeElement` and `SafeCode`. To draw a message, await `messageTree` from `/tree` and give the result to `TrajectoryMessage` from `/react/tree`. To draw a `Prose` or `Plain` root from `/tree` alone, use any hast renderer, such as `hast-util-to-dom`. It leaves out the colors in `data.tokens`, and a root with `data.written` needs `white-space: pre-wrap`.

<!-- caret-break: intended -->
