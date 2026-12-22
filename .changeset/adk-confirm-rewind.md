---
"@assistant-ui/react-google-adk": patch
---

require a confirmed session rewind before accepting a proxy edit or regeneration. custom proxies must send `X-Assistant-UI-ADK-Rewound: 1` on the replacement event stream after a successful rewind.
