---
"assistant-cloud": patch
---

A listed thread run whose `heartbeat_interval_ms` is present but malformed (not a positive finite number) now fails decoding with a `CloudResponseError`, like the other run fields, instead of silently dropping the interval and falling back to the default stale window. Runs from servers that do not report the interval still decode without it.
