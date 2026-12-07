"use client";

import { useState } from "react";
import {
  CheckIcon,
  CopyIcon,
  RefreshCwIcon,
  ThumbsDownIcon,
  ThumbsUpIcon,
} from "lucide-react";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

type Answer = { prompt: string; takes: readonly string[] };

const ANSWERS: readonly Answer[] = [
  {
    prompt: "Write a subject line for the launch email",
    takes: [
      "Ledgerly is live: your budget, sorted in a minute",
      "Meet Ledgerly, the budget app that does the math",
    ],
  },
  {
    prompt: "Give me a name for the standup bot",
    takes: ["Roll Call", "Daybreak", "Pulse"],
  },
];

const answerFor = (prompt: string): Answer =>
  ANSWERS.find((answer) => answer.prompt === prompt) ?? {
    prompt,
    takes: [`Here is one take on "${prompt}".`, "And here is another."],
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  writing: ["Writing", "The actions wait until the answer is finished."],
  done: ["Answered", "Hover or focus an action to see what it does."],
  stopped: ["Stopped", "The answer was stopped; try again from the actions."],
} as const;

const RUN_TENTHS = 12;

/** Ask for a line of copy, then copy it, rate it or try again from the row of actions under it. */
export function WiredTooltipIconButton() {
  const [run, setRun] = useState<{
    id: number;
    answer: Answer;
    take: number;
    stopped: boolean;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [rating, setRating] = useState<"up" | "down" | null>(null);
  const tick = useTicks(run !== null && !run.stopped, 100, run?.id, RUN_TENTHS);
  const running = run !== null && !run.stopped && tick < RUN_TENTHS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : running
        ? "writing"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);
  const text = run ? run.answer.takes[run.take % run.answer.takes.length]! : "";
  const start = (answer: Answer, take: number) => {
    setCopied(false);
    setRating(null);
    setRun({ id: (run?.id ?? 0) + 1, answer, take, stopped: false });
  };

  return (
    <WiredThread
      starters={ANSWERS.map((answer) => answer.prompt)}
      placeholder="Or ask for something else"
      hint="Ask for a line of copy. Its actions sit under the answer."
      prompt={run?.answer.prompt ?? null}
      running={running}
      onSend={(prompt) => start(answerFor(prompt), 0)}
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run && (
        <>
          <p
            className={
              running
                ? "text-muted-foreground animate-pulse text-sm"
                : "text-sm leading-relaxed"
            }
          >
            {running ? "Writing" : run.stopped ? "Stopped." : text}
          </p>
          {!running && (
            <div className="text-muted-foreground -ms-1 flex items-center gap-1">
              {!run.stopped && (
                <>
                  <TooltipIconButton
                    tooltip={copied ? "Copied" : "Copy"}
                    onClick={() => {
                      void navigator.clipboard?.writeText(text);
                      setCopied(true);
                    }}
                  >
                    {copied ? <CheckIcon /> : <CopyIcon />}
                  </TooltipIconButton>
                  <TooltipIconButton
                    tooltip="Good answer"
                    aria-pressed={rating === "up"}
                    onClick={() => setRating(rating === "up" ? null : "up")}
                  >
                    <ThumbsUpIcon
                      className={rating === "up" ? "fill-current" : ""}
                    />
                  </TooltipIconButton>
                  <TooltipIconButton
                    tooltip="Bad answer"
                    aria-pressed={rating === "down"}
                    onClick={() => setRating(rating === "down" ? null : "down")}
                  >
                    <ThumbsDownIcon
                      className={rating === "down" ? "fill-current" : ""}
                    />
                  </TooltipIconButton>
                </>
              )}
              <TooltipIconButton
                tooltip="Try again"
                onClick={() => start(run.answer, run.take + 1)}
              >
                <RefreshCwIcon />
              </TooltipIconButton>
            </div>
          )}
        </>
      )}
    </WiredThread>
  );
}
