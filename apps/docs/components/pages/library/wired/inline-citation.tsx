"use client";

import { Fragment, useState } from "react";
import {
  Citation,
  InlineCitation,
  type Source,
} from "@/components/assistant-ui/elements/inline-citation";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const READ_TENTHS = 16;

/** A run of answer text, with the source it rests on if it has one. */
type Segment = { text: string; source?: Source };

type Answer = { prompt: string; segments: readonly Segment[] };

const ANSWERS: readonly Answer[] = [
  {
    prompt: "How do optimistic updates work?",
    segments: [
      {
        text: "The runtime applies your edit right away and reconciles it once the server confirms the write",
        source: {
          domain: "assistant-ui.com",
          title: "Optimistic updates in the runtime",
          snippet:
            "The runtime applies local edits immediately and reconciles them once the server acknowledges the write.",
        },
      },
      {
        text: ". Every subscriber reads the same snapshot of the store",
        source: {
          domain: "react.dev",
          title: "useSyncExternalStore reference",
          snippet:
            "Subscribes a component to an external store, re-rendering on every store change with a consistent snapshot.",
        },
      },
      { text: ", so no extra pass is needed." },
    ],
  },
  {
    prompt: "When was the Fetch API standardized?",
    segments: [
      {
        text: "Fetch is a WHATWG living standard rather than a versioned spec",
        source: {
          domain: "fetch.spec.whatwg.org",
          title: "Fetch Standard",
          snippet:
            "The Fetch standard defines requests, responses, and the process that binds them: fetching.",
        },
      },
      {
        text: ". Node shipped it without a flag in version 18",
        source: {
          domain: "nodejs.org",
          title: "Node.js 18 is now available",
          snippet:
            "Node.js 18 enables the experimental global fetch API by default.",
          publishedAt: "2022-04-19",
        },
      },
      { text: "." },
    ],
  },
];

const answerFor = (prompt: string): Answer =>
  ANSWERS.find((answer) => answer.prompt === prompt) ?? {
    prompt,
    segments: [
      {
        text: "I found no source that covers this, so there is nothing to cite.",
      },
    ],
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  reading: ["Reading", "The sources are read before the answer is written."],
  cited: [
    "Cited",
    "Each claim carries a number. Hover or focus it for the source.",
  ],
  uncited: [
    "No sources",
    "Nothing backed the answer, so it carries no citations.",
  ],
  stopped: ["Stopped", "The answer was stopped before it was written."],
} as const;

/** Ask a factual question and read an answer whose claims point at their sources. */
export function WiredInlineCitation() {
  const [run, setRun] = useState<{
    id: number;
    answer: Answer;
    openIndex: number | null;
    stopped: boolean;
  } | null>(null);
  const tick = useTicks(
    run !== null && !run.stopped,
    100,
    run?.id,
    READ_TENTHS,
  );
  const reading = run !== null && !run.stopped && tick < READ_TENTHS;
  const sources =
    run?.answer.segments.flatMap((segment) =>
      segment.source ? [segment.source] : [],
    ) ?? [];
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : reading
        ? "reading"
        : sources.length > 0
          ? "cited"
          : "uncited";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={ANSWERS.map((answer) => answer.prompt)}
      placeholder="Or ask something else"
      hint="Ask a factual question and each claim cites its source."
      prompt={run?.answer.prompt ?? null}
      running={reading}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          answer: answerFor(prompt),
          openIndex: null,
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run &&
        (phase === "reading" ? (
          <p className="text-muted-foreground text-sm">Reading sources</p>
        ) : phase === "stopped" ? (
          <p className="text-muted-foreground text-sm">
            Stopped before the answer was written.
          </p>
        ) : (
          <InlineCitation className="fade-in animate-in duration-500">
            {run.answer.segments.map((segment, at, segments) => {
              const source = segment.source;
              const own = segments
                .slice(0, at)
                .filter((earlier) => earlier.source).length;
              return (
                <Fragment key={segment.text}>
                  {segment.text}
                  {source && (
                    <Citation
                      index={own}
                      source={source}
                      open={run.openIndex === own}
                      onOpenChange={(open) =>
                        setRun(
                          (current) =>
                            current && {
                              ...current,
                              openIndex: open ? own : null,
                            },
                        )
                      }
                    />
                  )}
                </Fragment>
              );
            })}
          </InlineCitation>
        ))}
    </WiredThread>
  );
}
