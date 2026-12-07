"use client";

import { useState } from "react";
import { ThumbsDownIcon } from "lucide-react";
import { FeedbackDialog } from "@/components/assistant-ui/elements/feedback-dialog";
import { ghostButton } from "@/components/assistant-ui/elements/surfaces";
import { TypingIndicator } from "@/components/assistant-ui/elements/typing-indicator";
import { cn } from "@/lib/utils";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const WRITE_TENTHS = 14;

const REASONS = [
  "Not factual",
  "Didn't follow instructions",
  "Too long",
  "Unsafe",
] as const;

type Question = { prompt: string; reply: string };

const QUESTIONS: readonly Question[] = [
  {
    prompt: "Summarize this in one line",
    reply:
      "The report covers Q3 revenue, hiring, the new office in Lisbon, the pricing change in August, churn by segment, and next quarter's plan.",
  },
  {
    prompt: "When was the Eiffel Tower built?",
    reply: "The Eiffel Tower was finished in 1899 for the World's Fair.",
  },
];

const questionFor = (prompt: string): Question =>
  QUESTIONS.find((question) => question.prompt === prompt) ?? {
    prompt,
    reply: "Here is a short answer to that.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  writing: ["Writing", "The reply is on its way."],
  answered: ["Answered", "Mark the reply unhelpful to say what went wrong."],
  rating: [
    "Feedback",
    "Pick any reasons and add a note; all of it is optional.",
  ],
  sent: ["Sent", "The feedback went in and the form thanked you."],
  stopped: ["Stopped", "The reply was stopped before it arrived."],
} as const;

/** Get a reply that misses, mark it unhelpful, and say what went wrong. */
export function WiredFeedbackDialog() {
  const [run, setRun] = useState<{
    id: number;
    question: Question;
    rating: boolean;
    selected: readonly string[];
    note: string;
    sent: boolean;
    stopped: boolean;
  } | null>(null);
  const tick = useTicks(
    run !== null && !run.stopped,
    100,
    run?.id,
    WRITE_TENTHS,
  );
  const running = run !== null && !run.stopped && tick < WRITE_TENTHS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : running
        ? "writing"
        : run.sent
          ? "sent"
          : run.rating
            ? "rating"
            : "answered";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={QUESTIONS.map((question) => question.prompt)}
      placeholder="Or ask something else"
      hint="Both of these replies miss. Send one and tell the model why."
      prompt={run?.question.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          question: questionFor(prompt),
          rating: false,
          selected: [],
          note: "",
          sent: false,
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run &&
        (phase === "writing" ? (
          <TypingIndicator variant="bare" />
        ) : phase === "stopped" ? (
          <p className="text-muted-foreground text-sm">
            Stopped before a reply.
          </p>
        ) : (
          <>
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {run.question.reply}
            </p>
            <button
              type="button"
              aria-label="Mark response unhelpful"
              aria-pressed={run.rating}
              disabled={run.sent}
              onClick={() =>
                setRun(
                  (current) =>
                    current && { ...current, rating: !current.rating },
                )
              }
              className={cn(
                ghostButton,
                "size-7",
                run.rating && "bg-foreground/[0.06] text-foreground/90",
              )}
            >
              <ThumbsDownIcon className="size-3.5" />
            </button>
            {run.rating && (
              <FeedbackDialog
                reasons={REASONS}
                selected={run.selected}
                note={run.note}
                sent={run.sent}
                onToggleReason={(reason) =>
                  setRun(
                    (current) =>
                      current && {
                        ...current,
                        selected: current.selected.includes(reason)
                          ? current.selected.filter((item) => item !== reason)
                          : [...current.selected, reason],
                      },
                  )
                }
                onNoteChange={(value) =>
                  setRun((current) => current && { ...current, note: value })
                }
                onSubmit={() =>
                  setRun((current) => current && { ...current, sent: true })
                }
                className="fade-in slide-in-from-bottom-1 animate-in duration-300"
              />
            )}
          </>
        ))}
    </WiredThread>
  );
}
