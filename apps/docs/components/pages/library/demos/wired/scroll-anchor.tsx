"use client";

import { useCallback, useState } from "react";
import {
  ScrollAnchor,
  type ScrollAnchorMessage,
} from "@/components/assistant-ui/elements/scroll-anchor";
import { Suggestions } from "@/components/assistant-ui/elements/suggestions";
import { starterRow, useWiredStatus } from "./wired-thread";

const HISTORY: ScrollAnchorMessage[] = [
  { role: "user", text: "Why does the thread jump while streaming?" },
  {
    role: "assistant",
    text: "The viewport pins to the bottom only while you are already there, so layout shifts mid-stream never move you.",
  },
];

/** A question whose answer arrives as several messages, more than the viewport holds. */
type Question = { prompt: string; replies: readonly string[] };

const QUESTIONS: readonly Question[] = [
  {
    prompt: "What happens when I scroll up?",
    replies: [
      "Pinning pauses. New messages keep arriving below without moving your scroll position.",
      "A pill counts what landed out of view while you were reading.",
      "Click it, or wait a moment, and the viewport jumps back down and follows again.",
    ],
  },
  {
    prompt: "Walk me through the release",
    replies: [
      "First the changesets are versioned and the lockfile is updated.",
      "Then every package builds and the API surface check runs.",
      "Finally the packages publish to npm and the docs deploy.",
    ],
  },
];

const STATUS = {
  idle: ["Pinned", "The viewport sits at the bottom of the thread."],
  running: [
    "Following",
    "Replies land below. Scrolled up, a pill counts them and jumps you back down.",
  ],
  done: [
    "Settled",
    "Every reply landed and the viewport is pinned to the newest one.",
  ],
} as const;

/** Ask for a long answer and see the thread keep your place while it lands below. */
export function WiredScrollAnchor() {
  const [run, setRun] = useState<{
    id: number;
    question: Question;
    settled: boolean;
  } | null>(null);
  const phase = !run ? "idle" : run.settled ? "done" : "running";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);
  const settle = useCallback(
    () =>
      setRun((current) =>
        current && !current.settled ? { ...current, settled: true } : current,
      ),
    [],
  );

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-4">
      <ScrollAnchor
        key={run?.id ?? 0}
        messages={
          run
            ? [
                ...HISTORY,
                { role: "user", text: run.question.prompt },
                ...run.question.replies.map((text) => ({
                  role: "assistant" as const,
                  text,
                })),
              ]
            : HISTORY
        }
        paused={!run}
        onSettled={settle}
      />
      {phase !== "running" && (
        <Suggestions
          className={starterRow}
          suggestions={QUESTIONS.map((question) => question.prompt)}
          selectedSuggestion={null}
          cycle={0}
          onSuggestion={(prompt) =>
            setRun({
              id: (run?.id ?? 0) + 1,
              question: QUESTIONS.find(
                (question) => question.prompt === prompt,
              ) ?? {
                prompt,
                replies: ["Here is the answer."],
              },
              settled: false,
            })
          }
        />
      )}
    </div>
  );
}
