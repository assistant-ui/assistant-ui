"use client";

import { useState, type ReactNode } from "react";
import {
  atifTime,
  parseAtif,
  type AtifTrajectoriesDocument,
  type Step,
} from "@/components/assistant-ui/atif-ui/atif";
import { ATIF_FAILED, ATIF_SAMPLE } from "@/components/ui-libs/atif-ui/sample";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const TICK_MS = 100;
const RUN_TICKS = 50;

type Run = {
  prompt: string;
  document: AtifTrajectoriesDocument;
  reply: string;
};

const RUNS: readonly Run[] = [
  {
    prompt: "Why did the login test fail?",
    document: parseAtif(ATIF_SAMPLE),
    reply:
      "The session cookie had lost its HttpOnly flag; the agent found where it is built and added it back.",
  },
  {
    prompt: "What went wrong in run-41?",
    document: ATIF_FAILED,
    reply: "Its command failed, then the next model call hit a rate limit.",
  },
];

const runFor = (prompt: string): Run =>
  RUNS.find((run) => run.prompt === prompt) ?? { ...RUNS[0]!, prompt };

/** The first and last moment a document records. */
function span(document: AtifTrajectoriesDocument) {
  const times = document.trajectories
    .flatMap((entry) => [
      atifTime(entry.trajectory.start_time),
      atifTime(entry.trajectory.end_time),
      ...entry.steps.flatMap((step) => [
        atifTime(step.start_time),
        atifTime(step.end_time),
      ]),
    ])
    .filter((time) => time !== undefined);
  return { first: Math.min(...times), last: Math.max(...times) };
}

const startOf = (step: Step) => atifTime(step.start_time) ?? 0;

/** The document as it stood at `now`: steps that have started, with nothing yet ended or totalled that ends later. */
function documentAt(
  document: AtifTrajectoriesDocument,
  now: number,
  stopped: boolean,
): AtifTrajectoriesDocument {
  const pending = stopped ? "cancelled" : "running";
  return {
    ...document,
    ...(document.sessions && {
      sessions: document.sessions.map(({ session, ...record }) => {
        const { final_metrics: _, ...rest } = session;
        return { ...record, session: rest };
      }),
    }),
    trajectories: document.trajectories
      .filter(
        (entry) =>
          (atifTime(entry.trajectory.start_time) ??
            Math.min(...entry.steps.map(startOf))) <= now,
      )
      .map((entry) => {
        const ended = (atifTime(entry.trajectory.end_time) ?? Infinity) <= now;
        const {
          end_time: _end,
          final_metrics: _metrics,
          ...open
        } = entry.trajectory;
        return {
          ...entry,
          trajectory: ended ? entry.trajectory : { ...open, status: pending },
          steps: entry.steps
            .filter((step) => startOf(step) <= now)
            .map((step) =>
              (atifTime(step.end_time) ?? 0) <= now
                ? step
                : (({ end_time: _, ...open }) => open)(step),
            ),
        };
      }),
  };
}

const STATUS = {
  idle: ["Waiting", "No run has been replayed yet."],
  running: ["Replaying", "Steps appear as the recorded run reaches them."],
  done: ["Done", "The whole run is on show, as the agent recorded it."],
  stopped: ["Stopped", "The run is cut where it was stopped."],
} as const;

/** A small thread that replays a recorded agent run into one atif-ui block, step by step. */
export function AtifReplayThread({
  hint,
  children,
}: {
  hint: string;
  children: (document: AtifTrajectoriesDocument) => ReactNode;
}) {
  const [run, setRun] = useState<{
    id: number;
    run: Run;
    stoppedAt: number | null;
  } | null>(null);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    TICK_MS,
    run?.id,
    RUN_TICKS,
  );
  const stopped = run !== null && run.stoppedAt !== null;
  const running = run !== null && !stopped && ticks < RUN_TICKS;
  const phase = !run
    ? "idle"
    : stopped
      ? "stopped"
      : running
        ? "running"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  let document: AtifTrajectoriesDocument | null = null;
  if (run) {
    const { first, last } = span(run.run.document);
    const at = Math.min(run.stoppedAt ?? ticks, RUN_TICKS);
    document =
      running || stopped
        ? documentAt(
            run.run.document,
            first + ((last - first) * at) / RUN_TICKS,
            stopped,
          )
        : run.run.document;
  }

  return (
    <WiredThread
      starters={RUNS.map((entry) => entry.prompt)}
      placeholder="Or ask about another run"
      hint={hint}
      prompt={run?.run.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({ id: (run?.id ?? 0) + 1, run: runFor(prompt), stoppedAt: null })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && document && (
        <>
          <div className="w-full">{children(document)}</div>
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {stopped ? "Stopped before the replay finished." : run.run.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
