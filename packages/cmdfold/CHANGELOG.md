# cmdfold

## 0.1.0

### Minor Changes

- [#11167](https://github.com/assistant-ui/assistant-ui/pull/11167) - First release: `fold(command)` lays out a long shell one-liner one command per line for review, without changing what it runs, and the `cmdfold` CLI does the same from stdin or its arguments.

- [#11168](https://github.com/assistant-ui/assistant-ui/pull/11168) - Blanks are scanned without regular expressions, so folding stays linear in the length of the command however many spaces and tabs it holds.
