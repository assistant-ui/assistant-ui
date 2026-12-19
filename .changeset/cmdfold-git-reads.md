---
"cmdfold": patch
---

fix: judge git's subcommand past its own options and their values (`git -C ~/x grep`, `git -c core.pager=cat log`, `--git-dir`, `--work-tree`, `--namespace`), and read `git grep`, `ls-remote`, `rev-list`, `show-ref`, `merge-base`, `name-rev`, `count-objects`, `var`, `check-attr`, `cherry`, `range-diff`, `whatchanged`, `verify-commit`/`verify-tag`, `fsck`, `stash list`/`show`, `worktree list`, `submodule status`, `notes list`/`show`, `config --get`/`--list`/`get`, and `branch`/`tag` listing forms (`--contains`, `--merged`, `--points-at`, `tag -l`); `remote add`/`set-url`, `reflog expire`/`delete`, `config k v` and `diff --output` edit

fix: read `jj log`/`diff`/`op log`/`bookmark list` (not `jj describe`), and `gh api` with `-X GET` fields or an inline GraphQL query
