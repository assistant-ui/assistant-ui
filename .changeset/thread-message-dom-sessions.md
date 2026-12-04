---
"@assistant-ui/core": patch
"@assistant-ui/react": patch
"@assistant-ui/vue": patch
---

Escape in a nested React thread stops speech only in the innermost thread. React and Vue share Escape handling and message hover tracking. React, Vue and Svelte share viewport footer measurement.
