---
"@assistant-ui/react": patch
---

feat: let desktop hosts serve MCP App documents through a local protocol with `sandbox.unsafeCreateLocalDocument`. SafeContentFrame remains the default. if the shim fails to load, the widget now shows `errorFallback` or `fallback` and still calls `handlers.onError`.
