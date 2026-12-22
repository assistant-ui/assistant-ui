---
"@assistant-ui/react-google-adk": patch
---

return HTTP 409 for checkpoint replacements on hosts without rewind support. existing custom proxies can still stream without a confirmation header. to confirm before the first event, deploy proxy support first and send `X-Assistant-UI-ADK-Rewound: 1` after committing the replacement. expose the header with `Access-Control-Expose-Headers` for cross-origin clients.
