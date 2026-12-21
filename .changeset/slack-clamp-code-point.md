---
"@assistant-ui/generative-ui": patch
---

Keep Slack text clamps and Teams Diagram source and input ID clamps from splitting a surrogate pair, which left a lone surrogate (rendered as U+FFFD) at the end of the clamped text.
