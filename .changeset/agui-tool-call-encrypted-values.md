---
"@assistant-ui/react-ag-ui": patch
---

fix(react-ag-ui): tool calls keep their encrypted values. A `REASONING_ENCRYPTED_VALUE` for a tool call (`subtype: "tool-call"`) or for its tool result (`subtype: "message"` on the result's message id), and the `encryptedValue` of an imported `ToolCall` or tool message, are stored on the tool call part as `providerMetadata.agui.encryptedValue` and `resultEncryptedValue`, and `toAgUiMessages` sends them back on the tool call and its tool message. Pydantic AI uses them to keep a tool's kind and a failed result's outcome across requests.
