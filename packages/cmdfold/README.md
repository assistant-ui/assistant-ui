# cmdfold

cmdfold lays out a long shell one-liner so a person can review it. It puts one command per line and indents what is inside loops, `if`s, `{ }` and `( )`.

The result is still the same command. cmdfold only breaks lines where the shell already allows a newline, so the folded command runs exactly like the original. Its tests check this with bash's own parser.

## Before and after

```sh
cd apps/web && pnpm install --frozen-lockfile && pnpm test -- --run 2>&1 | tail -20; for f in dist/*.js; do wc -c "$f"; done; git status --short
```

```sh
cd apps/web &&
  pnpm install --frozen-lockfile &&
  pnpm test -- --run 2>&1 |
  tail -20;
for f in dist/*.js; do
  wc -c "$f";
done;
git status --short
```

Lines break after `&&`, `||`, `|`, `;` and `&`. A `$( )` that runs a chain (`k=$(a | b)`) breaks inside like a `( )` group; nothing inside quotes, a `$( )` with one command, backticks, `[[ ]]` or heredoc bodies is split. Comments stay where they are. Backslash line breaks that are already there are kept, so a long flag list written one flag per line stays that way.

## API

```ts
import { fold } from "cmdfold";

const folded = fold("cd app && rm -f out; for f in *.md; do wc -l $f; done");
folded.text;
// "cd app &&\n  rm -f out;\nfor f in *.md; do\n  wc -l $f;\ndone"
```

`fold(command: string): Folded` takes a command and returns it laid out, with what each part of it does. It has no options and no dependencies.

```ts
interface Folded {
  text: string; // the command laid out; lines and offsets below point into it
  role: Role; // the whole command's: "edit" when any command edits, "read" when every one reads
  commands: Command[];
  parts: Part[];
}

interface Command {
  line: number; // its first line in text
  endLine: number; // its last, past heredoc bodies and multi-line quotes
  role: Role;
  structure: number[]; // the lines of the block it opens with no command (done, fi, esac), sharing its role
  quiet: number[]; // its structure lines when it reads
}

type Role = "read" | "edit" | "neutral";

type Part =
  | { kind: "plumbing"; start: number; end: number }
  | { kind: "code"; start: number; end: number; language: string };
```

It serves one rule for showing a command to a person: full colour goes only to the parts that act. Everything else can be dimmed.

- **Roles.** A command reads (`"read"`: `ls`, `grep`, `git status`, git's looking subcommands judged past its own options (`git -C ~/x grep`, `git -c core.pager=cat log`, `git stash list`, `git tag -l`, `git config --get`, but not `git config k v` or `git diff --output=f`), `jj log`, `gh api` GETs and GraphQL queries, a stream filter like `jq`, inline code that only computes and prints, a CLI subcommand that by convention only looks: `status`, `whoami`, `list`/`ls`, `show`, `view`, `info`, `describe`, a lone `-v`, `--version` or `--help`, known reads of `kubectl`, `aws`, `gcloud`, `vercel`, `wrangler`, `ant`, `docker`, `tailscale`, `brew` and `npm config get`, as in `ant auth status` or `kubectl get pods`, and system tools that only look, judged by their words and flags: `ipconfig getifaddr`, `ifconfig en0` but not `ifconfig en0 down`, `hostname` but not `hostname mini`, `sysctl -n` but not `sysctl -w`, `scutil --get`, `networksetup -get…`, `launchctl print`, `defaults read`, `security find-…`, `pmset -g`, `codesign -dv`, `top -l`, `ping -c`, `arp -a`, `route get`, `dig`, `netstat`), writes files (`"edit"`: an output redirection, `rm`, `sed -i`, `perl -pi`, `git commit`, inline code that writes, moves or deletes files), or does something else (`"neutral"`: a build, a script, inline code that runs other programs, loads code of its own or reaches out). Roles are read in context: a `cd` that a write or a build after it depends on is `"neutral"`, not a read. A variable assignment changes no file: it takes the role of what its substitutions run (`x=1` and `f=$(ls | head -1)` read, `f=$(pnpm build)` is `"neutral"`), as do `export`, `local`, `readonly` and `declare`, and a substitution laid over several lines gives its `f=$(` line that role too.
- **Blocks.** A command that opens a loop, `if`, `case` or group laid over several lines takes the role of all it runs (an edit when any edits, a read when every one reads, else neutral), and lists that compound's lines with no command of their own (`do`, `else`, `done`, `fi`, `esac`, a group's `)`) in `structure`, which share its role, so a construct never shows split colours; `quiet` lists them when it reads, as it does a multi-line `$( )`'s whose commands all read. A `case` reads by its arms: the `case WORD in` and each arm's pattern run nothing, so a case whose arms only read, `break` or `echo` reads.
- **Package runners.** `npx`, `pnpx`, `bunx`, `uvx`, `pnpm exec`/`dlx`, `yarn exec`/`dlx`, `npm exec` and `bun x` are looked through, their options and a package's version (`wrangler@4`) too, and the program they run is judged (`npx --yes wrangler@4 deployments list` reads).
- **Parts.** `parts` are offsets into `text`: the plumbing that only connects the commands that act (`|`, `;`, `&&`, `||`, `2>&1`, `>&2`, `2>/dev/null`), and code in another language with its Shiki language id: inline code inside its quotes (`python3 -c`, `node -e`/`-p`, `sh -c`, `ruby -e`, `perl -lne`, `deno eval`, `bun -e`, `tsx -e`, `psql -c`, `awk '…'`), and a heredoc body a program reads as code (`python3 - <<'EOF'`, `node <<EOF`).

### From 0.1

`fold` returned the folded text before 0.2. It now returns a `Folded`, whose `text` is that same string: replace `fold(command)` with `fold(command).text`.

## CLI

```sh
npx cmdfold 'make && make test | tail'
pbpaste | npx cmdfold
```

The command comes from the arguments, or from stdin when there are none.

When the output goes to a terminal, control characters and bidirectional controls in the command are shown as `\uXXXX` escapes, so an escape sequence in it cannot erase or rewrite the text you are reviewing. Piped output is the command unchanged.
