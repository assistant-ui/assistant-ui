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

## CLI

```sh
npx cmdfold 'make && make test | tail'
pbpaste | npx cmdfold
```

The command comes from the arguments, or from stdin when there are none.

When the output goes to a terminal, control characters and bidirectional controls in the command are shown as `\uXXXX` escapes, so an escape sequence in it cannot erase or rewrite the text you are reviewing. Piped output is the command unchanged.
