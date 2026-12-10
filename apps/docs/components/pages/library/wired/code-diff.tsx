"use client";

import { useState } from "react";
import {
  CodeDiff,
  type DiffLine,
} from "@/components/assistant-ui/elements/code-diff";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const LINE_MS = 260;

type Edit = {
  prompt: string;
  filename: string;
  lines: readonly DiffLine[];
  reply: string;
};

const EDITS: readonly Edit[] = [
  {
    prompt: "Keep drafts per thread",
    filename: "composer.tsx",
    lines: [
      { kind: "context", text: "export function Composer() {" },
      { kind: "context", text: "  const threadId = useThreadId();" },
      { kind: "removed", text: '  const [draft, setDraft] = useState("");' },
      { kind: "added", text: "  const draft = useDraft(threadId);" },
      { kind: "added", text: "  useEffect(() => hydrate(draft), [threadId]);" },
      { kind: "context", text: "  return (" },
    ],
    reply: "The draft now comes from useDraft, keyed by the thread.",
  },
  {
    prompt: "Raise the request timeout",
    filename: "client.ts",
    lines: [
      { kind: "context", text: "export const client = createClient({" },
      { kind: "context", text: "  baseUrl: process.env.API_URL," },
      { kind: "removed", text: "  timeout: 10_000," },
      { kind: "added", text: "  timeout: 30_000," },
      { kind: "context", text: "});" },
    ],
    reply: "Requests now wait 30 seconds before timing out.",
  },
  {
    prompt: "Drop the unused lodash import",
    filename: "format.ts",
    lines: [
      { kind: "removed", text: 'import { debounce } from "lodash";' },
      { kind: "context", text: 'import { formatDistance } from "date-fns";' },
      { kind: "context", text: "" },
      { kind: "context", text: "export const ago = (date: Date) =>" },
    ],
    reply: "Removed. Nothing else in format.ts used it.",
  },
];

const editFor = (prompt: string): Edit =>
  EDITS.find((edit) => edit.prompt === prompt) ?? {
    prompt,
    filename: "TODO.md",
    lines: [
      { kind: "context", text: "## Next" },
      { kind: "added", text: `- ${prompt}` },
    ],
    reply: "Added it to the list in TODO.md.",
  };

const count = (lines: readonly DiffLine[], kind: DiffLine["kind"]) =>
  lines.filter((line) => line.kind === kind).length;

const STATUS = {
  idle: ["Waiting", "No change has been asked for yet."],
  running: [
    "Writing",
    "The diff fills in line by line as the edit is written.",
  ],
  done: ["Done", "The whole diff is in, with its added and removed counts."],
  stopped: [
    "Stopped",
    "The edit was stopped, so the diff holds only the lines so far.",
  ],
} as const;

/** Ask for a small edit and read it back as a diff, line by line. */
export function WiredCodeDiff() {
  const [run, setRun] = useState<{
    id: number;
    edit: Edit;
    stoppedAt: number | null;
  } | null>(null);
  const total = run?.edit.lines.length ?? 0;
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    LINE_MS,
    run?.id,
    total,
  );
  const stopped = run !== null && run.stoppedAt !== null;
  const running = run !== null && !stopped && ticks < total;
  const lines =
    run?.edit.lines.slice(0, Math.min(run.stoppedAt ?? ticks + 1, total)) ?? [];
  const phase = !run
    ? "idle"
    : stopped
      ? "stopped"
      : running
        ? "running"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={EDITS.map((edit) => edit.prompt)}
      placeholder="Or ask for another edit"
      hint="Ask for a small edit and it comes back as a diff."
      prompt={run?.edit.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          edit: editFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun(
          (current) =>
            current &&
            (ticks + 1 < total
              ? { ...current, stoppedAt: ticks + 1 }
              : current),
        )
      }
    >
      {run && (
        <>
          <CodeDiff
            filename={run.edit.filename}
            additions={count(lines, "added")}
            deletions={count(lines, "removed")}
            lines={lines}
            cycle={run.id}
            className="w-full"
          />
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {stopped
                ? "Stopped before the edit was finished."
                : run.edit.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
