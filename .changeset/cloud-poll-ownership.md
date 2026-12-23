---
"@assistant-ui/core": patch
"assistant-cloud": patch
"@assistant-ui/ai-sdk": patch
---

fix(core): keep a single Cloud poll on the selected branch when an earlier read finishes after a switch. formatted history reloads can check that the branch is still current before importing it.
