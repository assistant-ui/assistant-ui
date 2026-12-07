"use client";

import { useState } from "react";
import type { SyntaxHighlighterProps } from "@assistant-ui/react-markdown";
import { SyntaxHighlighter } from "@/components/assistant-ui/elements/syntax-highlighter";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const COMPONENTS: SyntaxHighlighterProps["components"] = {
  Pre: ({ node: _, ...props }) => <pre {...props} />,
  Code: ({ node: _, ...props }) => <code {...props} />,
};

type Snippet = {
  prompt: string;
  language: "tsx" | "python";
  code: string;
  reply: string;
};

const SNIPPETS: readonly Snippet[] = [
  {
    prompt: "Write a debounce in TypeScript",
    language: "tsx",
    code: `export function debounce<T extends unknown[]>(
  fn: (...args: T) => void,
  ms: number,
) {
  let timer: ReturnType<typeof setTimeout>;
  return (...args: T) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}`,
    reply: "Each call resets the timer, so fn runs once the calls stop.",
  },
  {
    prompt: "Read a CSV in Python",
    language: "python",
    code: `import csv

with open("guests.csv", newline="") as f:
    for row in csv.DictReader(f):
        print(row["name"], row["email"])`,
    reply: "DictReader keys each row by the header line.",
  },
  {
    prompt: "Show a loading button in React",
    language: "tsx",
    code: `export function SaveButton({ saving }: { saving: boolean }) {
  return (
    <button disabled={saving} aria-busy={saving}>
      {saving ? "Saving…" : "Save"}
    </button>
  );
}`,
    reply: "aria-busy tells screen readers the button is working.",
  },
];

const snippetFor = (prompt: string): Snippet =>
  SNIPPETS.find((snippet) => snippet.prompt === prompt) ?? {
    prompt,
    language: "python",
    code: `print(${JSON.stringify(prompt)})`,
    reply: "Printed your message back in Python.",
  };

const STATUS = {
  idle: ["Waiting", "No code has been asked for yet."],
  writing: ["Writing", "Lines are colored as they arrive."],
  done: ["Done", "The finished block, highlighted for its language."],
  stopped: [
    "Stopped",
    "The code was stopped partway, keeping the lines so far.",
  ],
} as const;

/** Ask for code and watch it arrive highlighted, line by line. */
export function WiredSyntaxHighlighter() {
  const [run, setRun] = useState<{
    id: number;
    snippet: Snippet;
    stoppedAt: number | null;
  } | null>(null);
  const lines = run?.snippet.code.split("\n") ?? [];
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    260,
    run?.id,
    lines.length,
  );
  const stopped = run !== null && run.stoppedAt !== null;
  const running = run !== null && !stopped && ticks < lines.length;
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
      starters={SNIPPETS.map((snippet) => snippet.prompt)}
      placeholder="Or type something to print"
      hint="Ask for code and it comes back highlighted."
      prompt={run?.snippet.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          snippet: snippetFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <div className="w-full overflow-hidden rounded-lg text-[13px]">
            <div className="bg-muted text-muted-foreground px-4 py-2 text-xs">
              {run.snippet.language}
            </div>
            <SyntaxHighlighter
              language={run.snippet.language}
              code={lines.slice(0, (run.stoppedAt ?? ticks) + 1).join("\n")}
              components={COMPONENTS}
            />
          </div>
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {stopped
                ? "Stopped before the code was done."
                : run.snippet.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
