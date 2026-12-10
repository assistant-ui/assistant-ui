"use client";

import type { ComponentProps } from "react";
import { TerminalBlock } from "@/components/assistant-ui/elements/terminal-block";
import type { LibraryStates } from "../states";
import { DEFAULT_STATE } from "./pick";

const TEST_LINES = [
  "RUN v4.0.5 /apps/docs",
  "✓ composer restores draft on switch (12ms)",
  "✓ composer clears draft after send (9ms)",
  "✓ composer keeps attachments per thread (11ms)",
  "Tests 3 passed (3)",
];

const BUILD_LINES = [
  "\u001b[1m> @assistant-ui/react@0.11.4 build\u001b[0m",
  "\u001b[2m> tsup src/index.ts --format esm,cjs --dts\u001b[0m",
  "\u001b[34mCLI\u001b[0m Building entry: src/index.ts",
  "\u001b[34mCLI\u001b[0m Using tsconfig: tsconfig.json",
  "\u001b[34mESM\u001b[0m Build start",
  "\u001b[34mCJS\u001b[0m Build start",
  "\u001b[32mESM\u001b[0m dist/index.mjs 412.08 KB",
  "\u001b[32mCJS\u001b[0m dist/index.js 431.77 KB",
  "\u001b[34mDTS\u001b[0m Build start",
  "\u001b[32mDTS\u001b[0m dist/index.d.ts 98.40 KB",
];

function Terminal({
  variant,
  ...props
}: Omit<ComponentProps<typeof TerminalBlock>, "variant"> & {
  variant: string | undefined;
}) {
  return (
    <TerminalBlock variant={variant === "ink" ? "ink" : "paper"} {...props} />
  );
}

export const states: LibraryStates = [
  DEFAULT_STATE,
  {
    key: "running",
    label: "Running",
    note: "The command is still streaming and has printed two lines so far.",
    Component: ({ variant }) => (
      <Terminal
        variant={variant}
        command="pnpm vitest run composer"
        lines={TEST_LINES}
        visibleCount={2}
        done={false}
      />
    ),
  },
  {
    key: "failed",
    label: "Failed",
    note: "The command exited non-zero, with its stderr in red under the output.",
    Component: ({ variant }) => (
      <Terminal
        variant={variant}
        cwd="~/assistant-ui"
        command="pnpm vitest run composer"
        lines={[
          "RUN v4.0.5 /apps/docs",
          "✓ composer restores draft on switch (12ms)",
          "× composer clears draft after send (14ms)",
          "Tests 1 failed | 1 passed (2)",
        ]}
        stderr={[
          "AssertionError: expected 'hello' to be ''",
          "  at composer.test.tsx:48:31",
        ]}
        visibleCount={6}
        done
        exitCode={1}
        durationMs={2140}
      />
    ),
  },
  {
    key: "empty",
    label: "No output",
    note: "The command exited cleanly without printing anything.",
    Component: ({ variant }) => (
      <Terminal
        variant={variant}
        cwd="~/assistant-ui"
        command="git stash"
        lines={[]}
        visibleCount={0}
        done
        exitCode={0}
        durationMs={84}
      />
    ),
  },
  {
    key: "collapsed",
    label: "Collapsed",
    note: "Long output is folded to its first lines, with a button to show the rest.",
    Component: ({ variant }) => (
      <Terminal
        variant={variant}
        cwd="~/assistant-ui/packages/react"
        command="pnpm build"
        lines={BUILD_LINES}
        visibleCount={BUILD_LINES.length}
        done
        exitCode={0}
        durationMs={9480}
        maxCollapsedLines={5}
      />
    ),
  },
  {
    key: "truncated",
    label: "Truncated",
    note: "The tool cut the output short, so the block says so at the end.",
    Component: ({ variant }) => (
      <Terminal
        variant={variant}
        cwd="~/assistant-ui"
        command="git log --oneline"
        lines={[
          "a41c9e2 fix(react): keep composer draft per thread",
          "7d02b1f feat(ui): add terminal block element",
          "c93e4aa chore: bump vitest to 4.0.5",
        ]}
        visibleCount={3}
        done
        exitCode={0}
        durationMs={120}
        truncated
      />
    ),
  },
];
