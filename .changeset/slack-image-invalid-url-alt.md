---
"@assistant-ui/generative-ui": patch
---

fix: drop Slack images whose URL does not parse as `http` or `https`, use `"Image"` for blank Slack alt text, and drop Teams images with a missing or blank URL
