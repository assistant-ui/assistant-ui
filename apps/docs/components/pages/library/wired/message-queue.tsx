"use client";

import { useState } from "react";
import {
  MessageQueue,
  type QueuedMessage,
} from "@/components/assistant-ui/elements/message-queue";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const TASK_TENTHS = 40;

const TASKS = [
  "Fix the converter and add a guard",
  "Rename useDraft to useComposerDraft",
  "Update the changelog for 0.12",
] as const;

const STATUS = {
  idle: ["Waiting", "Nothing has been sent yet."],
  running: ["Running", "Send more while this runs and it waits its turn."],
  queued: ["Queued", "Each queued message sends when the one before finishes."],
  done: ["Done", "Every task ran, in the order it was sent."],
  stopped: ["Stopped", "The run was stopped and the queue was cleared."],
} as const;

/** Start a task, send more while it runs, and watch them wait their turn. */
export function WiredMessageQueue() {
  const [run, setRun] = useState<{
    id: number;
    /** Every message sent in this run, in order, less any taken off the queue. */
    tasks: readonly QueuedMessage[];
    /** How many tasks had finished when it was stopped. */
    stoppedAt: number | null;
  } | null>(null);
  const tick = useTicks(
    run !== null && run.stoppedAt === null,
    100,
    run?.id,
    (run?.tasks.length ?? 0) * TASK_TENTHS,
  );
  const total = run?.tasks.length ?? 0;
  const finished =
    run?.stoppedAt ?? Math.min(Math.floor(tick / TASK_TENTHS), total);
  const active = run !== null && run.stoppedAt === null && finished < total;
  const current = run?.tasks[finished];
  const queued = run?.tasks.slice(finished + 1) ?? [];
  const phase = !run
    ? "idle"
    : run.stoppedAt !== null
      ? "stopped"
      : !active
        ? "done"
        : queued.length > 0
          ? "queued"
          : "running";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={TASKS}
      placeholder="Send more while it works"
      hint="Start a task, then type more while it runs. They wait in the queue."
      prompt={run?.tasks[0]?.text ?? null}
      running={active}
      onSend={(prompt) =>
        setRun(
          run && active
            ? {
                ...run,
                tasks: [
                  ...run.tasks,
                  { id: `${run.id}-${tick}-${run.tasks.length}`, text: prompt },
                ],
              }
            : {
                id: (run?.id ?? 0) + 1,
                tasks: [{ id: "first", text: prompt }],
                stoppedAt: null,
              },
        )
      }
      onStop={() =>
        setRun((state) => state && { ...state, stoppedAt: finished })
      }
      aboveComposer={
        run &&
        active &&
        current && (
          <MessageQueue
            running={current.text}
            queued={queued}
            onCancel={(id) =>
              setRun(
                (state) =>
                  state && {
                    ...state,
                    tasks: state.tasks.filter((task) => task.id !== id),
                  },
              )
            }
          />
        )
      }
    >
      {run &&
        (active && current ? (
          <p className="text-muted-foreground shimmer text-sm">
            Working on: {current.text}
          </p>
        ) : run.stoppedAt !== null ? (
          <p className="text-muted-foreground text-sm">
            {finished === 0
              ? "Stopped before anything finished."
              : `Stopped after ${finished} finished.`}
          </p>
        ) : (
          <p className="fade-in animate-in text-sm leading-relaxed duration-500">
            {total === 1
              ? "Done."
              : `Done. Ran ${total} tasks in the order you sent them.`}
          </p>
        ))}
    </WiredThread>
  );
}
