---
"safe-content-frame": patch
"generative-frame": patch
"@assistant-ui/react": patch
---

feat: frames render on `scf.web-sandbox.dev` in browsers that know its Public Suffix List entry, and on `scf.auiusercontent.com` in others. A page with a Content Security Policy allows both in `frame-src`. Frames with a fixed `salt` start with empty storage when their browser moves over; `unsafeShimDomain: "scf.auiusercontent.com"` keeps the earlier address.
