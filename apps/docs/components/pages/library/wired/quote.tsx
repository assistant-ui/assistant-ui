"use client";

import { useState } from "react";
import { QuoteBlock } from "@/components/assistant-ui/elements/quote.aui";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const LOOK_TENTHS = 14;

/** A question about something said earlier, answered by quoting it back. */
type Lookup = {
  prompt: string;
  quote: string;
  reply: string;
};

const LOOKUPS: readonly Lookup[] = [
  {
    prompt: "When did I say the beta ships?",
    quote: "We ship the beta on March 14, once the security review signs off.",
    reply:
      "In your first message. The date hangs on the security review, so it can still move.",
  },
  {
    prompt: "What budget did we agree on?",
    quote: "Keep the launch under $12,000, ads included.",
    reply: "That was the cap you set on Monday. Ads count toward it.",
  },
  {
    prompt: "Who owns the migration?",
    quote: "Priya takes the database migration, Tom covers the rollback plan.",
    reply: "Priya owns it. Tom has the rollback plan if it goes wrong.",
  },
];

const lookupFor = (prompt: string): Lookup =>
  LOOKUPS.find((lookup) => lookup.prompt === prompt) ?? {
    prompt,
    quote: prompt,
    reply:
      "That is the only place it comes up: the message you just sent. Ask about something said earlier.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked about yet."],
  looking: ["Looking back", "The assistant searches the thread for the line."],
  found: ["Quoted", "The answer opens with the passage it is about."],
  stopped: ["Stopped", "The search was stopped before a line was found."],
} as const;

/** Ask about something said earlier and get the line quoted back above the answer. */
export function WiredQuote() {
  const [run, setRun] = useState<{
    id: number;
    lookup: Lookup;
    stopped: boolean;
  } | null>(null);
  const tick = useTicks(
    run !== null && !run.stopped,
    100,
    run?.id,
    LOOK_TENTHS,
  );
  const running = run !== null && !run.stopped && tick < LOOK_TENTHS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : running
        ? "looking"
        : "found";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={LOOKUPS.map((lookup) => lookup.prompt)}
      placeholder="Or ask about something else"
      hint="Ask about something said earlier and the answer quotes it back."
      prompt={run?.lookup.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          lookup: lookupFor(prompt),
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run &&
        (phase === "looking" ? (
          <p className="text-muted-foreground animate-pulse text-sm">
            Looking back through the thread
          </p>
        ) : phase === "stopped" ? (
          <p className="text-muted-foreground text-sm">
            Stopped before the line was found.
          </p>
        ) : (
          <div className="fade-in animate-in duration-500">
            <QuoteBlock text={run.lookup.quote} messageId={`user-${run.id}`} />
            <p className="text-sm leading-relaxed">{run.lookup.reply}</p>
          </div>
        ))}
    </WiredThread>
  );
}
