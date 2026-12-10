"use client";

import { useState } from "react";
import {
  CanvasSplit,
  CanvasSplitBody,
  CanvasSplitDocument,
  CanvasSplitHeader,
  CanvasSplitLine,
  CanvasSplitMessage,
  CanvasSplitThread,
} from "@/components/assistant-ui/elements/canvas-split";
import { Suggestions } from "@/components/assistant-ui/elements/suggestions";
import { starterRow, useTicks, useWiredStatus } from "./wired-thread";

const LINE_MS = 800;

/** A document asked for in the thread and written into the canvas beside it. */
type Doc = {
  prompt: string;
  title: string;
  lines: readonly { text: string; heading?: boolean }[];
};

const DOCS: readonly Doc[] = [
  {
    prompt: "Draft the migration note for 0.14",
    title: "migration-0.14.md",
    lines: [
      { text: "Migrating to 0.14", heading: true },
      {
        text: "The composer now owns its draft, so `useState` in the parent is no longer read.",
      },
      {
        text: "Replace the local draft with `useDraft(threadId)` and drop the hydrate effect.",
      },
      {
        text: "Threads that switch mid-edit keep their own draft instead of inheriting the last one.",
      },
    ],
  },
  {
    prompt: "Write the release email",
    title: "release-email.md",
    lines: [
      { text: "assistant-ui 0.14 is out", heading: true },
      {
        text: "Drafts now survive thread switches, with attachments kept per thread.",
      },
      {
        text: "The legacy thread list is gone. Run `npx assistant-ui upgrade` first.",
      },
    ],
  },
];

const STATUS = {
  idle: ["Waiting", "The canvas is closed until something is written into it."],
  writing: [
    "Writing",
    "The thread stays on the left while the document fills in on the right.",
  ],
  saved: ["Saved", "The document is written and saved as a new version."],
  closed: [
    "Closed",
    "The canvas was closed. The thread keeps the conversation.",
  ],
} as const;

/** Ask for a document and watch it written into the canvas beside the thread. */
export function WiredCanvasSplit() {
  const [run, setRun] = useState<{
    id: number;
    doc: Doc;
    closed: boolean;
  } | null>(null);
  const ticks = useTicks(
    run !== null && !run.closed,
    LINE_MS,
    run?.id,
    (run?.doc.lines.length ?? 0) - 1,
  );
  const visible = Math.min(ticks + 1, run?.doc.lines.length ?? 0);
  const writing = run !== null && !run.closed && visible < run.doc.lines.length;
  const phase = !run
    ? "idle"
    : run.closed
      ? "closed"
      : writing
        ? "writing"
        : "saved";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-4">
      <CanvasSplit>
        <CanvasSplitThread>
          {run ? (
            <>
              <CanvasSplitMessage speaker="user">
                {run.doc.prompt}
              </CanvasSplitMessage>
              <CanvasSplitMessage speaker="assistant">
                {run.closed
                  ? `Closed the canvas. ${run.doc.title} is saved.`
                  : writing
                    ? "Opened it in the canvas. Writing now."
                    : `Done. ${run.doc.title} is saved.`}
              </CanvasSplitMessage>
            </>
          ) : (
            <CanvasSplitMessage speaker="assistant">
              Ask for a document and it opens beside the thread.
            </CanvasSplitMessage>
          )}
        </CanvasSplitThread>
        {run && !run.closed && (
          <CanvasSplitDocument>
            <CanvasSplitHeader
              title={run.doc.title}
              version={1}
              saved={!writing}
              onClose={() =>
                setRun((current) => current && { ...current, closed: true })
              }
            />
            <CanvasSplitBody writing={writing}>
              {run.doc.lines.slice(0, visible).map((line) => (
                <CanvasSplitLine
                  key={line.text}
                  {...(line.heading ? { heading: true } : {})}
                >
                  {line.text}
                </CanvasSplitLine>
              ))}
            </CanvasSplitBody>
          </CanvasSplitDocument>
        )}
      </CanvasSplit>
      {!writing && (
        <Suggestions
          className={starterRow}
          suggestions={DOCS.map((doc) => doc.prompt)}
          selectedSuggestion={null}
          cycle={0}
          onSuggestion={(prompt) =>
            setRun({
              id: (run?.id ?? 0) + 1,
              doc: DOCS.find((doc) => doc.prompt === prompt) ?? {
                prompt,
                title: "draft.md",
                lines: [{ text: prompt, heading: true }],
              },
              closed: false,
            })
          }
        />
      )}
    </div>
  );
}
