"use client";

import { useLayoutEffect, useState } from "react";
import {
  ActivityRunExample,
  type ActivityRun,
} from "@/components/demo/elements/run-activity";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

const noop = () => {};

const CREATED_AT = new Date("2026-01-01T00:00:00.000Z");
const STARTED_AT = Date.parse("2026-01-01T00:00:00.000Z");

type Part = ActivityRun["parts"][number];

const INSPECT: Part = {
  id: "commentary-1",
  kind: "commentary",
  label: "Inspecting the files",
  part: { type: "text", text: "I’ll inspect the files." },
};

const READ: Part = {
  id: "read-1",
  kind: "tool",
  label: "Reading thread.tsx",
  part: {
    type: "tool-call",
    toolCallId: "read-1",
    toolName: "read_file",
    args: { path: "thread.tsx" },
    argsText: '{"path":"thread.tsx"}',
    result: "Read thread.tsx",
  },
};

const CHECK: Part = {
  id: "commentary-2",
  kind: "commentary",
  label: "Checking the fix",
  part: { type: "text", text: "I found the issue; checking the fix." },
};

const TEST: Part = {
  id: "test-1",
  kind: "tool",
  label: "Running the tests",
  part: {
    type: "tool-call",
    toolCallId: "test-1",
    toolName: "run_command",
    args: { command: "pnpm test" },
    argsText: '{"command":"pnpm test"}',
    result: "All tests passed.",
  },
};

const ANSWER: Part = {
  id: "answer-1",
  kind: "answer",
  label: "",
  part: { type: "text", text: "The fix is ready. The tests pass." },
};

const PARTS = [INSPECT, READ, CHECK, TEST, ANSWER];

const PHASES = [1200, 1200, 1200, 1200, 0] as const;

export function RunActivityLive() {
  const { phase, running } = useStoryPhases(PHASES);
  const [timing, setTiming] = useState<ActivityRun["timing"]>();
  useLayoutEffect(() => {
    // The clock is read after mount because a prerender may not read it.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTiming((current) => {
      if (running) return current ?? { startedAt: Date.now() };
      if (current === undefined || current.completedAt !== undefined) {
        return current;
      }
      return { ...current, completedAt: Date.now() };
    });
  }, [running]);
  const complete = phase === PHASES.length - 1;
  const run: ActivityRun = {
    id: "demo-run",
    createdAt: CREATED_AT,
    status: complete
      ? { type: "complete", reason: "stop" }
      : running
        ? { type: "running" }
        : { type: "incomplete", reason: "cancelled" },
    timing,
    parts: PARTS.slice(0, phase + 1),
  };

  return <ActivityRunExample run={run} />;
}

const run = (overrides: Partial<ActivityRun>): ActivityRun => ({
  id: "state-run",
  createdAt: CREATED_AT,
  status: { type: "complete", reason: "stop" },
  timing: { startedAt: STARTED_AT, completedAt: STARTED_AT + 42_000 },
  parts: PARTS,
  ...overrides,
});

export function RunActivityRunning() {
  return (
    <ActivityRunExample
      run={run({
        status: { type: "running" },
        timing: undefined,
        parts: [INSPECT, READ, CHECK],
      })}
    />
  );
}

export function RunActivityNeedsInput() {
  return (
    <ActivityRunExample
      run={run({
        status: { type: "requires-action", reason: "tool-calls" },
        timing: undefined,
        parts: [
          INSPECT,
          READ,
          CHECK,
          {
            ...TEST,
            part: {
              type: "tool-call",
              toolCallId: "test-1",
              toolName: "run_command",
              args: { command: "pnpm test" },
              argsText: '{"command":"pnpm test"}',
              approval: { id: "approval-1", prompt: "Run pnpm test?" },
            },
          },
        ],
      })}
      onRespondToToolApproval={noop}
    />
  );
}

export function RunActivityCompleted() {
  return <ActivityRunExample run={run({})} />;
}

export function RunActivityStopped() {
  return (
    <ActivityRunExample
      run={run({
        status: { type: "incomplete", reason: "cancelled" },
        timing: { startedAt: STARTED_AT, completedAt: STARTED_AT + 9_000 },
        parts: [INSPECT, READ, CHECK],
      })}
    />
  );
}

export function RunActivityFailed() {
  return (
    <ActivityRunExample
      run={run({
        status: {
          type: "incomplete",
          reason: "error",
          error: "run_command exited with code 1",
        },
        timing: { startedAt: STARTED_AT, completedAt: STARTED_AT + 18_000 },
        parts: [
          INSPECT,
          READ,
          CHECK,
          {
            ...TEST,
            part: {
              type: "tool-call",
              toolCallId: "test-1",
              toolName: "run_command",
              args: { command: "pnpm test" },
              argsText: '{"command":"pnpm test"}',
              result: "1 test failed: composer clears draft after send",
              isError: true,
            },
          },
        ],
      })}
    />
  );
}

export function RunActivityAnswerOnly() {
  return <ActivityRunExample run={run({ parts: [ANSWER] })} />;
}
