"use client";

import { useState } from "react";
import {
  SubagentList,
  type SubagentItem,
} from "@/components/assistant-ui/elements/subagent-list";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const TICK_MS = 300;
const SUMMARY_TICKS = 8;

type Fanout = {
  prompt: string;
  agents: readonly SubagentItem[];
  /** Ticks each agent takes, shortest first, so they finish in order. */
  lengths: readonly number[];
  summary: SubagentItem;
  reply: string;
};

const FANOUTS: readonly Fanout[] = [
  {
    prompt: "Audit the dependencies",
    agents: [
      { name: "Check licenses", model: "haiku" },
      { name: "Find unused packages", model: "sonnet" },
      { name: "List outdated majors", model: "sonnet" },
    ],
    lengths: [7, 12, 17],
    summary: { name: "Write the audit", model: "haiku" },
    reply:
      "No license problems. 4 packages are unused and 2 are a major version behind.",
  },
  {
    prompt: "Review this pull request",
    agents: [
      { name: "Read the diff", model: "haiku" },
      { name: "Check the tests", model: "sonnet" },
      { name: "Look for security issues", model: "opus" },
    ],
    lengths: [5, 11, 18],
    summary: { name: "Write the review", model: "sonnet" },
    reply:
      "Looks good to merge. One test misses the empty case, and nothing risky turned up.",
  },
  {
    prompt: "Compare three vector databases",
    agents: [
      { name: "Read the pgvector docs", model: "haiku" },
      { name: "Read the Qdrant docs", model: "haiku" },
      { name: "Read the Weaviate docs", model: "haiku" },
    ],
    lengths: [8, 10, 14],
    summary: { name: "Compare the findings", model: "sonnet" },
    reply:
      "pgvector fits best: you already run Postgres, and your 2 million rows are well within its range.",
  },
];

const fanoutFor = (prompt: string): Fanout =>
  FANOUTS.find((fanout) => fanout.prompt === prompt) ?? {
    prompt,
    agents: [
      { name: "Look into it", model: "sonnet" },
      { name: "Check the details", model: "haiku" },
    ],
    lengths: [8, 12],
    summary: { name: "Sum it up", model: "haiku" },
    reply: "Both agents are back. Here is what they found.",
  };

const STATUS = {
  idle: ["Waiting", "No work has been split up yet."],
  running: ["Working", "Each subagent fills its bar and checks off when done."],
  summarizing: [
    "Summarizing",
    "Every subagent is done, and one more is writing up what they found.",
  ],
  done: ["Done", "The findings come back as one answer."],
  stopped: ["Stopped", "The subagents were stopped where they were."],
} as const;

/** Ask for a broad job, watch it split across subagents, and get one answer back. */
export function WiredSubagentList() {
  const [run, setRun] = useState<{
    id: number;
    fanout: Fanout;
    stoppedAt: number | null;
  } | null>(null);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    TICK_MS,
    run?.id,
    Math.max(0, ...(run?.fanout.lengths ?? [])) + SUMMARY_TICKS,
  );
  const lengths = run?.fanout.lengths ?? [];
  const last = Math.max(0, ...lengths);
  const at = run?.stoppedAt ?? ticks;
  const stopped = run !== null && run.stoppedAt !== null;
  const running = run !== null && !stopped && ticks < last + SUMMARY_TICKS;
  const phase = !run
    ? "idle"
    : stopped
      ? "stopped"
      : !running
        ? "done"
        : ticks >= last
          ? "summarizing"
          : "running";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={FANOUTS.map((fanout) => fanout.prompt)}
      placeholder="Or ask for something broad"
      hint="Ask for a job big enough to split, and subagents take a part each."
      prompt={run?.fanout.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          fanout: fanoutFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <SubagentList
            agents={run.fanout.agents}
            completedCount={lengths.filter((length) => at >= length).length}
            progress={lengths.map((length) =>
              Math.min(100, Math.round((at / length) * 100)),
            )}
            showSummary={phase === "summarizing"}
            summaryAgent={run.fanout.summary}
          />
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {stopped
                ? "Stopped before the subagents finished."
                : run.fanout.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
