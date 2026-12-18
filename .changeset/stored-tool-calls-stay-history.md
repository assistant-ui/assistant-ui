---
"@assistant-ui/core": patch
"@assistant-ui/ai-sdk": patch
"@assistant-ui/react-ag-ui": patch
---

Frontend tools run only for calls made live in the current session, with the arguments the thread shows:

- Tool calls brought in by `thread.import()`, `thread.reset(initialMessages)`, a branch switch, a thread switch (AG-UI), a chat switch (`useAISDKRuntime`), a late `messageRepository`, or a load that publishes messages in the same commit that ends loading are history and do not run.
- Restored calls that repeat a tool call id stay history, and a call without an id gets the same fallback id on every conversion.
- The fallback id comes from the message id and the call's position, so a host that supplies neither message ids nor tool call ids gives a regenerated message's call the id of the call it replaces, and that call does not run. Supply either id to run it.
- A call whose arguments or tool name change before it is handed to `execute` runs with what the thread shows; a `human()` request made after the arguments changed is rejected.
- A call is not handed to `execute` when its run ended in an error before the provider answered or gated it.
- On the local runtime, a result added while the run is streaming stays on its call only while the call's name and arguments are unchanged.
- `@assistant-ui/ai-sdk` skips a message part that repeats a tool call id.
