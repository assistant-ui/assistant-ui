---
"assistant-stream": patch
"@assistant-ui/react-mcp": patch
"@assistant-ui/ai-sdk": patch
"@assistant-ui/react-pi": patch
---

MCP connections in the browser and in AI SDK tools share one connect-and-list deadline. A `connectionTimeout` above 2,147,483,647 ms now waits the full time instead of firing almost at once, and a connection that rejects after its deadline no longer surfaces an unhandled rejection. Pi event subscriptions use core's run leases for stale event checks.
