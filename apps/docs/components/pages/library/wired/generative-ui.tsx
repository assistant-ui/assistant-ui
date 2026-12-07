"use client";

import { useState } from "react";
import { renderGenerativeUI } from "@assistant-ui/generative-ui/react";
import type { UISpec } from "@assistant-ui/generative-ui";
import { styledGenerativeUILibrary } from "@/components/assistant-ui/elements/generative-ui";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

type Card = {
  prompt: string;
  /** The card's nodes, in the order the model sends them. */
  nodes: readonly UISpec[];
  reply: string;
};

const CARDS: readonly Card[] = [
  {
    prompt: "What's the weather in Austin?",
    nodes: [
      { $type: "Text", $key: "city", value: "Austin, TX", color: "secondary" },
      {
        $type: "Text",
        $key: "temp",
        value: "94°F",
        size: "3xl",
        weight: "bold",
      },
      {
        $type: "Text",
        $key: "description",
        value: "Sunny, feels like 98°F",
        color: "secondary",
      },
    ],
    reply: "Hot and clear all afternoon.",
  },
  {
    prompt: "Sum up today's standup",
    nodes: [
      {
        $type: "Markdown",
        $key: "notes",
        value: [
          "**Standup, Tuesday**",
          "",
          "- Search reindex finished overnight",
          "- `billing-worker` retries are back under 1%",
          "- Mobile release moves to **Thursday**",
        ].join("\n"),
      },
    ],
    reply: "The only change to plan is the mobile date.",
  },
  {
    prompt: "Draw the refund approval flow",
    nodes: [
      {
        $type: "Diagram",
        $key: "flow",
        title: "Refund approval",
        code: `graph TD
    A[Refund request] --> B{Over $500?}
    B -->|No| C[Auto approve]
    B -->|Yes| D[Manager review]`,
      },
    ],
    reply: "Anything over $500 goes to a manager.",
  },
];

const cardFor = (prompt: string): Card =>
  CARDS.find((card) => card.prompt === prompt) ?? {
    prompt,
    nodes: [
      { $type: "Text", $key: "title", value: "You asked", weight: "medium" },
      { $type: "Text", $key: "body", value: prompt, color: "secondary" },
    ],
    reply: "Your message, drawn as a card.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  streaming: ["Streaming", "The card grows as each node of its spec arrives."],
  done: ["Done", "The finished spec, drawn with the styled components."],
  stopped: ["Stopped", "The spec was cut short and the card shows what came."],
} as const;

/** Ask a question and watch the answer arrive as a card the model composes. */
export function WiredGenerativeUi() {
  const [run, setRun] = useState<{
    id: number;
    card: Card;
    stoppedAt: number | null;
  } | null>(null);
  const total = run?.card.nodes.length ?? 0;
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    500,
    run?.id,
    total + 1,
  );
  const stopped = run !== null && run.stoppedAt !== null;
  const running = run !== null && !stopped && ticks <= total;
  const phase = !run
    ? "idle"
    : stopped
      ? "stopped"
      : running
        ? "streaming"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);
  const shown = run?.card.nodes.slice(0, run.stoppedAt ?? ticks) ?? [];

  return (
    <WiredThread
      starters={CARDS.map((card) => card.prompt)}
      placeholder="Or ask something else"
      hint="Ask something and the answer comes back as a card."
      prompt={run?.card.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          card: cardFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <div
            data-aui-theme="elements"
            className="aui-gallery w-full max-w-sm"
          >
            {renderGenerativeUI(
              { $type: "Card", children: [...shown] },
              styledGenerativeUILibrary,
              { status: running ? "streaming" : "done" },
            )}
          </div>
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {stopped ? "Stopped before the card was done." : run.card.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
