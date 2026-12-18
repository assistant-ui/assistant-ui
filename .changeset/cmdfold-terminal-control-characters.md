---
"cmdfold": patch
---

The `cmdfold` CLI prints control characters and bidirectional controls as `\uXXXX` escapes when its output goes to a terminal. A command could hide itself from the person reviewing it, for example with an erase-line sequence or a carriage return inside a comment, so that the screen showed a different command from the one that runs. Piped output is unchanged.
