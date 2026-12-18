---
"@assistant-ui/core": patch
"@assistant-ui/ai-sdk": patch
"@assistant-ui/react-a2a": patch
"@assistant-ui/react-opencode": patch
---

Small runtime fixes:

- Generative UI: a node `key` that is not a string or number falls back to its position, and a very long `children` list no longer overflows the stack.
- `defaultDirectiveFormatter.serialize` quotes labels and ids that contain line breaks or other control characters.
- `respondToToolApproval` rejects an `optionId` that the request declares more than once.
- The local runtime waits for a final result before resuming after a human tool or undecided approval receives a preliminary one.
- `RemoteThreadList` gives the first new thread a per-process local id where there is no `document` (Ink, React Native).
- Image media type checks read only the data URL header, and replaying an interactable update with many added items is linear.
- `@assistant-ui/ai-sdk`: a tool result's `_meta.ui.resourceUri` opens an MCP App only for calls marked as MCP calls, and a timed-out MCP connection attempt is cancelled.
- `@assistant-ui/react-a2a`: artifacts with non-string `artifactId`, `name` or `description` are refused as malformed.
- `@assistant-ui/react-opencode`: a tool attachment without a url is omitted instead of throwing.
