---
"assistant-stream": patch
"@assistant-ui/react": patch
---

Tool arguments and WebMCP tool arguments are now validated when the Standard Schema is a function, as ArkType and Effect schemas are, and such a schema is converted to JSON Schema for the model and WebMCP. It was treated as plain JSON Schema, so values it rejects reached `execute` and the function itself was sent as the parameter schema.
