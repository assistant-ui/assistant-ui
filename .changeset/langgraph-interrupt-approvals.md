---
"@assistant-ui/react-langgraph": patch
"@assistant-ui/react-langchain": patch
---

LangGraph interrupts and tool approvals:

- A resume sent through a tool approval or `useLangGraphSendCommand` is keyed by the id of the interrupt shown when it was sent (`{ [id]: value }`), so it only answers that interrupt. A command already keyed by interrupt id is sent unchanged. `LangGraphInterruptState` declares the optional `id`.
- An interrupt stays pending when another task of the same run reports after it; interrupts raised in separate `updates` events are collected by `id`, and a frontend tool call a parallel task makes after the pause is held until the resume.
- A `humanInTheLoopMiddleware` review applies only to the calls of the message it gates; when a gated call shares its id with another call of that message, the review goes to the interrupt hooks instead of the approval card.
- Handling a frontend tool result no longer rescans the thread for each parallel call.
