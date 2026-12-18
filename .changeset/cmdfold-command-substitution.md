---
"cmdfold": patch
---

feat: a command substitution that runs a chain (`k=$(a 2>&1 | grep x | head -1)`) now breaks inside, one command per line, like a `( )` group; one with a single command, or inside quotes, stays whole
