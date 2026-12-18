---
"@assistant-ui/core": patch
"@assistant-ui/react-google-adk": patch
"@assistant-ui/react-ag-ui": patch
"@assistant-ui/react-a2a": patch
"@assistant-ui/eve": patch
"@assistant-ui/react-opencode": patch
---

Runtime adapters handle agent input more defensively:

- `react-google-adk`: a confirmation request maps onto a tool call only when every call under that id has the quoted name and arguments; tool-result grouping no longer scans quadratically.
- `react-ag-ui`: JSON Patch state and activity deltas that copy past a size limit are rejected, and a patch no longer writes into the received event.
- `react-a2a`: data parts nested deeper than 16 levels are rendered as compact JSON instead of indented JSON.
- `eve`: a stored event without `data` is skipped, and a typed answer to a free-form question is not sent as the approve option.
- `react-opencode` and core: a permission or question request is paired with its call by message id and call id, and a tool part's approval is answered from that part when calls in one message share an id.
