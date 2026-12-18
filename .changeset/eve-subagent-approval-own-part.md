---
"@assistant-ui/eve": patch
---

When an Eve subagent asks for approval of, or asks a question about, one of its own calls, the request now appears as a separate tool-call part that carries that call's name and input. Previously it was attached to the call that delegated to the subagent, so the approval sat next to the delegating call's name and input while the call that actually ran on approval stayed hidden.
