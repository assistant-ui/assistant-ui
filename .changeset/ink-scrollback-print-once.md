---
"@assistant-ui/react-ink": patch
---

with `windowSize` set, `ThreadPrimitive.Messages` prints each message to terminal scrollback once. after an edit, reload, or branch switch shortens the thread, messages already in scrollback no longer render again in the live region or print a second time when the thread grows, and a replacement message is never skipped; replacements render live below the printed history.
