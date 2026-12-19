---
"cmdfold": patch
---

fix: git and gh words are judged with their quotes taken off (`git -c 'core.pager=sh -c x' log` stays neutral, `gh api -X "GET"` reads), and an option's value that looks like a flag is skipped (`git branch --sort -committerdate` and `git tag --sort -version:refname` read, `git log --grep --output` reads)
