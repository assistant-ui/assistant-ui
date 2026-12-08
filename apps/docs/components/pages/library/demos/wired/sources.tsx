"use client";

import { useState } from "react";
import {
  Source,
  SourceIcon,
  SourceTitle,
  Sources,
} from "@/components/assistant-ui/elements/sources.aui";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

type Cited =
  | { kind: "url"; url: string; title: string }
  | { kind: "document"; title: string; mediaType: string };

type Question = {
  prompt: string;
  sources: readonly Cited[];
  reply: string;
};

const QUESTIONS: readonly Question[] = [
  {
    prompt: "Do I need an effect to sync a draft?",
    sources: [
      {
        kind: "url",
        url: "https://react.dev/learn/you-might-not-need-an-effect",
        title: "You Might Not Need an Effect",
      },
      {
        kind: "url",
        url: "https://github.com/assistant-ui/assistant-ui/issues/8046",
        title: "Composer carries into the next thread",
      },
    ],
    reply:
      "No. Derive the draft from the thread you are on, and save it when the thread changes.",
  },
  {
    prompt: "Which Node version is LTS?",
    sources: [
      {
        kind: "url",
        url: "https://nodejs.org/en/about/previous-releases",
        title: "Node.js releases",
      },
      {
        kind: "url",
        url: "https://github.com/nodejs/release",
        title: "nodejs/release",
      },
    ],
    reply:
      "Even-numbered majors become LTS in October of their release year. Check the schedule for the current one.",
  },
  {
    prompt: "What drove Q3 revenue?",
    sources: [
      {
        kind: "document",
        title: "Q3 report.pdf",
        mediaType: "application/pdf",
      },
      {
        kind: "document",
        title: "Board deck.pdf",
        mediaType: "application/pdf",
      },
    ],
    reply:
      "Renewals. They grew 18% while new sales stayed flat, per both documents.",
  },
];

const questionFor = (prompt: string): Question =>
  QUESTIONS.find((question) => question.prompt === prompt) ?? {
    prompt,
    sources: [
      {
        kind: "url",
        url: "https://www.assistant-ui.com/docs",
        title: "assistant-ui docs",
      },
    ],
    reply: "One page came up. The answer is drawn from it.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  searching: ["Searching", "Each source is listed as soon as it is read."],
  done: ["Answered", "The answer sits above the sources it came from."],
  stopped: ["Stopped", "The search was stopped, keeping what it had read."],
} as const;

/** Ask a question and watch the sources behind the answer come in. */
export function WiredSources() {
  const [run, setRun] = useState<{
    id: number;
    question: Question;
    stoppedAt: number | null;
  } | null>(null);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    600,
    run?.id,
    (run?.question.sources.length ?? 0) + 1,
  );
  const total = run?.question.sources.length ?? 0;
  const stopped = run !== null && run.stoppedAt !== null;
  const running = run !== null && !stopped && ticks <= total;
  const phase = !run
    ? "idle"
    : stopped
      ? "stopped"
      : running
        ? "searching"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);
  const shown = run?.question.sources.slice(0, run.stoppedAt ?? ticks) ?? [];

  return (
    <WiredThread
      starters={QUESTIONS.map((question) => question.prompt)}
      placeholder="Or ask something else"
      hint="Ask a question and the answer cites where it came from."
      prompt={run?.question.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          question: questionFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <p
            className={
              phase === "done"
                ? "fade-in animate-in text-sm leading-relaxed duration-500"
                : "text-muted-foreground text-sm"
            }
          >
            {phase === "done"
              ? run.question.reply
              : phase === "stopped"
                ? "Stopped before writing an answer."
                : `Reading ${Math.min(ticks + 1, total)} of ${total} sources`}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {shown.map((source) =>
              source.kind === "url" ? (
                <Source
                  key={source.url}
                  href={source.url}
                  className="fade-in animate-in duration-300"
                >
                  <SourceIcon url={source.url} />
                  <SourceTitle>{source.title}</SourceTitle>
                </Source>
              ) : (
                <Sources
                  key={source.title}
                  type="source"
                  sourceType="document"
                  id={source.title}
                  title={source.title}
                  mediaType={source.mediaType}
                  status={{ type: "complete" }}
                />
              ),
            )}
          </div>
        </>
      )}
    </WiredThread>
  );
}
