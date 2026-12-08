"use client";

import { useState } from "react";
import { RefreshCwIcon } from "lucide-react";
import { MessageBranches } from "@/components/assistant-ui/elements/message-branches";
import { ghostButton } from "@/components/assistant-ui/elements/surfaces";
import { ThinkingIndicator } from "@/components/assistant-ui/elements/thinking-indicator";
import { cn } from "@/lib/utils";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const WRITE_TENTHS = 14;

/** A question and the answers each regenerate writes, in order. */
type Question = { prompt: string; answers: readonly string[] };

const QUESTIONS: readonly Question[] = [
  {
    prompt: "Name the new search feature",
    answers: [
      "Call it Recall. It is short and says what it does: finds what you saw before.",
      "Try Lookback. It reads as a verb and a noun, and nobody else in the space uses it.",
      "Go plain with History search. People will find it in the menu without guessing.",
    ],
  },
  {
    prompt: "Write a subject line for the launch email",
    answers: [
      "Your threads now remember where you left off",
      "Drafts that survive a reload, and four other fixes",
      "0.12 is out: per-thread drafts and faster tool calls",
    ],
  },
];

const questionFor = (prompt: string): Question =>
  QUESTIONS.find((question) => question.prompt === prompt) ?? {
    prompt,
    answers: [
      "Here is one way to answer that.",
      "Here is another take, a little shorter.",
      "And a third, as plain as it gets.",
    ],
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  writing: ["Writing", "A new answer is being written as its own branch."],
  single: ["Answered", "Regenerate to write another answer beside this one."],
  branched: ["Branches", "Earlier answers stay; the arrows step between them."],
  stopped: ["Stopped", "The new answer was stopped, so no branch was added."],
} as const;

/** Ask for a name or a line, regenerate a few times, and step back through the answers. */
export function WiredMessageBranches() {
  const [run, setRun] = useState<{
    id: number;
    question: Question;
    /** Branches written so far, counting the one being written. */
    made: number;
    index: number;
    /** Counts every write, so a retry after a stop starts from zero. */
    write: number;
    stopped: boolean;
  } | null>(null);
  const tick = useTicks(
    run !== null && !run.stopped,
    100,
    run && `${run.id}:${run.write}`,
    WRITE_TENTHS,
  );
  const running = run !== null && !run.stopped && tick < WRITE_TENTHS;
  const branches = run ? run.made - (running || run.stopped ? 1 : 0) : 0;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : running
        ? "writing"
        : branches > 1
          ? "branched"
          : "single";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={QUESTIONS.map((question) => question.prompt)}
      placeholder="Or ask something else"
      hint="Ask for something with more than one good answer, then regenerate."
      prompt={run?.question.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          question: questionFor(prompt),
          made: 1,
          index: 0,
          write: 0,
          stopped: false,
        })
      }
      onStop={() =>
        setRun(
          (current) =>
            current && {
              ...current,
              stopped: true,
              index: Math.max(current.made - 2, 0),
            },
        )
      }
    >
      {run &&
        (running ? (
          <ThinkingIndicator
            label={
              run.made === 1
                ? "Writing an answer"
                : `Writing answer ${run.made}`
            }
          />
        ) : branches === 0 ? (
          <p className="text-muted-foreground text-sm">
            Stopped before an answer.
          </p>
        ) : (
          <>
            <MessageBranches
              variants={run.question.answers.slice(0, branches)}
              index={run.index}
              onIndexChange={(index) =>
                setRun((current) => current && { ...current, index })
              }
            />
            {branches < run.question.answers.length && (
              <button
                type="button"
                aria-label="Regenerate response"
                onClick={() =>
                  setRun(
                    (current) =>
                      current && {
                        ...current,
                        made: branches + 1,
                        index: branches,
                        write: current.write + 1,
                        stopped: false,
                      },
                  )
                }
                className={cn(ghostButton, "size-7")}
              >
                <RefreshCwIcon className="size-3.5" />
              </button>
            )}
          </>
        ))}
    </WiredThread>
  );
}
