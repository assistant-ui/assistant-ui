"use client";

import { useState } from "react";
import {
  CodeRunner,
  type RunState,
} from "@/components/assistant-ui/elements/code-runner";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const RUN_TENTHS = 14;

type Snippet = {
  prompt: string;
  language: string;
  code: string;
  output: readonly string[];
  failed?: boolean;
  durationMs: number;
  reply: string;
};

const SNIPPETS: readonly Snippet[] = [
  {
    prompt: "What does 0.1 + 0.2 give?",
    language: "javascript",
    code: "console.log(0.1 + 0.2);\nconsole.log((0.1 + 0.2).toFixed(2));",
    output: ["0.30000000000000004", "0.30"],
    durationMs: 12,
    reply:
      "Floating point gives 0.30000000000000004. Round it with toFixed for display.",
  },
  {
    prompt: "Count the words in this README",
    language: "python",
    code: 'text = open("README.md").read()\nprint(len(text.split()))',
    output: ["1284"],
    durationMs: 41,
    reply: "The README has 1,284 words.",
  },
  {
    prompt: "Parse this date string",
    language: "typescript",
    code: 'const date = new Date("12/31/2026 25:00");\nconsole.log(date.toISOString());',
    output: [
      "RangeError: Invalid time value",
      "    at Date.toISOString (<anonymous>)",
    ],
    failed: true,
    durationMs: 9,
    reply: "It throws: 25:00 is not a valid hour, so the date is invalid.",
  },
];

const snippetFor = (prompt: string): Snippet =>
  SNIPPETS.find((snippet) => snippet.prompt === prompt) ?? {
    prompt,
    language: "javascript",
    code: `console.log(${JSON.stringify(prompt)}.length);`,
    output: [String(prompt.length)],
    durationMs: 8,
    reply: `Your message is ${prompt.length} characters long.`,
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been run yet."],
  running: [
    "Running",
    "The snippet is running. Its output appears below the code.",
  ],
  ok: ["Done", "The snippet ran and the block shows its output and time."],
  error: ["Error", "The snippet threw, so the output is the error in red."],
  stopped: ["Stopped", "The run was stopped before it printed anything."],
} as const;

/** Ask a question the agent answers by running code, and run it again from the block. */
export function WiredCodeRunner() {
  const [run, setRun] = useState<{
    id: number;
    snippet: Snippet;
    /** Bumped by the block's run button. */
    reruns: number;
    stopped: boolean;
  } | null>(null);
  const tick = useTicks(
    run !== null && !run.stopped,
    100,
    `${run?.id}:${run?.reruns}`,
    RUN_TENTHS,
  );
  const running = run !== null && !run.stopped && tick < RUN_TENTHS;
  const state: RunState =
    !run || run.stopped
      ? "idle"
      : running
        ? "running"
        : run.snippet.failed
          ? "error"
          : "ok";
  const phase = !run ? "idle" : run.stopped ? "stopped" : state;
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={SNIPPETS.map((snippet) => snippet.prompt)}
      placeholder="Or type something to measure"
      hint="Ask a question the agent answers by running code."
      prompt={run?.snippet.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          snippet: snippetFor(prompt),
          reruns: 0,
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run && (
        <>
          <CodeRunner
            language={run.snippet.language}
            code={run.snippet.code}
            state={state}
            output={running ? [] : run.snippet.output}
            {...(running || run.stopped
              ? {}
              : {
                  durationMs: run.snippet.durationMs,
                  onRun: () =>
                    setRun(
                      (current) =>
                        current && { ...current, reruns: current.reruns + 1 },
                    ),
                })}
            className="w-full"
          />
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {run.stopped
                ? "Stopped before the snippet finished."
                : run.snippet.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
