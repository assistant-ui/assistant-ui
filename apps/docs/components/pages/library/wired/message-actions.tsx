"use client";

import { useEffect, useState } from "react";
import {
  MessageActions,
  type Reaction,
} from "@/components/assistant-ui/elements/message-actions";
import { ThinkingIndicator } from "@/components/assistant-ui/elements/thinking-indicator";
import { cn } from "@/lib/utils";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const WRITE_TENTHS = 14;

/** A question and the replies each regenerate cycles through. */
type Question = { prompt: string; replies: readonly string[] };

const QUESTIONS: readonly Question[] = [
  {
    prompt: "Summarize the standup notes",
    replies: [
      "Priya shipped the export fix. Tom is blocked on the staging database. Release moves to Thursday.",
      "Export fix is out, staging is down for Tom, and the release slips two days to Thursday.",
    ],
  },
  {
    prompt: "Draft a reply to the customer",
    replies: [
      "Thanks for flagging this. The fix ships Thursday, and I'll email you the moment it's live.",
      "Sorry for the trouble. We found the cause and the fix goes out Thursday. I'll confirm when it does.",
    ],
  },
];

const questionFor = (prompt: string): Question =>
  QUESTIONS.find((question) => question.prompt === prompt) ?? {
    prompt,
    replies: [
      "Here is a short answer to that.",
      "Here is the same answer, put another way.",
    ],
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  writing: ["Writing", "The actions wait until there is a reply to act on."],
  regenerating: ["Regenerating", "The reply is being written again."],
  copied: ["Copied", "The reply is on the clipboard and the icon says so."],
  up: ["Helpful", "The thumbs up stays pressed until it is clicked again."],
  down: [
    "Unhelpful",
    "The thumbs down stays pressed until it is clicked again.",
  ],
  more: ["More", "The last button opens the app's own menu of actions."],
  answered: ["Answered", "Copy, rate, regenerate, or open more actions."],
  stopped: ["Stopped", "Writing was stopped, so the reply stayed as it was."],
} as const;

/** Get a reply, then copy it, rate it, and regenerate it from the row below. */
export function WiredMessageActions() {
  const [run, setRun] = useState<{
    id: number;
    question: Question;
    /** Counts every write, so a retry after a stop starts from zero. */
    write: number;
    /** The reply being written, and the one on show until it is done. */
    target: number;
    previous: number;
    reaction: Reaction;
    more: boolean;
    stopped: boolean;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const tick = useTicks(
    run !== null && !run.stopped,
    100,
    run && `${run.id}:${run.write}`,
    WRITE_TENTHS,
  );
  const running = run !== null && !run.stopped && tick < WRITE_TENTHS;
  const replyAt = (version: number) =>
    run?.question.replies[version % run.question.replies.length] ?? "";
  const shown = !run ? -1 : running || run.stopped ? run.previous : run.target;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : running
        ? shown < 0
          ? "writing"
          : "regenerating"
        : copied
          ? "copied"
          : run.more
            ? "more"
            : (run.reaction ?? "answered");
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  useEffect(() => {
    if (!copied) return undefined;
    const id = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(id);
  }, [copied]);

  return (
    <WiredThread
      starters={QUESTIONS.map((question) => question.prompt)}
      placeholder="Or ask something else"
      hint="Ask for something, then use the actions under the reply."
      prompt={run?.question.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          question: questionFor(prompt),
          write: 0,
          target: 0,
          previous: -1,
          reaction: null,
          more: false,
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run &&
        (shown < 0 ? (
          run.stopped ? (
            <p className="text-muted-foreground text-sm">
              Stopped before a reply.
            </p>
          ) : (
            <ThinkingIndicator label="Writing" />
          )
        ) : (
          <>
            <p
              className={cn(
                "fade-in animate-in text-sm leading-relaxed transition-opacity duration-500",
                running && "opacity-50",
              )}
            >
              {replyAt(shown)}
            </p>
            <MessageActions
              copied={copied}
              reaction={run.reaction}
              regenerating={running}
              onCopy={() => {
                void navigator.clipboard
                  ?.writeText(replyAt(shown))
                  .catch(() => undefined);
                setCopied(true);
              }}
              onReactionChange={(reaction) =>
                setRun(
                  (current) => current && { ...current, reaction, more: false },
                )
              }
              onRegenerate={() =>
                setRun(
                  (current) =>
                    current && {
                      ...current,
                      write: current.write + 1,
                      target: shown + 1,
                      previous: shown,
                      reaction: null,
                      more: false,
                      stopped: false,
                    },
                )
              }
              onMore={() =>
                setRun((current) => current && { ...current, more: true })
              }
            />
          </>
        ))}
    </WiredThread>
  );
}
