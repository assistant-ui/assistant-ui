---
"@assistant-ui/react": patch
---

Keyboard focus on a `ComposerPrimitive.Cancel` stop button moves to the composer input when the button is removed, such as when a run ends and the stop button is swapped for send, instead of falling to the document body. Pointer focus keeps the existing behavior.
