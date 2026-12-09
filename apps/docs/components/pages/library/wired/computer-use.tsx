"use client";

import { useState } from "react";
import {
  ComputerUse,
  type ComputerStep,
} from "@/components/assistant-ui/elements/computer-use";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const STEP_MS = 1300;

type Errand = {
  prompt: string;
  url: string;
  steps: readonly ComputerStep[];
  reply: string;
};

const ERRANDS: readonly Errand[] = [
  {
    prompt: "Find the draft restore issue",
    url: "github.com/assistant-ui/assistant-ui/issues",
    steps: [
      { id: "1", action: "click", target: "Issues tab", x: 22, y: 18 },
      { id: "2", action: "type", target: '"draft restore"', x: 48, y: 32 },
      { id: "3", action: "click", target: "First result", x: 34, y: 58 },
      { id: "4", action: "scroll", target: "to the repro steps", x: 62, y: 78 },
    ],
    reply:
      "It is #2143, still open. The repro is switching threads with text in the composer.",
  },
  {
    prompt: "Download last month's invoice",
    url: "dashboard.stripe.com/settings/billing",
    steps: [
      { id: "1", action: "click", target: "Invoices", x: 18, y: 26 },
      { id: "2", action: "click", target: "November 2026", x: 40, y: 48 },
      { id: "3", action: "click", target: "Download PDF", x: 76, y: 22 },
    ],
    reply: "Saved Invoice-2026-11.pdf to Downloads. The total was $1,240.",
  },
  {
    prompt: "Turn on dark mode in Linear",
    url: "linear.app/acme/settings/account/preferences",
    steps: [
      { id: "1", action: "click", target: "Interface theme", x: 30, y: 40 },
      { id: "2", action: "click", target: "Dark", x: 58, y: 56 },
    ],
    reply: "Linear is on the dark theme now.",
  },
];

const errandFor = (prompt: string): Errand =>
  ERRANDS.find((errand) => errand.prompt === prompt) ?? {
    prompt,
    url: "google.com",
    steps: [
      { id: "1", action: "click", target: "Search box", x: 50, y: 36 },
      { id: "2", action: "type", target: `"${prompt}"`, x: 50, y: 36 },
      { id: "3", action: "click", target: "First result", x: 30, y: 62 },
    ],
    reply:
      "Opened the first result. It answers the question in its first paragraph.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked for yet."],
  running: [
    "Working",
    "The cursor moves through the page one action at a time.",
  ],
  done: ["Done", "Every action ran. The last one stays on screen."],
  stopped: ["Stopped", "The agent stopped on the action it was taking."],
} as const;

/** Send the agent on an errand in a browser and watch each click and keystroke land. */
export function WiredComputerUse() {
  const [run, setRun] = useState<{
    id: number;
    errand: Errand;
    stoppedAt: number | null;
  } | null>(null);
  const total = run?.errand.steps.length ?? 0;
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
      starters={ERRANDS.map((errand) => errand.prompt)}
      placeholder="Or ask it to look something up"
      hint="Send the agent on an errand in a browser."
      prompt={run?.errand.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          errand: errandFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <ComputerUse
            url={run.errand.url}
            steps={run.errand.steps}
            activeIndex={Math.min(run.stoppedAt ?? ticks, total - 1)}
            className="w-full"
          >
            <div className="flex flex-col gap-2 p-4" aria-hidden>
              <span className="bg-foreground/[0.07] h-3 w-28 rounded" />
              <span className="bg-foreground/[0.05] h-2.5 w-full rounded" />
              <span className="bg-foreground/[0.05] h-2.5 w-4/5 rounded" />
              <span className="bg-foreground/[0.05] h-2.5 w-2/3 rounded" />
              <span className="bg-foreground/[0.07] mt-2 h-3 w-20 rounded" />
              <span className="bg-foreground/[0.05] h-2.5 w-3/4 rounded" />
            </div>
          </ComputerUse>
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {stopped ? "Stopped partway through." : run.errand.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
