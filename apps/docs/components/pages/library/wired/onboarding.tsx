"use client";

import { useState } from "react";
import {
  Onboarding,
  type OnboardingStep,
} from "@/components/assistant-ui/elements/onboarding";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const REPLY_TENTHS = 18;

const STEPS: readonly OnboardingStep[] = [
  {
    title: "Ask about your own code",
    body: "It reads the repo you point it at, so questions can be specific rather than general.",
    example: "Why does the composer re-render on every keystroke?",
  },
  {
    title: "Let it do the work",
    body: "It can edit files and run your test command, and it shows you the diff before anything lands.",
    example: "Fix the failing converter test and add a regression case.",
  },
  {
    title: "Keep it honest",
    body: "Every tool call is visible, and anything with side effects waits for you to approve it.",
    example: "Run the full suite and summarize what broke.",
  },
];

/** The answer to each step's example, sent when the tour ends on that step. */
const REPLIES: readonly string[] = [
  "It re-renders because the draft lives in the thread store. Moving it to local state stops 40 renders per word.",
  "The converter test is fixed and has a regression case for parts with no text. The diff is 14 lines.",
  "412 tests ran and 3 failed, all in upload.test.ts, all timing out on the same mock server.",
];

const STATUS = {
  idle: ["Waiting", "Nobody has asked to be shown around yet."],
  touring: [
    "Touring",
    "Each step shows one thing it can do and an example to try.",
  ],
  running: ["Running", "The tour ended and its last example was sent."],
  done: ["Done", "The example got its answer and the tour is over."],
  skipped: ["Skipped", "The tour was skipped and the chat is clear."],
  stopped: ["Stopped", "The reply was stopped before it finished."],
} as const;

/** Ask to be shown around, step through the tour, and send the example it ends on. */
export function WiredOnboarding() {
  const [run, setRun] = useState<{
    id: number;
    prompt: string;
    index: number;
    ended: "started" | "skipped" | null;
    stopped: boolean;
  } | null>(null);
  const started = run?.ended === "started";
  const ticks = useTicks(
    started && !run?.stopped,
    100,
    `${run?.id}-${run?.ended}`,
    REPLY_TENTHS,
  );
  const running = started && !run?.stopped && ticks < REPLY_TENTHS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : run.ended === "skipped"
        ? "skipped"
        : !started
          ? "touring"
          : running
            ? "running"
            : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);
  const update = (patch: Partial<NonNullable<typeof run>>) =>
    setRun((current) => current && { ...current, ...patch });

  return (
    <WiredThread
      starters={["Show me around", "I'm new, where do I start?"]}
      placeholder="Or ask anything"
      hint="Ask to be shown around and the tour answers."
      prompt={
        run && started
          ? (STEPS[run.index]?.example ?? run.prompt)
          : (run?.prompt ?? null)
      }
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          prompt,
          index: 0,
          ended: null,
          stopped: false,
        })
      }
      onStop={() => update({ stopped: true })}
    >
      {run &&
        (phase === "touring" ? (
          <Onboarding
            steps={STEPS}
            index={run.index}
            onNext={() =>
              run.index >= STEPS.length - 1
                ? update({ ended: "started" })
                : update({ index: run.index + 1 })
            }
            onSkip={() => update({ ended: "skipped" })}
            className="fade-in slide-in-from-bottom-1 animate-in duration-500"
          />
        ) : phase === "skipped" ? (
          <p className="text-muted-foreground text-sm">
            Skipped the tour. Ask anything.
          </p>
        ) : phase === "running" ? (
          <p className="text-muted-foreground text-sm">Working on it</p>
        ) : phase === "stopped" ? (
          <p className="text-muted-foreground text-sm">
            Stopped before it finished.
          </p>
        ) : (
          <p className="fade-in animate-in text-sm leading-relaxed duration-500">
            {REPLIES[run.index]}
          </p>
        ))}
    </WiredThread>
  );
}
