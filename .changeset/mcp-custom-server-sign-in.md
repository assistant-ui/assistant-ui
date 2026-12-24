---
"@assistant-ui/react-mcp": patch
---

fix sign-in for servers the user added. `McpOAuthCallback` and `useMcpOAuthCallback` wait for stored servers to load, and `addCustomServer` resolves once `server({ id })` can find the new server.
