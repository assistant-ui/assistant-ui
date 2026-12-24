---
"@assistant-ui/react-mcp": patch
---

fix sign-in for servers the user added. `McpOAuthCallback` and `useMcpOAuthCallback` wait for stored servers to load, and `addCustomServer` waits until the new server is mounted, so `server({ id })` finds it.
