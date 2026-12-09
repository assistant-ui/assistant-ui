"use client";

import { useState } from "react";
import { MermaidDiagram } from "@/components/assistant-ui/elements/mermaid-diagram";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

type Chart = {
  prompt: string;
  code: string;
  reply: string;
};

const CHARTS: readonly Chart[] = [
  {
    prompt: "Draw the refund flow",
    code: `graph TD
    A[Refund request] --> B{Over $500?}
    B -->|No| C[Auto approve]
    B -->|Yes| D[Manager review]
    D --> E[Paid in 3 days]`,
    reply: "Anything over $500 waits for a manager.",
  },
  {
    prompt: "How does a docs search work?",
    code: `sequenceDiagram
    participant U as User
    participant A as Assistant
    participant T as search_docs
    U->>A: How do I persist drafts?
    A->>T: query "draft persistence"
    T-->>A: 3 matches
    A-->>U: Use the thread list adapter`,
    reply: "One tool call, then the answer from its matches.",
  },
  {
    prompt: "Sketch our deploy pipeline",
    code: `graph LR
    A[Push] --> B[Install]
    B --> C[Lint]
    B --> D[Test]
    C --> E[Build]
    D --> E
    E --> F[Deploy]`,
    reply: "Lint and tests run side by side before the build.",
  },
];

const chartFor = (prompt: string): Chart =>
  CHARTS.find((chart) => chart.prompt === prompt) ?? {
    prompt,
    code: `graph LR
    A[You asked] --> B[${prompt.replace(/[[\]{}()|"]/g, "").trim() || "Your step"}]`,
    reply: "Drew your message as a single step.",
  };

const STATUS = {
  idle: ["Waiting", "No diagram has been asked for yet."],
  streaming: [
    "Streaming",
    "A skeleton holds the diagram's place while its source arrives.",
  ],
  done: ["Drawn", "The finished source is drawn; open it full size to zoom."],
  stopped: ["Stopped", "The source was cut short and drawn as far as it got."],
} as const;

/** Ask for a diagram and watch it draw once its source has streamed in. */
export function WiredMermaidDiagram() {
  const [run, setRun] = useState<{
    id: number;
    chart: Chart;
    stoppedAt: number | null;
  } | null>(null);
  const lines = run?.chart.code.split("\n") ?? [];
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    320,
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
      starters={CHARTS.map((chart) => chart.prompt)}
      placeholder="Or name a step to draw"
      hint="Ask for a diagram and it is drawn once its source has arrived."
      prompt={run?.chart.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          chart: chartFor(prompt),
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
              mermaid
            </div>
            <MermaidDiagram
              code={lines.slice(0, (run.stoppedAt ?? ticks) + 1).join("\n")}
              streaming={running}
            />
          </div>
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {stopped
                ? "Stopped before the diagram was done."
                : run.chart.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
