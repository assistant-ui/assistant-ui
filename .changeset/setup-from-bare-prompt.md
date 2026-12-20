---
"assistant-ui": patch
"@assistant-ui/react": patch
---

fix(cli): agents are pointed at `setup` with the exact command, told to run it in the background and to add `--unattended` when nobody answers, at the agent gate, at the top of `--help`, in the package description and in the `@assistant-ui/react` entry comment; `setup <url> stream` records the setup session again, so a setup resumed after a foreground call timed out still lets its `init`, `create` and `add` steps through
