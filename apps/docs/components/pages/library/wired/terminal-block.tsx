"use client";

import { useState } from "react";
import { TerminalBlock } from "@/components/assistant-ui/elements/terminal-block";
import {
  WiredThread,
  useTicks,
  useWiredLook,
  useWiredStatus,
} from "./wired-thread";

type Command = {
  prompt: string;
  command: string;
  lines: readonly string[];
  stderr?: readonly string[];
  exitCode: number;
  durationMs: number;
  reply: string;
};

const COMMANDS: readonly Command[] = [
  {
    prompt: "Run the tests",
    command: "pnpm vitest run composer",
    lines: [
      "RUN v4.0.5 /apps/docs",
      "✓ composer restores draft on switch (12ms)",
      "✓ composer clears draft after send (9ms)",
      "✓ composer keeps attachments per thread (11ms)",
      "Tests 3 passed (3)",
    ],
    exitCode: 0,
    durationMs: 2140,
    reply: "All three composer tests pass.",
  },
  {
    prompt: "Run a build that fails",
    command: "pnpm build",
    lines: ["Building package", "Checking entrypoints"],
    stderr: ["Error: missing export from ./runtime"],
    exitCode: 1,
    durationMs: 1200,
    reply: "The build failed: ./runtime is missing an export.",
  },
  {
    prompt: "Stash my changes",
    command: "git stash",
    lines: [],
    exitCode: 0,
    durationMs: 84,
    reply: "Stashed. The command printed nothing.",
  },
];

const commandFor = (prompt: string): Command =>
  COMMANDS.find((entry) => entry.prompt === prompt) ?? {
    prompt,
    command: `echo "${prompt.replaceAll('"', "'")}"`,
    lines: [prompt],
    exitCode: 0,
    durationMs: 12,
    reply: "Ran it. One line came back.",
  };

const STATUS = {
  idle: ["Waiting", "No command has been run yet."],
  running: ["Running", "The command is still printing, one line at a time."],
  passed: [
    "Passed",
    "The command exited 0 and the block shows how long it took.",
  ],
  failed: [
    "Failed",
    "The command exited non-zero, with its stderr in red under the output.",
  ],
  empty: ["No output", "The command exited cleanly without printing anything."],
  stopped: [
    "Stopped",
    "The command was interrupted partway through its output.",
  ],
} as const;

/** Ask for a command, watch its output stream into the block, and see how it ended. */
export function WiredTerminalBlock() {
  const look = useWiredLook();
  const [run, setRun] = useState<{
    id: number;
    command: Command;
    /** How many lines had printed when it was stopped. */
    stoppedAt: number | null;
  } | null>(null);
  const total = run
    ? run.command.lines.length + (run.command.stderr?.length ?? 0)
    : 0;
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    550,
    run?.id,
    total + 1,
  );
  const stopped = run !== null && run.stoppedAt !== null;
  const running = run !== null && !stopped && ticks <= total;
  const phase = !run
    ? "idle"
    : stopped
      ? "stopped"
      : running
        ? "running"
        : run.command.exitCode !== 0
          ? "failed"
          : total === 0
            ? "empty"
            : "passed";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={COMMANDS.map((entry) => entry.prompt)}
      placeholder="Or type something to echo"
      hint="Ask for a command and its output streams into the block."
      prompt={run?.command.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          command: commandFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <TerminalBlock
            variant={look === "ink" ? "ink" : "paper"}
            cwd="~/assistant-ui"
            command={run.command.command}
            lines={run.command.lines}
            {...(run.command.stderr ? { stderr: run.command.stderr } : {})}
            visibleCount={Math.min(run.stoppedAt ?? ticks, total)}
            done={!running}
            {...(running
              ? {}
              : {
                  exitCode: stopped ? 130 : run.command.exitCode,
                  durationMs: run.command.durationMs,
                })}
            className="w-full"
          />
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {stopped ? "Stopped before it finished." : run.command.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
