---
"cmdfold": patch
---

feat: `roleOf(command)` tells whether a command only reads, writes files, or neither, and `rolesIn(lines, commands)` reads a folded command's commands in context: a `cd` that a write depends on no longer reads, and a loop, `if` or group that only reads is quiet as a whole
