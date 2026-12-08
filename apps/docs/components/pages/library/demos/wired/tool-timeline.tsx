"use client";

import { useState } from "react";
import {
  FileSearchIcon,
  PenLineIcon,
  SearchIcon,
  TerminalIcon,
} from "lucide-react";
import {
  ToolTimeline,
  type TimelineStat,
  type TimelineStep,
} from "@/components/assistant-ui/elements/tool-timeline";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const STEP_MS = 1000;

type Change = {
  prompt: string;
  steps: readonly TimelineStep[];
  stats: TimelineStat[];
  reply: string;
};

const CHANGES: readonly Change[] = [
  {
    prompt: "Add draft restore to the composer",
    steps: [
      { verb: "Read", chip: "composer.tsx", icon: FileSearchIcon },
      { verb: "Edited", chip: "composer.tsx", icon: PenLineIcon },
      { verb: "Created", chip: "use-draft.ts", icon: PenLineIcon },
      { verb: "Ran", chip: "pnpm vitest composer", icon: TerminalIcon },
    ],
    stats: [
      { file: "composer.tsx", added: 14, removed: 3 },
      { file: "use-draft.ts", added: 42 },
    ],
    reply: "Drafts now restore per thread. The hook lives in use-draft.ts.",
  },
  {
    prompt: "Rename useThreadId to useThreadKey",
    steps: [
      { verb: "Searched", chip: "useThreadId", icon: SearchIcon },
      { verb: "Edited", chip: "thread.tsx", icon: PenLineIcon },
      { verb: "Edited", chip: "thread-list.tsx", icon: PenLineIcon },
      { verb: "Ran", chip: "tsc --noEmit", icon: TerminalIcon },
    ],
    stats: [
      { file: "thread.tsx", added: 4, removed: 4 },
      { file: "thread-list.tsx", added: 2, removed: 2 },
    ],
    reply: "Renamed in both files. The typecheck is clean.",
  },
  {
    prompt: "Why is the scroll test flaky?",
    steps: [
      { verb: "Read", chip: "viewport.test.tsx", icon: FileSearchIcon },
      {
        verb: "Ran",
        chip: "pnpm vitest viewport --repeat 20",
        icon: TerminalIcon,
      },
    ],
    stats: [],
    reply:
      "It fails 3 times in 20 because it asserts before the resize observer fires. Nothing was changed.",
  },
];

const changeFor = (prompt: string): Change =>
  CHANGES.find((change) => change.prompt === prompt) ?? {
    prompt,
    steps: [{ verb: "Searched", chip: prompt, icon: SearchIcon }],
    stats: [],
    reply: "Nothing in the repo needs to change for that.",
  };

const STATUS = {
  idle: ["Waiting", "No task has been given yet."],
  running: ["Working", "Each step joins the timeline as the agent takes it."],
  done: [
    "Done",
    "The timeline folds into one line with the step and file count.",
  ],
  stopped: [
    "Stopped",
    "The run was stopped, so only the steps so far are listed.",
  ],
} as const;

/** Give the agent a code change and watch each read, edit and run join the timeline. */
export function WiredToolTimeline() {
  const [run, setRun] = useState<{
    id: number;
    change: Change;
    /** Set once the reader opens or closes the timeline. */
    open: boolean | null;
    stoppedAt: number | null;
  } | null>(null);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    STEP_MS,
    run?.id,
    run?.change.steps.length ?? 0,
  );
  const total = run?.change.steps.length ?? 0;
  const stopped = run !== null && run.stoppedAt !== null;
  const streaming = run !== null && !stopped && ticks < total;
  const shown = Math.min(run?.stoppedAt ?? ticks + 1, total);
  const phase = !run
    ? "idle"
    : stopped
      ? "stopped"
      : streaming
        ? "running"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  const files = stopped ? 0 : (run?.change.stats.length ?? 0);

  return (
    <WiredThread
      starters={CHANGES.map((change) => change.prompt)}
      placeholder="Or ask for another change"
      hint="Ask for a code change and the steps collect in one timeline."
      prompt={run?.change.prompt ?? null}
      running={streaming}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          change: changeFor(prompt),
          open: null,
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks + 1 })
      }
    >
      {run && (
        <>
          <ToolTimeline
            steps={run.change.steps}
            visibleSteps={shown}
            streaming={streaming}
            open={run.open ?? streaming}
            onOpenChange={(open) =>
              setRun((current) => current && { ...current, open })
            }
            restingLabel={`${shown} ${shown === 1 ? "step" : "steps"} · ${files === 0 ? "no files" : files === 1 ? "1 file" : `${files} files`} changed`}
            activeLabel={`Working for ${ticks + 1}s`}
            stats={stopped ? [] : run.change.stats}
          />
          {!streaming && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {stopped ? "Stopped partway through." : run.change.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
