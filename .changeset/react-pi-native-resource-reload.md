---
"@assistant-ui/react-pi": patch
---

The Pi node supervisor supports an experimental `allowResourceReload` option that lets extension commands call `ctx.reload()` on a single idle session, and rejects other session-replacement command actions.
