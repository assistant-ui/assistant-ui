---
"@assistant-ui/trajectory": patch
---

fix: a call without a command or children opens, a command that outgrew its statements stays drawn, and a subagent launched in the background says "in the background" (`taskState`'s new `background`) until a notification says how it ended; a command drawn as written lists what each recorded command printed; text that wasn't read as Markdown keeps its spaces in `<safe-hast>` itself, a copy leaves out the marks that set text's direction, and a cut part, error or summary says its size beside itself
