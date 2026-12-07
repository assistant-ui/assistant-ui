---
"@assistant-ui/react-langchain": patch
"@assistant-ui/react-langgraph": patch
---

`useStreamRuntime` and `useLangGraphRuntime` show a `humanInTheLoopMiddleware` review as a tool approval on each gated tool call, so the stock tool fallback's Allow and Deny buttons answer it. Allow resumes the call with `{ type: "approve" }` and Deny with `{ type: "reject", message }`, carrying the deny reason. When one turn gates several calls, the run resumes once every call has an answer. `LangGraphCommand.resume` now accepts any value, not only a string, so `useLangGraphSendCommand` can send the object an interrupt expects. `@assistant-ui/react-langchain/converter` gains `getHitlToolApprovalGates`, `projectHitlToolApprovals` and `decideHitlToolApproval`, which both runtimes share.
