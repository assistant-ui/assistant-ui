---
"setup-agent": patch
"assistant-ui": patch
---

The CLI and the setup app share setup-agent's checkout client, catalog parsing, endpoint defaults, setup prompt, agent name registry, browser command and path containment helpers through an internal entry.
