"use client";

import { useState } from "react";
import {
  SpecSheet,
  type SpecRow,
} from "@/components/assistant-ui/elements/spec-sheet";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const ROW_MS = 260;

/** A thing whose answer is its specs, one row at a time. */
type Spec = {
  prompt: string;
  title: string;
  subtitle: string;
  rows: readonly SpecRow[];
  reply: string;
};

const SPECS: readonly Spec[] = [
  {
    prompt: "Specs for Opus 5.5",
    title: "Opus 5.5",
    subtitle: "claude-opus-5-5",
    rows: [
      { label: "context", value: "1,000,000 tokens" },
      { label: "input", value: "$4.00 / M" },
      { label: "output", value: "$20.00 / M" },
      { label: "vision", value: "yes" },
      { label: "best for", value: "Long agentic runs", emphasis: true },
    ],
    reply: "Pick it for long runs; a smaller model is cheaper for short chats.",
  },
  {
    prompt: "What does the Pro plan include?",
    title: "Pro plan",
    subtitle: "billed monthly",
    rows: [
      { label: "price", value: "$20 / seat", emphasis: true },
      { label: "threads", value: "Unlimited" },
      { label: "storage", value: "50 GB" },
      { label: "support", value: "Email, 1 business day" },
    ],
    reply: "Pro covers most teams. SSO needs the Business plan.",
  },
  {
    prompt: "Specs of the db-large instance",
    title: "db-large",
    subtitle: "Postgres 17 · eu-west-1",
    rows: [
      { label: "vCPU", value: "8" },
      { label: "memory", value: "32 GB" },
      { label: "storage", value: "500 GB gp3" },
      { label: "IOPS", value: "12,000" },
      { label: "cost", value: "$412 / month", emphasis: true },
    ],
    reply: "That is the instance behind production. It runs at 40% CPU.",
  },
];

const specFor = (prompt: string): Spec =>
  SPECS.find((spec) => spec.prompt === prompt) ?? {
    prompt,
    title: prompt,
    subtitle: "summary",
    rows: [
      { label: "status", value: "Looked up" },
      { label: "source", value: "Your workspace" },
      { label: "updated", value: "Today", emphasis: true },
    ],
    reply: "That is everything on file for it.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been looked up yet."],
  filling: ["Filling", "Rows arrive one at a time as the specs stream in."],
  done: ["Done", "Every row is in; the one that matters most is bold."],
  stopped: ["Stopped", "The answer was stopped, so later rows never arrived."],
} as const;

/** Ask about a model, plan or machine and get its specs as a sheet. */
export function WiredSpecSheet() {
  const [run, setRun] = useState<{
    id: number;
    spec: Spec;
    stoppedAt: number | null;
  } | null>(null);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    ROW_MS,
    run?.id,
    run?.spec.rows.length ?? 0,
  );
  const total = run?.spec.rows.length ?? 0;
  const running = run !== null && run.stoppedAt === null && ticks < total;
  const phase = !run
    ? "idle"
    : run.stoppedAt !== null
      ? "stopped"
      : running
        ? "filling"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={SPECS.map((spec) => spec.prompt)}
      placeholder="Or ask about something else"
      hint="Ask about a model, a plan or a machine."
      prompt={run?.spec.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          spec: specFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <SpecSheet
            title={run.spec.title}
            subtitle={run.spec.subtitle}
            rows={run.spec.rows}
            visibleCount={Math.min((run.stoppedAt ?? ticks) + 1, total)}
          />
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {phase === "stopped"
                ? "Stopped before every row arrived."
                : run.spec.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
