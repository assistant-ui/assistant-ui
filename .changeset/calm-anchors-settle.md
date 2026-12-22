---
"@assistant-ui/store": patch
---

Hold the away-from-bottom report while a top-anchored reply resize settles, so the scroll-to-bottom affordance does not flash as the reserve adjusts. A reader scroll away still reports immediately, and a reply that genuinely overflows reports once the settled geometry confirms it.
