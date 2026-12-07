"use client";

import { useState } from "react";
import { File } from "@/components/assistant-ui/elements/file";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const RUN_TENTHS = 22;

type Export = {
  prompt: string;
  filename: string;
  mimeType: string;
  content: string;
  reply: string;
};

const EXPORTS: readonly Export[] = [
  {
    prompt: "Export the guest list as CSV",
    filename: "guest-list.csv",
    mimeType: "text/csv",
    content:
      "name,email,dietary\nAna Ruiz,ana@ruiz.studio,vegetarian\nBen Okafor,ben@okafor.dev,none\nChloe Park,chloe@park.io,gluten free\n",
    reply: "Three guests, one row each, with their dietary notes.",
  },
  {
    prompt: "Save the meeting notes",
    filename: "standup-notes.txt",
    mimeType: "text/plain",
    content:
      "Standup, Tuesday\n- Search reindex finished overnight\n- billing-worker retries under 1%\n- Mobile release moves to Thursday\n",
    reply: "Saved as plain text, in the order they came up.",
  },
  {
    prompt: "Write the config as JSON",
    filename: "tsconfig.json",
    mimeType: "application/json",
    content:
      '{\n  "compilerOptions": {\n    "strict": true,\n    "target": "ES2022",\n    "module": "NodeNext"\n  }\n}\n',
    reply: "Strict mode on, targeting ES2022 with NodeNext modules.",
  },
];

const toBase64 = (text: string) =>
  btoa(
    Array.from(new TextEncoder().encode(text), (byte) =>
      String.fromCharCode(byte),
    ).join(""),
  );

const exportFor = (prompt: string): Export =>
  EXPORTS.find((entry) => entry.prompt === prompt) ?? {
    prompt,
    filename: "note.txt",
    mimeType: "text/plain",
    content: `${prompt}\n`,
    reply: "Saved your message as a text file.",
  };

const STATUS = {
  idle: ["Waiting", "No file has been asked for yet."],
  writing: ["Writing", "The file is being written; nothing to download yet."],
  done: ["Ready", "The file shows its type, name and size, with a download."],
  stopped: ["Stopped", "Writing was stopped, so no file was made."],
} as const;

/** Ask for a file and get it back as a part you can download. */
export function WiredFile() {
  const [run, setRun] = useState<{
    id: number;
    entry: Export;
    stopped: boolean;
  } | null>(null);
  const tick = useTicks(run !== null && !run.stopped, 100, run?.id, RUN_TENTHS);
  const running = run !== null && !run.stopped && tick < RUN_TENTHS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : running
        ? "writing"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={EXPORTS.map((entry) => entry.prompt)}
      placeholder="Or type something to save"
      hint="Ask for a file and it comes back ready to download."
      prompt={run?.entry.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          entry: exportFor(prompt),
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run &&
        (phase === "writing" ? (
          <p className="text-muted-foreground animate-pulse text-sm">
            Writing {run.entry.filename}
          </p>
        ) : phase === "stopped" ? (
          <p className="text-muted-foreground text-sm">
            Stopped before the file was written.
          </p>
        ) : (
          <>
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {run.entry.reply}
            </p>
            <div className="fade-in slide-in-from-bottom-1 animate-in w-full max-w-xs duration-500">
              <File
                type="file"
                filename={run.entry.filename}
                mimeType={run.entry.mimeType}
                data={toBase64(run.entry.content)}
                status={{ type: "complete" }}
              />
            </div>
          </>
        ))}
    </WiredThread>
  );
}
