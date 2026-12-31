---
"@assistant-ui/ai-sdk": patch
---

fix: a shared `AISDKToolkit` tries to reconnect on the next `tools()` call after a stdio MCP server exits or an HTTP MCP session expires
