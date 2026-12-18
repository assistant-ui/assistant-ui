# cmdfold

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
