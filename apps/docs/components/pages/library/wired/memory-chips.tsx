"use client";

import { useState } from "react";
import {
  MemoryChips,
  type MemoryChip,
} from "@/components/assistant-ui/elements/memory-chips";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const STEP_MS = 700;

const KNOWN: readonly MemoryChip[] = [
  {
    id: "Prefers TypeScript",
    text: "Prefers TypeScript",
    change: "existing",
  },
  {
    id: "Works in a pnpm monorepo",
    text: "Works in a pnpm monorepo",
    change: "existing",
  },
];

/** A message that teaches the assistant something worth keeping. */
type Note = {
  prompt: string;
  /** What gets remembered, one chip each. */
  learned: readonly string[];
  reply: string;
};

const NOTES: readonly Note[] = [
  {
    prompt: "We ship with changesets and review before merging",
    learned: ["Ships with changesets", "Reviews before merging"],
    reply:
      "Noted. I will add a changeset to every PR and leave merging to you.",
  },
  {
    prompt: "Keep answers short, I read them on my phone",
    learned: ["Wants short answers", "Reads on mobile"],
    reply: "Got it. Answers will stay to a few lines.",
  },
  {
    prompt: "Our staging deploys run on Fridays at 4pm",
    learned: ["Staging deploys Fridays 4pm"],
    reply: "Saved. I will flag changes that land after Friday's deploy.",
  },
];

const noteFor = (prompt: string): Note =>
  NOTES.find((note) => note.prompt === prompt) ?? {
    prompt,
    learned: [prompt.length > 32 ? `${prompt.slice(0, 32)}…` : prompt],
    reply: "Saved to memory. It will carry into later chats.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing new has been said yet."],
  saving: ["Saving", "Each fact lands as a blue chip next to what was known."],
  saved: ["Saved", "New facts stay blue; older memory stays muted."],
  forgotten: ["Forgotten", "A chip was dismissed, so that fact is dropped."],
  stopped: ["Stopped", "The reply was stopped before every fact was saved."],
} as const;

/** Tell the assistant something about yourself and watch it land in memory, then forget a chip. */
export function WiredMemoryChips() {
  /** What was in memory before the message on show. */
  const [known, setKnown] = useState(KNOWN);
  const [run, setRun] = useState<{
    id: number;
    note: Note;
    stoppedAt: number | null;
    forgotten: readonly string[];
  } | null>(null);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    STEP_MS,
    run?.id,
    (run?.note.learned.length ?? 0) + 1,
  );
  const total = run?.note.learned.length ?? 0;
  const shown = Math.min(run?.stoppedAt ?? ticks, total);
  const running = run !== null && run.stoppedAt === null && ticks <= total;
  const phase = !run
    ? "idle"
    : run.stoppedAt !== null
      ? "stopped"
      : running
        ? "saving"
        : run.forgotten.length > 0
          ? "forgotten"
          : "saved";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  const learned = run?.note.learned.slice(0, shown) ?? [];
  const chips = [
    ...known.map((chip): MemoryChip =>
      learned.includes(chip.id) ? { ...chip, change: "updated" } : chip,
    ),
    ...learned
      .filter((text) => !known.some((chip) => chip.id === text))
      .map((text): MemoryChip => ({ id: text, text, change: "added" })),
  ].filter((chip) => !run?.forgotten.includes(chip.id));

  return (
    <WiredThread
      starters={NOTES.map((entry) => entry.prompt)}
      placeholder="Or tell it something else"
      hint="Tell the assistant something about how you work."
      prompt={run?.note.prompt ?? null}
      running={running}
      onSend={(prompt) => {
        setKnown(chips.map((chip) => ({ ...chip, change: "existing" })));
        setRun({
          id: (run?.id ?? 0) + 1,
          note: noteFor(prompt),
          stoppedAt: null,
          forgotten: [],
        });
      }}
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <MemoryChips
            chips={chips}
            onForget={(id) =>
              setRun(
                (current) =>
                  current && {
                    ...current,
                    forgotten: [...current.forgotten, id],
                  },
              )
            }
          />
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {phase === "stopped"
                ? "Stopped before every fact was saved."
                : run.note.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
