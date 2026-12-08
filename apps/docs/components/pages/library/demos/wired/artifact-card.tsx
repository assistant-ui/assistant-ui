"use client";

import { useState } from "react";
import { ArtifactCard } from "@/components/assistant-ui/elements/artifact-card";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const TICK_MS = 100;
const WRITE_TICKS = 36;

type Doc = {
  prompt: string;
  title: string;
  words: number;
  kind: string;
  reply: string;
};

const DOCS: readonly Doc[] = [
  {
    prompt: "Write a launch post",
    title: "Launch post",
    words: 640,
    kind: "Blog post",
    reply:
      "Here is the launch post. It opens with the feature people asked for most.",
  },
  {
    prompt: "Draft the welcome email",
    title: "Welcome email",
    words: 220,
    kind: "Email",
    reply: "The welcome email is short on purpose: one link and one next step.",
  },
  {
    prompt: "Write the runtime guide",
    title: "Runtime guide",
    words: 1480,
    kind: "Guide",
    reply:
      "The guide walks from a first thread to custom adapters in 6 sections.",
  },
];

const docFor = (prompt: string): Doc =>
  DOCS.find((doc) => doc.prompt === prompt) ?? {
    prompt,
    title: prompt,
    words: 400,
    kind: "Document",
    reply: "Here is the draft.",
  };

const count = (words: number) => words.toLocaleString("en-US");

const STATUS = {
  idle: ["Waiting", "Nothing has been written yet."],
  writing: ["Writing", "The card counts words while the document is written."],
  done: ["Done", "The card settles on what the document is and how long."],
  stopped: ["Stopped", "Writing stopped, and the card keeps what got written."],
} as const;

/** Ask for a document and watch its card count the words until it is written. */
export function WiredArtifactCard() {
  const [run, setRun] = useState<{
    id: number;
    doc: Doc;
    stoppedAt: number | null;
  } | null>(null);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    TICK_MS,
    run?.id,
    WRITE_TICKS,
  );
  const at = Math.min(run?.stoppedAt ?? ticks, WRITE_TICKS);
  const words = run ? Math.round((run.doc.words * at) / WRITE_TICKS) : 0;
  const stopped = run !== null && run.stoppedAt !== null;
  const running = run !== null && !stopped && ticks < WRITE_TICKS;
  const phase = !run
    ? "idle"
    : stopped
      ? "stopped"
      : running
        ? "writing"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={DOCS.map((doc) => doc.prompt)}
      placeholder="Or ask for another document"
      hint="Ask for something long, and it is written as a document."
      prompt={run?.doc.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({ id: (run?.id ?? 0) + 1, doc: docFor(prompt), stoppedAt: null })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <ArtifactCard
            title={run.doc.title}
            meta={
              stopped
                ? `Stopped · ${count(words)} words`
                : `${run.doc.kind} · ${count(run.doc.words)} words`
            }
            generating={running}
            words={words}
          />
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {stopped
                ? "Stopped partway. The draft so far is saved."
                : run.doc.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
