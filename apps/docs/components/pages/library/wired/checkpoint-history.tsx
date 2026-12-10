"use client";

import { useState } from "react";
import {
  CheckpointHistory,
  type Checkpoint,
} from "@/components/assistant-ui/elements/checkpoint-history";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const TICK_MS = 1200;

type Edit = {
  prompt: string;
  /** The first one is the state before the request. */
  checkpoints: readonly [Checkpoint, ...Checkpoint[]];
  reply: string;
};

const EDITS: readonly Edit[] = [
  {
    prompt: "Refactor the auth module",
    checkpoints: [
      { id: "1", label: "Before the refactor", at: "09:41", files: 0 },
      { id: "2", label: "Session logic moved out", at: "09:44", files: 3 },
      { id: "3", label: "Token refresh rewritten", at: "09:47", files: 5 },
      { id: "4", label: "Old helpers removed", at: "09:49", files: 8 },
    ],
    reply:
      "The refactor is done. Restore any checkpoint if a step went too far.",
  },
  {
    prompt: "Rename userId to accountId",
    checkpoints: [
      { id: "1", label: "Before the rename", at: "14:02", files: 0 },
      { id: "2", label: "Types renamed", at: "14:03", files: 4 },
      { id: "3", label: "Call sites renamed", at: "14:06", files: 27 },
    ],
    reply: "Renamed in 27 files. The database column is untouched.",
  },
];

const editFor = (prompt: string): Edit =>
  EDITS.find((edit) => edit.prompt === prompt) ?? {
    prompt,
    checkpoints: [
      { id: "1", label: "Before the change", at: "10:00", files: 0 },
      { id: "2", label: "Change made", at: "10:02", files: 2 },
    ],
    reply: "Done. The checkpoint before it is there if you want it back.",
  };

const STATUS = {
  idle: ["Waiting", "No changes have been made yet."],
  running: ["Editing", "The agent saves a checkpoint after each step."],
  done: ["Done", "Hover a checkpoint to restore the files to that point."],
  restored: [
    "Restored",
    "The files are back at that checkpoint; later ones stay, faded.",
  ],
  stopped: ["Stopped", "The edit stopped at the last checkpoint saved."],
} as const;

/** Ask for a multi-step edit, watch the checkpoints pile up, and restore one. */
export function WiredCheckpointHistory() {
  const [run, setRun] = useState<{
    id: number;
    edit: Edit;
    stoppedAt: number | null;
    restored: string | null;
  } | null>(null);
  const all = run?.edit.checkpoints ?? [];
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    TICK_MS,
    run?.id,
    all.length - 1,
  );
  const shown = all.slice(
    0,
    Math.min((run?.stoppedAt ?? ticks) + 1, all.length),
  );
  const stopped = run !== null && run.stoppedAt !== null;
  const running = run !== null && !stopped && shown.length < all.length;
  const restored = shown.find((checkpoint) => checkpoint.id === run?.restored);
  const phase = !run
    ? "idle"
    : restored
      ? "restored"
      : stopped
        ? "stopped"
        : running
          ? "running"
          : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);
  const latest = shown[shown.length - 1];

  return (
    <WiredThread
      starters={EDITS.map((edit) => edit.prompt)}
      placeholder="Or ask for another change"
      hint="Ask for a change across files, and each step is saved as a checkpoint."
      prompt={run?.edit.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          edit: editFor(prompt),
          stoppedAt: null,
          restored: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && latest && (
        <>
          <CheckpointHistory
            checkpoints={shown}
            currentId={restored?.id ?? latest.id}
            {...(running
              ? {}
              : {
                  onRestore: (id: string) =>
                    setRun(
                      (current) => current && { ...current, restored: id },
                    ),
                })}
          />
          {!running && (
            <p
              key={restored?.id ?? "reply"}
              className="fade-in animate-in text-sm leading-relaxed duration-500"
            >
              {restored
                ? `Restored to "${restored.label}", as the files were at ${restored.at}.`
                : stopped
                  ? `Stopped after "${latest.label}".`
                  : run.edit.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
