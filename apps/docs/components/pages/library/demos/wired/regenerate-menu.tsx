"use client";

import { useState } from "react";
import {
  RegenerateMenu,
  type RegenerateOption,
} from "@/components/assistant-ui/elements/regenerate-menu";
import { ThinkingIndicator } from "@/components/assistant-ui/elements/thinking-indicator";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const WRITE_TENTHS = 14;

const OPTIONS: readonly RegenerateOption[] = [
  { id: "opus", label: "Try again with Opus 5", detail: "slower" },
  { id: "sonnet", label: "Try again with Sonnet 5", detail: "balanced" },
  { id: "haiku", label: "Try again with Haiku 4.5", detail: "fastest" },
];

const MODEL_NAMES: Record<string, string> = {
  opus: "Opus 5",
  sonnet: "Sonnet 5",
  haiku: "Haiku 4.5",
};

/** A question and how each model answers it. */
type Question = { prompt: string; replies: Record<string, string> };

const QUESTIONS: readonly Question[] = [
  {
    prompt: "Why is the build slow?",
    replies: {
      sonnet:
        "Type checking takes 41 of the 58 seconds. Turning on incremental builds should halve it.",
      opus: "Type checking takes 41 of the 58 seconds, mostly in the generated API types. Incremental builds would halve it, and splitting the generated file into its own project would cut another 10 seconds.",
      haiku: "Type checking. Turn on incremental builds.",
    },
  },
  {
    prompt: "Should we cache the search results?",
    replies: {
      sonnet:
        "Yes, for 60 seconds. Most searches repeat within a minute and the index only changes on deploy.",
      opus: "Yes. Most searches repeat within a minute, and the index only changes on deploy, so a 60 second cache is safe. Key it by the query and the index version so a deploy clears it.",
      haiku: "Yes, for about a minute.",
    },
  },
];

const questionFor = (prompt: string): Question =>
  QUESTIONS.find((question) => question.prompt === prompt) ?? {
    prompt,
    replies: {
      sonnet: "Here is a balanced answer to that.",
      opus: "Here is a longer, more careful answer to that, with the reasoning spelled out.",
      haiku: "Short answer: yes.",
    },
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  writing: ["Writing", "The reply is being written by the model you picked."],
  answered: ["Answered", "Open the menu to try again with another model."],
  open: ["Menu open", "Each model says how it trades speed for depth."],
  stopped: ["Stopped", "The new reply was stopped; the last one stays."],
} as const;

/** Get a reply, then try it again with a slower or faster model from the menu. */
export function WiredRegenerateMenu() {
  const [run, setRun] = useState<{
    id: number;
    question: Question;
    /** The model writing now, and the one whose reply shows until it is done. */
    model: string;
    previous: string | null;
    write: number;
    open: boolean;
    stopped: boolean;
  } | null>(null);
  const tick = useTicks(
    run !== null && !run.stopped,
    100,
    run && `${run.id}:${run.write}`,
    WRITE_TENTHS,
  );
  const running = run !== null && !run.stopped && tick < WRITE_TENTHS;
  const shown = !run ? null : running || run.stopped ? run.previous : run.model;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : running
        ? "writing"
        : run.open
          ? "open"
          : "answered";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={QUESTIONS.map((question) => question.prompt)}
      placeholder="Or ask something else"
      hint="Ask something, then try the reply again with a different model."
      prompt={run?.question.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          question: questionFor(prompt),
          model: "sonnet",
          previous: null,
          write: 0,
          open: false,
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run && (
        <>
          {running && (
            <ThinkingIndicator
              label={`Writing with ${MODEL_NAMES[run.model] ?? run.model}`}
            />
          )}
          {shown !== null && (
            <p
              key={shown}
              className="fade-in animate-in text-sm leading-relaxed duration-500"
            >
              {run.question.replies[shown]}
            </p>
          )}
          {shown === null && run.stopped && (
            <p className="text-muted-foreground text-sm">
              Stopped before a reply.
            </p>
          )}
          {!running && shown !== null && (
            <RegenerateMenu
              options={OPTIONS}
              open={run.open}
              currentId={shown}
              onOpenChange={(open) =>
                setRun((current) => current && { ...current, open })
              }
              onPick={(model) =>
                setRun(
                  (current) =>
                    current && {
                      ...current,
                      model,
                      previous: shown,
                      write: current.write + 1,
                      open: false,
                      stopped: false,
                    },
                )
              }
            />
          )}
        </>
      )}
    </WiredThread>
  );
}
