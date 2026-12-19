---
"cmdfold": patch
---

feat: a loop, `if`, `case` or group laid over several lines gives its opening command the role of all it runs, and each command lists the block's lines with no command (`done`, `fi`, `esac`) in a new `structure` field; a `case` reads by its arms (its word and patterns run nothing); package runners (`npx`, `pnpm exec`/`dlx`, `yarn dlx`, `bunx`, `npm exec`, `bun x`, a `pkg@version` spec) are looked through to the program they run; more `wrangler` reads (`whoami`, `deployments`, `versions`, `kv key list`)
