---
"@assistant-ui/react-google-adk": patch
---

require a confirmed session rewind before accepting a proxy edit or regeneration. the stock route returns HTTP 409 if the host cannot rewind. deploy custom proxy support before upgrading the client. send `X-Assistant-UI-ADK-Rewound: 1` on the replacement event stream after a successful rewind. for cross-origin requests, expose the header with `Access-Control-Expose-Headers`.
