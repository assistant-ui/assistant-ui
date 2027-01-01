---
"safe-content-frame": patch
"generative-frame": patch
"@assistant-ui/react": patch
---

feat: frames render on `scf.web-sandbox.dev` by default. A page with a Content Security Policy adds `https://*.scf.web-sandbox.dev` to `frame-src`. Frames with a fixed `salt` start with empty storage at the new address; `unsafeShimDomain: "scf.auiusercontent.com"` keeps the earlier one.
