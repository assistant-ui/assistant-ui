---
"@assistant-ui/agent-launcher": patch
---

`launch` passes the message to `claude` after `--plugin-dir` and `--`, so a prompt that starts with `-` or equals a `claude` subcommand name is sent as the first message instead of being read as an option or command.
