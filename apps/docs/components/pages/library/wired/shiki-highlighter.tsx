"use client";

import { useState } from "react";
import { SyntaxHighlighter } from "@/components/assistant-ui/elements/shiki-highlighter";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

type Snippet = {
  prompt: string;
  language: string;
  code: string;
  reply: string;
};

const SNIPPETS: readonly Snippet[] = [
  {
    prompt: "Write a weather route handler",
    language: "typescript",
    code: `export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const city = searchParams.get("city") ?? "Tokyo";
  const res = await fetch(\`https://api.weather.dev/v1/\${city}\`);
  return Response.json(await res.json());
}`,
    reply: "It defaults to Tokyo when no city is passed.",
  },
  {
    prompt: "Add a CI step for tests",
    language: "yaml",
    code: `- name: Test
  run: pnpm vitest run
  env:
    CI: true`,
    reply: "Add it after the install step in your workflow.",
  },
  {
    prompt: "Find large files in the repo",
    language: "bash",
    code: `git ls-files -z \\
  | xargs -0 du -k \\
  | sort -rn \\
  | head -n 10`,
    reply: "Sizes are in kilobytes, largest first.",
  },
];

const snippetFor = (prompt: string): Snippet =>
  SNIPPETS.find((snippet) => snippet.prompt === prompt) ?? {
    prompt,
    language: "bash",
    code: `echo ${JSON.stringify(prompt)}`,
    reply: "Echoed your message back.",
  };

const STATUS = {
  idle: ["Waiting", "No code has been asked for yet."],
  streaming: [
    "Streaming",
    "Plain text while the code streams, so no tokenizing work is wasted.",
  ],
  done: ["Highlighted", "Once the code settles it is colored in place."],
  stopped: ["Stopped", "The code was cut short and highlighted as it stood."],
} as const;

/** Ask for code, watch it stream as plain text, then see it colored once it settles. */
export function WiredShikiHighlighter() {
  const [run, setRun] = useState<{
    id: number;
    snippet: Snippet;
    stoppedAt: number | null;
  } | null>(null);
  const lines = run?.snippet.code.split("\n") ?? [];
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    300,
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
        ? "streaming"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={SNIPPETS.map((snippet) => snippet.prompt)}
      placeholder="Or type something to echo"
      hint="Ask for code. It streams in plain, then gets its colors."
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
          <div className="w-full overflow-hidden rounded-lg">
            <div className="bg-muted-foreground/15 text-foreground dark:bg-muted-foreground/20 rounded-t-lg px-4 py-2 text-sm font-semibold">
              {run.snippet.language}
            </div>
            <SyntaxHighlighter
              language={run.snippet.language}
              code={lines.slice(0, (run.stoppedAt ?? ticks) + 1).join("\n")}
              streaming={running}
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
