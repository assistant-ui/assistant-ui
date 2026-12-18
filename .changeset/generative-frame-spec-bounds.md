---
"generative-frame": patch
---

fix(generative-frame): bound the work and memory a model-written spec can cost, and keep its failures inside the element

- `render_spec` and `validateSchema` report a bounded number of issues; `validateSpec` escapes each element id once.
- The 5000-element render budget counts across the whole walk, including repeats whose children are not a list.
- `$calc` formulas share one step budget per render, are parsed once per `$calc` object, and `currency()` reuses formatters.
- Patch `copy` is refused past 1,000,000 characters of JSON; the patches of one call or stream push, and the saved writes a state store replays, share their copies; write paths are limited to 256 levels.
- State store write logs, watch checks and `render_spec` replays no longer grow quadratically; watch loops stop after 50 rounds.
- Snapshots, shared model context and widget prompts give up at their size limit instead of expanding shared or sparse values.
- Props validation and `visible` conditions run inside the element's error boundary; a Standard Schema that throws or returns a promise is reported as not validated; a failed `$bindState` write goes to `onError` when given and is logged otherwise.
- Inline spec fence detection runs in linear time.
- Literal action params are checked against the catalog's schema; a renderer with a `catalog` runs `on` actions only for the component's listed events; swapping in another `createStateStore` store doesn't run watches.
- A `repeat.key` value that is not a string, number or boolean falls back to the index.
