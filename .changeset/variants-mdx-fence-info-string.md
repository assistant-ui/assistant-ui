---
"@assistant-ui/variants": patch
---

fix: a fence line with an info string inside an MDX code block no longer ends the block early, so example `<Variants>` tags in nested code samples are not scanned as real groups
