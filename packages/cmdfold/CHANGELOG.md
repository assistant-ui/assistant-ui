# cmdfold

## 0.2.4

### Patch Changes

- [#12006](https://github.com/assistant-ui/assistant-ui/pull/12006) [`59d119e`](https://github.com/assistant-ui/assistant-ui/commit/59d119e3186e9052d718a58e24e5d2084c3ba8bd) - fix(cmdfold): fold long lines of semicolons, deep groups and deep substitutions without stalling or overflowing the stack ([@Yonom](https://github.com/Yonom))

## 0.2.3

### Patch Changes

- [#11572](https://github.com/assistant-ui/assistant-ui/pull/11572) [`6898117`](https://github.com/assistant-ui/assistant-ui/commit/689811732663a774653c9a552235bfe775eff2f4) - fix(cmdfold): account for executable backtick substitutions in command roles while keeping quoted literals and heredoc delimiters unchanged. ([@jimmyallinai](https://github.com/jimmyallinai))

## 0.2.2

### Patch Changes

- [#11517](https://github.com/assistant-ui/assistant-ui/pull/11517) [`3b5ac16`](https://github.com/assistant-ui/assistant-ui/commit/3b5ac16240951c389ca68910dff7b8293ab7c56f) - recognize file writes behind shell wrappers, archive flags and output options, and keep dry runs and previews read-only when they produce no files. ([@jimmyallinai](https://github.com/jimmyallinai))

## 0.2.1

### Patch Changes

- [#11486](https://github.com/assistant-ui/assistant-ui/pull/11486) [`c6f2554`](https://github.com/assistant-ui/assistant-ui/commit/c6f2554c7af880c307ba3bb963287980f07f1e1a) - fix: judge git's subcommand past its own options and their values (`git -C ~/x grep`, `git -c core.pager=cat log`, `--git-dir`, `--work-tree`, `--namespace`), and read `git grep`, `ls-remote`, `rev-list`, `show-ref`, `merge-base`, `name-rev`, `count-objects`, `var`, `check-attr`, `cherry`, `range-diff`, `whatchanged`, `verify-commit`/`verify-tag`, `fsck`, `stash list`/`show`, `worktree list`, `submodule status`, `notes list`/`show`, `config --get`/`--list`/`get`, and `branch`/`tag` listing forms (`--contains`, `--merged`, `--points-at`, `tag -l`); `remote add`/`set-url`, `reflog expire`/`delete`, `config k v` and `diff --output` edit ([@Yonom](https://github.com/Yonom))
  
  fix: read `jj log`/`diff`/`op log`/`bookmark list` (not `jj describe`), and `gh api` with `-X GET` fields or an inline GraphQL query

- [#11489](https://github.com/assistant-ui/assistant-ui/pull/11489) [`2f820e8`](https://github.com/assistant-ui/assistant-ui/commit/2f820e83ad52f6d0740dd72bbb24d5a76c77e252) - fix: `git branch -rd`/`-aD` and other short clusters holding a delete, move, copy or upstream flag edit; `git -c`/`--config-env` setting a program git runs (`core.pager`, `alias.*`, `diff.*.textconv`) or a value from a variable stays neutral; `gh api graphql` with a field from a variable or substitution stays neutral ([@Yonom](https://github.com/Yonom))

- [#11490](https://github.com/assistant-ui/assistant-ui/pull/11490) [`4d93430`](https://github.com/assistant-ui/assistant-ui/commit/4d93430197e23774607467338fd778818fc8e085) - fix: git and gh words are judged with their quotes taken off (`git -c 'core.pager=sh -c x' log` stays neutral, `gh api -X "GET"` reads), and an option's value that looks like a flag is skipped (`git branch --sort -committerdate` and `git tag --sort -version:refname` read, `git log --grep --output` reads) ([@Yonom](https://github.com/Yonom))

## 0.2.0

### Minor Changes

- [#11448](https://github.com/assistant-ui/assistant-ui/pull/11448) [`23a09af`](https://github.com/assistant-ui/assistant-ui/commit/23a09afa77833fc64113c1a6e01efedb98755b89) - <!-- caret-break: intended --> ([@Yonom](https://github.com/Yonom))
  
  feat!: `fold(command)` returns a `Folded`: the laid-out `text`, each command's lines and role (`"read"`, `"edit"` or `"neutral"`, read in context: a `cd` a write depends on is not a read), the structure lines of a loop, `if` or group that only reads, and the command's `parts` (plumbing, and code in another language: inline code such as `python3 -c`, and a heredoc body a program reads as code). Migration: replace `fold(command)` with `fold(command).text`.

### Patch Changes

- [#11480](https://github.com/assistant-ui/assistant-ui/pull/11480) [`8e37217`](https://github.com/assistant-ui/assistant-ui/commit/8e372170b0b1dd8cbab9c824139bfd5305eb2daf) - feat: a loop, `if`, `case` or group laid over several lines gives its opening command the role of all it runs, and each command lists the block's lines with no command (`done`, `fi`, `esac`) in a new `structure` field; a `case` reads by its arms (its word and patterns run nothing); package runners (`npx`, `pnpm exec`/`dlx`, `yarn dlx`, `bunx`, `npm exec`, `bun x`, a `pkg@version` spec) are looked through to the program they run; more `wrangler` reads (`whoami`, `deployments`, `versions`, `kv key list`) ([@Yonom](https://github.com/Yonom))

- [#11457](https://github.com/assistant-ui/assistant-ui/pull/11457) [`52b6644`](https://github.com/assistant-ui/assistant-ui/commit/52b66443136c519212b117d79b663d4eea43e4e6) - fix: read CLI subcommands that only look as reads in any CLI (`ant auth status`, `vercel ls`, `kubectl get`, `aws … describe-*`), and any program given only `-v`, `-V`, `--version`, `-h` or `--help` (`node -v`) ([@Yonom](https://github.com/Yonom))
  
  fix: a background job last in a subshell keeps its `)` on its line (`(server &);`)
  
  fix: a variable assignment (`x=1`, `f=$(…)`, `export`, `local`) takes the role of what its substitutions run, and a multi-line `f=$(` and its `)` read with it

- [#11466](https://github.com/assistant-ui/assistant-ui/pull/11466) [`5811642`](https://github.com/assistant-ui/assistant-ui/commit/58116427cfb3c45daf43c98d3e0f88784da70df3) - fix: inline code that writes files (`fs.writeFileSync`, `open(…, "w")`, `File.write`) is an edit, and code that runs other programs or loads code of its own is neutral; `perl -pi -e` edits, and clustered switches (`perl -lne`, `ruby -pe`, `node -pe`) take code ([@Yonom](https://github.com/Yonom))

- [#11483](https://github.com/assistant-ui/assistant-ui/pull/11483) [`22b10cf`](https://github.com/assistant-ui/assistant-ui/commit/22b10cfbd34b137bf026eb56f781ce57d5644a44) - feat: read system tools that only look, judged by their words and flags: `ipconfig get…`, `tailscale status`/`ip`/`serve status`, `hostname` without a name, `scutil --get`/`--dns`, `networksetup -get…`/`-list…`, `ifconfig` without settings, `sysctl` without `-w` or `name=value`, `launchctl print`/`blame`, `defaults read`/`domains`/`find`, `security find-…`, `pmset -g`, `codesign -d`/`--verify`, `spctl --assess`, `pkgutil --pkgs`/`--files`, `diskutil list`/`info`, `top -l`, `ping -c`, `arp -a`, `route get`, `dig`, `netstat`, `sw_vers` and peers; `docker ps`/`logs`/`inspect`, `brew outdated`/`--prefix`/`doctor`, `npm config get`, `gcloud run services describe` ([@Yonom](https://github.com/Yonom))

## 0.1.3

### Patch Changes

- [#11418](https://github.com/assistant-ui/assistant-ui/pull/11418) [`525c0b8`](https://github.com/assistant-ui/assistant-ui/commit/525c0b8eff1734c1751379dd5c0efd34022b64af) - The `cmdfold` CLI prints control characters and bidirectional controls as `\uXXXX` escapes when its output goes to a terminal. A command could hide itself from the person reviewing it, for example with an erase-line sequence or a carriage return inside a comment, so that the screen showed a different command from the one that runs. Piped output is unchanged. ([@Yonom](https://github.com/Yonom))

## 0.1.2

### Patch Changes

- [#11401](https://github.com/assistant-ui/assistant-ui/pull/11401) [`3fb0ece`](https://github.com/assistant-ui/assistant-ui/commit/3fb0ecef5354c35078565a3f9ad82a42c8e02539) - feat: a command substitution that runs a chain (`k=$(a 2>&1 | grep x | head -1)`) now breaks inside, one command per line, like a `( )` group; one with a single command, or inside quotes, stays whole ([@Yonom](https://github.com/Yonom))

## 0.1.1

### Patch Changes

- [#11214](https://github.com/assistant-ui/assistant-ui/pull/11214) [`14eb075`](https://github.com/assistant-ui/assistant-ui/commit/14eb075555dfba9a566c0c3ff678eb4ee28aec58) - The package's homepage and repository links on npm point to its new folder, `packages/cmdfold`. ([@Yonom](https://github.com/Yonom))

## 0.1.0

### Minor Changes

- [#11167](https://github.com/assistant-ui/assistant-ui/pull/11167) - First release: `fold(command)` lays out a long shell one-liner one command per line for review, without changing what it runs, and the `cmdfold` CLI does the same from stdin or its arguments.

- [#11168](https://github.com/assistant-ui/assistant-ui/pull/11168) - Blanks are scanned without regular expressions, so folding stays linear in the length of the command however many spaces and tabs it holds.
