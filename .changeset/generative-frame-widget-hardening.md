---
"generative-frame": patch
"@assistant-ui/react": patch
---

fix(generative-frame): validate what a widget frame and a model's widget tool calls send to the host

- `widget.screenshot()` resolves only with a PNG data URL; `inspect()`, `error` and `log` apply the frame's diagnostics limits on the host.
- `onOpenLink` and the MCP Apps bridge's `openLink` receive the parsed URL that was checked.
- `previewWidget` and `preview_widget` ignore a non-numeric `width` and an unknown `appearance`; the toolkit's preview frame uses the host's `widget.csp` and `widget.css`.
- Malformed `edit_widget` edits and `loading_messages` items no longer throw during render.
- The widget toolkit replays a thread's widget calls once per update.
- A widget's render report is not handed to a call with the same id in another thread.
