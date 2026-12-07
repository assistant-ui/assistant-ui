"use client";

import { useState } from "react";
import {
  ReasoningEffort,
  type EffortLevel,
} from "@/components/assistant-ui/elements/reasoning-effort";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const THINK_TENTHS = 40;

const LEVELS: readonly EffortLevel[] = [
  { key: "low", label: "Low", budget: 2_000 },
  { key: "medium", label: "Medium", budget: 8_000 },
  { key: "high", label: "High", budget: 24_000 },
  { key: "max", label: "Max", budget: 64_000 },
];

type Problem = {
  prompt: string;
  /** Thinking tokens the problem takes to solve properly. */
  need: number;
  reply: string;
  /** What comes back when the budget runs out first. */
  partial: string;
};

const PROBLEMS: readonly Problem[] = [
  {
    prompt: "Fix the off-by-one in paginate()",
    need: 1_400,
    reply:
      "The last page was skipped because the loop used < instead of <=. One character fixes it.",
    partial: "The bug is in the loop bound, but I ran out of budget to check.",
  },
  {
    prompt: "Plan the Postgres migration",
    need: 14_200,
    reply:
      "Three steps: add the new column nullable, backfill in batches of 5,000, then add the constraint. No downtime.",
    partial:
      "Add the column first and backfill it. I ran out of budget before working out the locking.",
  },
  {
    prompt: "Prove the cache can't go stale",
    need: 38_000,
    reply:
      "Every write bumps the version before it returns, and every read checks it, so a stale entry is never served.",
    partial:
      "Writes bump the version, but I ran out of budget before checking the read path. Try Max.",
  },
];

const problemFor = (prompt: string): Problem =>
  PROBLEMS.find((problem) => problem.prompt === prompt) ?? {
    prompt,
    need: 3_000,
    reply: "Here is a worked answer to that.",
    partial: "This is as far as the budget went.",
  };

const budgetOf = (key: string) =>
  LEVELS.find((level) => level.key === key)?.budget ?? 0;

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  thinking: ["Thinking", "The bar fills as the model spends its budget."],
  done: ["Solved", "The model finished inside its budget."],
  capped: [
    "Out of budget",
    "The budget ran out first. Pick a higher level to run it again.",
  ],
  stopped: ["Stopped", "The run was stopped while the model was thinking."],
} as const;

/** Ask a hard question, watch the thinking budget fill, and raise it when it runs out. */
export function WiredReasoningEffort() {
  const [levelKey, setLevelKey] = useState("high");
  const [run, setRun] = useState<{
    id: number;
    problem: Problem;
    stopped: boolean;
  } | null>(null);
  const tick = useTicks(
    run !== null && !run.stopped,
    100,
    run?.id,
    THINK_TENTHS,
  );
  const budget = budgetOf(levelKey);
  const need = run?.problem.need ?? 0;
  const spent = Math.min(
    Math.round((tick * need) / THINK_TENTHS),
    need,
    budget,
  );
  const running =
    run !== null && !run.stopped && spent < Math.min(need, budget);
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : running
        ? "thinking"
        : need > budget
          ? "capped"
          : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  const start = (problem: Problem) =>
    setRun({ id: (run?.id ?? 0) + 1, problem, stopped: false });

  return (
    <WiredThread
      starters={PROBLEMS.map((problem) => problem.prompt)}
      placeholder="Or ask something else"
      hint="Harder problems need more thinking. Pick one and watch the budget."
      prompt={run?.problem.prompt ?? null}
      running={running}
      onSend={(prompt) => start(problemFor(prompt))}
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run && (
        <>
          <ReasoningEffort
            levels={LEVELS}
            selectedKey={levelKey}
            spent={spent}
            onSelect={(key) => {
              setLevelKey(key);
              if (!running) start(run.problem);
            }}
          />
          {phase === "stopped" ? (
            <p className="text-muted-foreground text-sm">
              Stopped while thinking.
            </p>
          ) : phase === "done" || phase === "capped" ? (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {phase === "done" ? run.problem.reply : run.problem.partial}
            </p>
          ) : null}
        </>
      )}
    </WiredThread>
  );
}
