"use client";

import { useState } from "react";
import {
  StreamingText,
  type Segment,
} from "@/components/assistant-ui/elements/streaming-text";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

type Answer = { prompt: string; segments: Segment[] };

const ANSWERS: readonly Answer[] = [
  {
    prompt: "What changed in the last release?",
    segments: [
      {
        text: "The composer now restores drafts per thread, tool calls stream",
      },
      { text: "partial arguments through" },
      { text: "useAuiState", mono: true },
      {
        text: "selectors, and reasoning collapses on its own once the reply starts.",
      },
    ],
  },
  {
    prompt: "How do I add a tool?",
    segments: [
      { text: "Define it with" },
      { text: "makeAssistantTool", mono: true },
      { text: "give it a name, a zod schema and an execute function, then" },
      {
        text: "mount it inside the runtime provider. The model sees it on the",
      },
      { text: "next turn." },
    ],
  },
  {
    prompt: "Where are threads stored?",
    segments: [
      { text: "In memory by default. Pass a" },
      { text: "threadListAdapter", mono: true },
      { text: "to keep them in your own database, or use Assistant Cloud and" },
      { text: "they are saved for you." },
    ],
  },
];

const answerFor = (prompt: string): Answer =>
  ANSWERS.find((answer) => answer.prompt === prompt) ?? {
    prompt,
    segments: [{ text: `You asked: ${prompt}. Here is a short answer.` }],
  };

const wordCount = (segments: readonly Segment[]) =>
  segments.reduce((sum, segment) => sum + segment.text.split(" ").length, 0);

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  streaming: [
    "Streaming",
    "Words fade in as they arrive, and the newest two are still blue.",
  ],
  done: ["Done", "The stream ended and the caret went away."],
  stopped: ["Stopped", "The stream was cut off, so the reply ends mid-way."],
} as const;

/** Ask a question and watch the reply stream in word by word. */
export function WiredStreamingText() {
  const [run, setRun] = useState<{
    id: number;
    answer: Answer;
    /** How many words had arrived when it was stopped. */
    stoppedAt: number | null;
  } | null>(null);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    80,
    run?.id,
    run ? wordCount(run.answer.segments) : 0,
  );
  const total = run ? wordCount(run.answer.segments) : 0;
  const stopped = run !== null && run.stoppedAt !== null;
  const running = run !== null && !stopped && ticks < total;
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
      starters={ANSWERS.map((answer) => answer.prompt)}
      placeholder="Or ask something else"
      hint="Ask a question and the reply streams in as it is written."
      prompt={run?.answer.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          answer: answerFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <StreamingText
            segments={run.answer.segments}
            count={Math.min(run.stoppedAt ?? ticks, total)}
            streaming={running}
          />
          {stopped && (
            <p className="text-muted-foreground text-sm">Stopped partway.</p>
          )}
        </>
      )}
    </WiredThread>
  );
}
