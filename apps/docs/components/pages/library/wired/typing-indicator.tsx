"use client";

import { useState } from "react";
import { TypingIndicator } from "@/components/assistant-ui/elements/typing-indicator";
import {
  WiredThread,
  useTicks,
  useWiredLook,
  useWiredStatus,
} from "./wired-thread";

const TYPING_TENTHS = 18;

type Question = { prompt: string; reply: string };

const QUESTIONS: readonly Question[] = [
  {
    prompt: "Has my order shipped?",
    reply:
      "Yes. Order 4821 left the warehouse this morning and should arrive Thursday.",
  },
  {
    prompt: "Can I change my plan?",
    reply:
      "You can. Go to Settings, then Billing, and pick a plan. The change starts on your next invoice.",
  },
  {
    prompt: "Do you ship to Canada?",
    reply: "We do. Delivery to Canada takes 5 to 8 business days.",
  },
];

const questionFor = (prompt: string): Question =>
  QUESTIONS.find((question) => question.prompt === prompt) ?? {
    prompt,
    reply: "Thanks for asking. Someone from the team will follow up today.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  typing: ["Typing", "The dots hold the reply's place while it is written."],
  done: ["Answered", "The dots give way to the reply."],
  stopped: ["Stopped", "The reply was stopped before it arrived."],
} as const;

/** Ask a support question and watch the dots hold the place of the reply. */
export function WiredTypingIndicator() {
  const look = useWiredLook();
  const [run, setRun] = useState<{
    id: number;
    question: Question;
    stopped: boolean;
  } | null>(null);
  const tick = useTicks(
    run !== null && !run.stopped,
    100,
    run?.id,
    TYPING_TENTHS,
  );
  const running = run !== null && !run.stopped && tick < TYPING_TENTHS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : running
        ? "typing"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={QUESTIONS.map((question) => question.prompt)}
      placeholder="Or ask something else"
      hint="Ask support a question and the dots show a reply is coming."
      prompt={run?.question.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          question: questionFor(prompt),
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run &&
        (phase === "typing" ? (
          <TypingIndicator variant={look === "bare" ? "bare" : "bubble"} />
        ) : phase === "stopped" ? (
          <p className="text-muted-foreground text-sm">
            Stopped before a reply.
          </p>
        ) : (
          <p className="fade-in animate-in text-sm leading-relaxed duration-500">
            {run.question.reply}
          </p>
        ))}
    </WiredThread>
  );
}
