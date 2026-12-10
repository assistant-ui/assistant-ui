"use client";

import { useState } from "react";
import {
  SpeakerIdentity,
  type SpeakerTurn,
} from "@/components/assistant-ui/elements/speaker-identity";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const TURN_TENTHS = 10;

/** A task the lead agent splits up, and the turns its workers and tools take. */
type Task = { prompt: string; turns: readonly SpeakerTurn[] };

const TASKS: readonly Task[] = [
  {
    prompt: "Find out why the converter drops turns",
    turns: [
      {
        id: "1",
        kind: "agent",
        name: "Maintainer",
        detail: "opus",
        text: "Splitting this: one worker reads the converter, one reads the tests.",
      },
      {
        id: "2",
        kind: "tool",
        name: "read_file",
        detail: "42ms",
        text: "packages/core/src/convertMessages.ts",
      },
      {
        id: "3",
        kind: "subagent",
        name: "reader",
        detail: "haiku",
        text: "convertMessages returns early when parts is empty.",
      },
      {
        id: "4",
        kind: "agent",
        name: "Maintainer",
        detail: "opus",
        text: "That early return drops tool-only turns. A guard on parts.length fixes it.",
      },
    ],
  },
  {
    prompt: "Check the pricing page against the plans",
    turns: [
      {
        id: "1",
        kind: "agent",
        name: "Maintainer",
        detail: "opus",
        text: "One worker compares prices, one reads the copy for tone.",
      },
      {
        id: "2",
        kind: "tool",
        name: "read_file",
        detail: "18ms",
        text: "apps/web/content/plans.json",
      },
      {
        id: "3",
        kind: "subagent",
        name: "checker",
        detail: "haiku",
        text: "Pro is $20 on the page and $25 in plans.json.",
      },
      {
        id: "4",
        kind: "agent",
        name: "Maintainer",
        detail: "opus",
        text: "One mismatch: the Pro price. plans.json is newer, so the page is wrong.",
      },
    ],
  },
];

const taskFor = (prompt: string): Task =>
  TASKS.find((task) => task.prompt === prompt) ?? {
    prompt,
    turns: [
      {
        id: "1",
        kind: "agent",
        name: "Maintainer",
        detail: "opus",
        text: "Handing this to one worker.",
      },
      {
        id: "2",
        kind: "subagent",
        name: "worker",
        detail: "haiku",
        text: `Looked into "${prompt}". Nothing needs changing.`,
      },
    ],
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  working: [
    "Working",
    "Each turn is marked with who took it: agent, worker or tool.",
  ],
  done: ["Done", "The lead agent has the last word, with what it found."],
  stopped: ["Stopped", "The run was stopped before every worker reported."],
} as const;

/** Hand a task to a lead agent and see each worker and tool speak under its own name. */
export function WiredSpeakerIdentity() {
  const [run, setRun] = useState<{
    id: number;
    task: Task;
    /** How many turns had landed when it was stopped. */
    stoppedAt: number | null;
  } | null>(null);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    100,
    run?.id,
    (run?.task.turns.length ?? 0) * TURN_TENTHS,
  );
  const total = run?.task.turns.length ?? 0;
  const landed = Math.min(Math.floor(ticks / TURN_TENTHS) + 1, total);
  const shown = run?.stoppedAt ?? landed;
  const running =
    run !== null && run.stoppedAt === null && ticks < total * TURN_TENTHS;
  const phase = !run
    ? "idle"
    : run.stoppedAt !== null
      ? "stopped"
      : running
        ? "working"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={TASKS.map((task) => task.prompt)}
      placeholder="Or hand it another task"
      hint="Give the lead agent a task and see who does which part."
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
        setRun((current) => current && { ...current, stoppedAt: landed })
      }
    >
      {run && (
        <>
          <SpeakerIdentity turns={run.task.turns.slice(0, shown)} />
          {run.stoppedAt !== null && (
            <p className="text-muted-foreground text-sm">
              Stopped before every worker reported.
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
