---
"@assistant-ui/react-ag-ui": patch
---

Each AG-UI run owns its agent, event aggregator, tool call buffers, abort controller and drain state, so a replacement run cannot share state with the run it replaces.
