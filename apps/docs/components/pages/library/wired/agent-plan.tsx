"use client";

import { useState } from "react";
import {
  AgentPlan,
  type AgentPlanStep,
} from "@/components/assistant-ui/elements/agent-plan";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const STEP_MS = 1400;

type Plan = {
  prompt: string;
  title: string;
  steps: readonly (string | AgentPlanStep)[];
  reply: string;
};

const PLANS: readonly Plan[] = [
  {
    prompt: "Add dark mode to settings",
    title: "Dark mode",
    steps: [
      {
        label: "Read the theme provider",
        description: "Find where the colors are set today.",
      },
      {
        label: "Add a theme switch to settings",
        description: "Light, dark, and follow the system.",
      },
      { label: "Save the choice per user" },
      { label: "Check contrast on every page" },
    ],
    reply: "Dark mode is in. The switch lives under Settings, Appearance.",
  },
  {
    prompt: "Move the API client to v2",
    title: "API v2",
    steps: [
      "List every v1 call",
      "Swap the client for v2",
      "Update the response types",
      "Run the integration tests",
      "Remove the v1 client",
    ],
    reply: "All 14 calls use v2 now and the integration tests pass.",
  },
  {
    prompt: "Fix the flaky login test",
    title: "Flaky login test",
    steps: [
      {
        label: "Run the test 50 times",
        description: "It failed 6 of 50 runs.",
      },
      "Find the race",
      "Wait for the session cookie",
      "Run it 50 more times",
    ],
    reply:
      "The test waited on a timer instead of the cookie. It passed 50 of 50 runs after the fix.",
  },
];

const planFor = (prompt: string): Plan =>
  PLANS.find((plan) => plan.prompt === prompt) ?? {
    prompt,
    title: "Plan",
    steps: ["Read the relevant files", "Make the change", "Check the result"],
    reply: "Done. Every step is checked off.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been planned yet."],
  running: [
    "Working",
    "The plan checks off each step as the agent finishes it.",
  ],
  done: ["Done", "Every step is checked off and the agent reports back."],
  stopped: ["Stopped", "The plan holds at the step the agent was on."],
} as const;

/** Ask for a change, watch the agent plan it and work through the steps one by one. */
export function WiredAgentPlan() {
  const [run, setRun] = useState<{
    id: number;
    plan: Plan;
    /** How many steps were done when it was stopped. */
    stoppedAt: number | null;
  } | null>(null);
  const total = run?.plan.steps.length ?? 0;
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    STEP_MS,
    run?.id,
    total,
  );
  const stopped = run !== null && run.stoppedAt !== null;
  const running = run !== null && !stopped && ticks < total;
  const phase = !run
    ? "idle"
    : stopped
      ? "stopped"
      : running
        ? "running"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={PLANS.map((plan) => plan.prompt)}
      placeholder="Or ask for another change"
      hint="Ask for a change and the agent plans it before it starts."
      prompt={run?.plan.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          plan: planFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <AgentPlan
            title={run.plan.title}
            steps={run.plan.steps}
            activeIndex={Math.min(run.stoppedAt ?? ticks, total)}
          />
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {stopped
                ? `Stopped with ${run.stoppedAt} of ${total} steps done.`
                : run.plan.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
