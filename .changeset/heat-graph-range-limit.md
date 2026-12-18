---
"heat-graph": patch
---

`HeatGraph.Root` now limits the date range to the ten years (3,660 days) that end at `end`, so a `start` and `end` read from a tool result or a persisted thread cannot request millions of cells and run the page out of memory. A `start` earlier than that limit is moved forward to it.
