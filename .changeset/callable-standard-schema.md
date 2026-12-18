---
"assistant-stream": patch
"@assistant-ui/react": patch
---

Tool arguments and WebMCP tool arguments are now validated when the Standard Schema is a function, as ArkType and Effect schemas are. Such a schema was treated as plain JSON Schema, so values it rejects reached `execute`.
