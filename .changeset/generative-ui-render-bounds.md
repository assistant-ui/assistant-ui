---
"@assistant-ui/generative-ui": patch
---

fix(generative-ui): keep model-written trees, specs and Slack/Teams conversions bounded

- Rendering: a long or repeated `$key` keys siblings in linear time; `props.children` on a legacy node is normalized under the same depth and node limits; image `alt` and slider labels accept only text.
- `specToUISpec`: bound reads are shared and resolved in linear time, state-path and name lookups skip keys over 1,000 characters, and copying through params is capped.
- Slack: discarded `Markdown` doesn't spend the escape budget again, shared payloads are measured once per object, a clamp can't leave a broadcast mention, and a cleared input decodes as empty.
- Teams: repeated input ids are deduplicated in linear time.
- Table cells share formatters; React Native tables and list rows no longer repeat long labels per cell; the React Native slider tolerates very fine steps.
- `imageOrigins` rejects a backslash after a listed origin; Vue `toSpecCatalog` reads props declared through `extends` and `mixins`.
