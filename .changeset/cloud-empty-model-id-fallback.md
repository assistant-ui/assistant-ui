---
"assistant-cloud": patch
---

treat an empty model ID in run metadata as missing, so telemetry falls back to the custom or step model ID instead of reporting an empty one.
