"use client";

import { useState } from "react";
import {
  DocumentReference,
  type DocumentAnchor,
} from "@/components/assistant-ui/elements/document-reference";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const ANCHOR_MS = 800;

/** A question answered from an attached document, citing the pages it used. */
type Lookup = {
  prompt: string;
  title: string;
  pages: number;
  anchors: readonly DocumentAnchor[];
  reply: string;
};

const LOOKUPS: readonly Lookup[] = [
  {
    prompt: "What does the 0.14 guide say about drafts?",
    title: "migration-0.14.pdf",
    pages: 14,
    anchors: [
      {
        page: 4,
        quote:
          "The composer owns its draft; parent state that mirrored it is no longer read.",
      },
      {
        page: 9,
        quote:
          "Each thread keeps its own slot, cleared on switch rather than reused.",
      },
    ],
    reply: "Drafts now belong to the composer, one per thread.",
  },
  {
    prompt: "What is the notice period in the lease?",
    title: "lease-2026.pdf",
    pages: 22,
    anchors: [
      {
        page: 3,
        quote:
          "Either party may end this agreement with 60 days' written notice.",
      },
      {
        page: 17,
        quote:
          "Notice given in the first year takes effect no sooner than month 12.",
      },
      {
        page: 18,
        quote: "Notice is sent by email to the address in Schedule B.",
      },
    ],
    reply: "60 days in writing, by email, and not before month 12.",
  },
];

const lookupFor = (prompt: string): Lookup =>
  LOOKUPS.find((lookup) => lookup.prompt === prompt) ?? {
    prompt,
    title: "notes.pdf",
    pages: 6,
    anchors: [{ page: 2, quote: "The closest passage to your question." }],
    reply: "One passage comes close. Open it to read around it.",
  };

const STATUS = {
  idle: ["Waiting", "No question about the document yet."],
  reading: [
    "Reading",
    "Passages are cited as they are found, with their page.",
  ],
  cited: ["Cited", "The answer rests on the cited pages; pick one to open it."],
  jumped: ["Opened", "The picked passage is the page on show."],
  stopped: ["Stopped", "Reading was stopped before every passage was found."],
} as const;

/** Ask about an attached PDF and get the answer with the pages it came from. */
export function WiredDocumentReference() {
  const [run, setRun] = useState<{
    id: number;
    lookup: Lookup;
    stoppedAt: number | null;
    openedPage: number | null;
  } | null>(null);
  const total = run?.lookup.anchors.length ?? 0;
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    ANCHOR_MS,
    run?.id,
    total,
  );
  const found = Math.min(run?.stoppedAt ?? ticks, total);
  const running = run !== null && run.stoppedAt === null && ticks < total;
  const phase = !run
    ? "idle"
    : run.stoppedAt !== null
      ? "stopped"
      : running
        ? "reading"
        : run.openedPage !== null
          ? "jumped"
          : "cited";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);
  const anchors = run?.lookup.anchors.slice(0, found) ?? [];

  return (
    <WiredThread
      starters={LOOKUPS.map((lookup) => lookup.prompt)}
      placeholder="Or ask about the document"
      hint="Ask a question about an attached PDF."
      prompt={run?.lookup.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          lookup: lookupFor(prompt),
          stoppedAt: null,
          openedPage: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {phase === "stopped"
                ? "Stopped while reading."
                : run.lookup.reply}
            </p>
          )}
          <DocumentReference
            title={run.lookup.title}
            pages={run.lookup.pages}
            anchors={anchors}
            activePage={run.openedPage ?? anchors[0]?.page ?? 0}
            {...(running
              ? {}
              : {
                  onJump: (page: number) =>
                    setRun(
                      (current) => current && { ...current, openedPage: page },
                    ),
                })}
          />
        </>
      )}
    </WiredThread>
  );
}
