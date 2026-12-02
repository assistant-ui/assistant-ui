---
"@assistant-ui/react-ag-ui": patch
---

update `@ag-ui/client` to 1.0.5, which takes zod as a peer, so installs no longer pull in a separate zod 3 copy affected by GHSA-mrhx-c7xc-m3w5.
