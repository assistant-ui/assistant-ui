---
"assistant-ui": patch
---

`assistant-ui cloud setup` writes a value to `.env.local` only when dotenv reads it back unchanged, and stops with an error when the setup response carries any other API key, workspace ID or origin
