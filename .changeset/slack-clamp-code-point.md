---
"@assistant-ui/generative-ui": patch
---

Keep Slack conversion clamps from splitting a surrogate pair, which left a lone surrogate (rendered as U+FFFD) at the end of the clamped text.
