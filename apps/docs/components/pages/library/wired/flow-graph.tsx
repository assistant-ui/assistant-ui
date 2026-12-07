"use client";

import { useState } from "react";
import {
  FlowGraph,
  type FlowEdge,
  type FlowNode,
} from "@/components/assistant-ui/elements/flow-graph";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const NODE_MS = 650;

type Step = Omit<FlowNode, "state">;

/** A task the agent runs as a graph of steps, listed in the order they run. */
type Task = {
  prompt: string;
  steps: readonly Step[];
  edges: readonly FlowEdge[];
  reply: string;
};

const TASKS: readonly Task[] = [
  {
    prompt: "Fix the failing draft test",
    steps: [
      { id: "intake", label: "intake", column: 0, row: 1 },
      { id: "plan", label: "plan", column: 1, row: 1 },
      { id: "search", label: "search", column: 2, row: 0 },
      { id: "patch", label: "patch", column: 2, row: 2 },
      { id: "verify", label: "verify", column: 3, row: 1 },
    ],
    edges: [
      { from: "intake", to: "plan" },
      { from: "plan", to: "search" },
      { from: "plan", to: "patch" },
      { from: "search", to: "verify" },
      { from: "patch", to: "verify" },
    ],
    reply: "Fixed and verified. The test passes on all three runs.",
  },
  {
    prompt: "Publish the weekly digest",
    steps: [
      { id: "collect", label: "collect", column: 0, row: 0 },
      { id: "summarize", label: "summarize", column: 1, row: 0 },
      { id: "draft", label: "draft", column: 2, row: 0 },
      { id: "send", label: "send", column: 3, row: 0 },
    ],
    edges: [
      { from: "collect", to: "summarize" },
      { from: "summarize", to: "draft" },
      { from: "draft", to: "send" },
    ],
    reply: "The digest went to 1,240 subscribers.",
  },
];

const taskFor = (prompt: string): Task =>
  TASKS.find((task) => task.prompt === prompt) ?? {
    prompt,
    steps: [
      { id: "read", label: "read", column: 0, row: 0 },
      { id: "plan", label: "plan", column: 1, row: 0 },
      { id: "do", label: "do", column: 2, row: 0 },
    ],
    edges: [
      { from: "read", to: "plan" },
      { from: "plan", to: "do" },
    ],
    reply: "Done in three steps.",
  };

const STATUS = {
  idle: ["Waiting", "No task has been given yet."],
  running: [
    "Running",
    "Steps join the graph as they start; the live one is blue.",
  ],
  done: ["Done", "Every step has run and the graph is complete."],
  stopped: [
    "Stopped",
    "The run was stopped; the step it was on never finished.",
  ],
} as const;

/** Give the agent a task and watch its steps run through the graph. */
export function WiredFlowGraph() {
  const [run, setRun] = useState<{
    id: number;
    task: Task;
    stoppedAt: number | null;
  } | null>(null);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    NODE_MS,
    run?.id,
    run?.task.steps.length ?? 0,
  );
  const total = run?.task.steps.length ?? 0;
  const at = run?.stoppedAt ?? ticks;
  const running = run !== null && run.stoppedAt === null && ticks < total;
  const phase = !run
    ? "idle"
    : run.stoppedAt !== null
      ? "stopped"
      : running
        ? "running"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  const nodes: FlowNode[] = (run?.task.steps ?? []).map((step, i) => ({
    ...step,
    state: i < at ? "done" : i === at && running ? "active" : "pending",
  }));

  return (
    <WiredThread
      starters={TASKS.map((task) => task.prompt)}
      placeholder="Or give it another task"
      hint="Give the agent a task with a few steps."
      prompt={run?.task.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          task: taskFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <FlowGraph
            nodes={nodes}
            edges={run.task.edges}
            visibleCount={Math.min(at + 1, total)}
          />
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {phase === "stopped"
                ? `Stopped at ${run.task.steps[at]?.label ?? "the last step"}.`
                : run.task.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
