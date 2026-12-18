---
"cmdfold": patch
---

feat: `roleOf(command)` tells whether a command only reads, writes files, or neither, and `rolesIn(lines, commands)` reads a folded command's commands in context: a `cd` that a write depends on no longer reads, and a loop, `if` or group that only reads is quiet as a whole; `partsOf(command)` finds a command's plumbing and the inline code its programs take (`python3 -c`, `node -e`, `sh -c`, from the `INLINE_CODE` table), and `stdinLanguageOf(command)` names the language a heredoc feeds
