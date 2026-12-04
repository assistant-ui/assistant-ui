---
"assistant-stream": patch
"@assistant-ui/react-mcp": patch
"@assistant-ui/ai-sdk": patch
"@assistant-ui/react-pi": patch
---

Browser and AI SDK MCP connections share one connect-and-list deadline helper, and Pi event subscriptions use core's run leases for stale event checks.
