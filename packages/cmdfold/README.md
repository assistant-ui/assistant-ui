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

fold("make && make test | tail");
// "make &&\n  make test |\n  tail"
```

`fold(command: string): string` takes a command and returns it laid out. It has no options and no dependencies.

### What a command does

```ts
import { fold, roleOf, rolesIn } from "cmdfold";

roleOf("git status | head"); // "read"
roleOf("rm -f notes.md"); // "edit"
roleOf("pnpm build"); // "neutral"
```

`roleOf(command: string): Role` says whether a command only reads (`"read"`: `ls`, `grep`, `git status`, a stream filter like `base64 -d` or `jq`), writes files (`"edit"`: an output redirection, `rm`, `sed -i`, `git commit`), or does something else (`"neutral"`). A line of several commands reads only when each of them does, and edits when any does.

`rolesIn(lines, commands)` reads the commands of a folded command in context. `lines` is `fold`'s output split at newlines, and each command gives the lines it spans, its text, and optionally a role you know better (say, from a record of what it wrote). It returns:

- `roles`: each command's role. A `cd`, `pushd` or `popd` reads only when every command after it in its group reads too; when a write or a build follows, it is `"neutral"`, because that command depends on it.
- `quiet`: the structure lines (`done`, `fi`, `else`, a group's `)`) of each loop, `if` or group whose commands all read, each with the index of the command on its opening line, so a viewer can quiet the whole compound together.

## CLI

```sh
npx cmdfold 'make && make test | tail'
pbpaste | npx cmdfold
```

The command comes from the arguments, or from stdin when there are none.

When the output goes to a terminal, control characters and bidirectional controls in the command are shown as `\uXXXX` escapes, so an escape sequence in it cannot erase or rewrite the text you are reviewing. Piped output is the command unchanged.
