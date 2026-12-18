---
"cmdfold": patch
---

fix: read CLI subcommands that only look as reads in any CLI (`ant auth status`, `vercel ls`, `kubectl get`, `aws … describe-*`), and any program given only `-v`, `-V`, `--version`, `-h` or `--help` (`node -v`)
