---
"assistant-ui": patch
---

fix: a new app from `assistant-ui create --native` passes its own `typecheck`: the paths into the assistant-ui repository are removed from every root tsconfig, not only `tsconfig.json`
