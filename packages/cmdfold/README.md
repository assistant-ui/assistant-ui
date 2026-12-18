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

These helpers serve one rule for showing a command to a person: only the command part that actually does something is highlighted. Full colour goes only to the parts that act (commands that write, and redirects to real files); everything else (read-only commands, plumbing, a `cd` whose effect is only reads, a loop or group that only reads) can be dimmed.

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

### Plumbing and inline code

```ts
import { partsOf, stdinLanguageOf } from "cmdfold";

partsOf(`gh api x | python3 -c "print(1)" 2>/dev/null`);
// [{ kind: "plumbing", start: 9, end: 10 },
//  { kind: "code", start: 23, end: 31, language: "python" },
//  { kind: "plumbing", start: 33, end: 44 }]
stdinLanguageOf("python3 - <<'EOF'"); // "python"
```

`partsOf(command)` gives the offsets of a command's plumbing (`|`, `;`, `&&`, `||`, `2>&1`, `>&2`, `2>/dev/null`) and of the inline code its programs take, inside its quotes, with its language: `python3 -c`, `node -e`, `sh -c` (whose code is read again for its own parts), `psql -c`, `awk '…'` and the others in `INLINE_CODE`. `stdinLanguageOf(command)` names the language a program reads its stdin as, for a heredoc such as `python3 - <<'EOF'` or `node <<EOF`.

`INLINE_CODE` is the table behind both, one row a program:

```ts
{ commands: ["python", "python3"], code: ["-c"], language: "python", stdin: "empty" }
```

`code` lists the options followed by code, or `"@1"` for its first plain word (`awk '{print $1}'`); `stdin` says the program reads code from stdin when it has none otherwise (`"empty"`) or always (`"always"`). Languages are Shiki's ids. `roleOf` reads inline code too: code that only computes and prints (parsing JSON in a pipeline) reads.

## CLI

```sh
npx cmdfold 'make && make test | tail'
pbpaste | npx cmdfold
```

The command comes from the arguments, or from stdin when there are none.

When the output goes to a terminal, control characters and bidirectional controls in the command are shown as `\uXXXX` escapes, so an escape sequence in it cannot erase or rewrite the text you are reviewing. Piped output is the command unchanged.
