---
"setup-agent": patch
---

fix: refuse `--flag=value` instead of ignoring the value, so `env --file=.env` no longer writes the key to `.env.local`
