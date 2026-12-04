---
"@assistant-ui/core": patch
"@assistant-ui/react-ink-markdown": patch
---

`useShikiHighlighter` clears its highlighter when it disposes the Shiki instance, so a subtree that reappears from a hidden `<Activity>` never renders with a disposed highlighter. Hosted remote thread lists reload on an adapter change without setting state in the effect body; the reload itself is unchanged.
