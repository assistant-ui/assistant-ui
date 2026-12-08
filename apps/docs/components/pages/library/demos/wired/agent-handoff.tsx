"use client";

import { useState } from "react";
import { AgentHandoff } from "@/components/assistant-ui/elements/agent-handoff";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const TICK_MS = 100;
const SETTLE_TICKS = 20;

type Handoff = {
  prompt: string;
  from: string;
  to: string;
  reason: string;
  carried: readonly string[];
  reply: string;
};

const HANDOFFS: readonly Handoff[] = [
  {
    prompt: "I was charged twice this month",
    from: "Support",
    to: "Billing",
    reason: "Refunds need the billing agent, which can see payments.",
    carried: [
      "Two charges for the Pro plan on Nov 28",
      "Paid by card, not invoice",
    ],
    reply:
      "I see two charges of $20 on Nov 28. I refunded the second one, and it lands in 3 to 5 days.",
  },
  {
    prompt: "Write a query for weekly signups",
    from: "Assistant",
    to: "Data analyst",
    reason:
      "The data analyst knows the warehouse tables and can run the query.",
    carried: ["Signups per week", "Since the start of the year"],
    reply:
      "Signups grew from 410 to 1,260 a week this year. The query is saved as weekly_signups.",
  },
  {
    prompt: "My deploy keeps failing",
    from: "Support",
    to: "Platform",
    reason: "Platform can read the build logs, which support cannot.",
    carried: ["Project web-app", "Failing since this morning"],
    reply:
      "The build runs out of memory since this morning's upgrade. I raised the limit to 4 GB and redeployed.",
  },
];

const handoffFor = (prompt: string): Handoff =>
  HANDOFFS.find((handoff) => handoff.prompt === prompt) ?? {
    prompt,
    from: "Assistant",
    to: "Specialist",
    reason: "This needs an agent with the right tools for it.",
    carried: [prompt],
    reply: "Specialist here. I've picked this up from where it was left.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been handed off yet."],
  handing: [
    "Handing off",
    "The request moves to the agent that can do it, with what it needs.",
  ],
  settled: ["Handed off", "The new agent has the thread and answers."],
  stopped: [
    "Stopped",
    "The handoff was stopped before the new agent took over.",
  ],
} as const;

/** Ask for something the first agent cannot do and watch it hand you to one that can. */
export function WiredAgentHandoff() {
  const [run, setRun] = useState<{
    id: number;
    handoff: Handoff;
    stopped: boolean;
  } | null>(null);
  const ticks = useTicks(
    run !== null && !run.stopped,
    TICK_MS,
    run?.id,
    SETTLE_TICKS,
  );
  const running = run !== null && !run.stopped && ticks < SETTLE_TICKS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : running
        ? "handing"
        : "settled";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={HANDOFFS.map((handoff) => handoff.prompt)}
      placeholder="Or ask for something else"
      hint="Ask for something only a specialist agent can do."
      prompt={run?.handoff.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          handoff: handoffFor(prompt),
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run && (
        <>
          <AgentHandoff
            from={run.handoff.from}
            to={run.handoff.to}
            reason={run.handoff.reason}
            carried={run.handoff.carried}
            settled={phase === "settled"}
          />
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {run.stopped
                ? `Stopped. You are still talking to ${run.handoff.from}.`
                : run.handoff.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
