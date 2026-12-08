"use client";

import { useState } from "react";
import { inkButton } from "@/components/assistant-ui/elements/surfaces";
import { TaskCard } from "@/components/assistant-ui/elements/task-card";
import {
  formatSeconds,
  useElapsed,
  useStoryPhases,
} from "@/components/demo/hooks/use-demo";
import { cn } from "@/lib/utils";

const noop = () => {};

const PHASES = [4200, 3000] as const;

const TRANSCRIPT = [
  "Read the runtime entry point.",
  "Checked the thread lifecycle.",
  "Prepared the findings.",
];

const BASE = {
  label: "Review the runtime",
  meta: "research",
};

export function TaskCardLive() {
  const [open, setOpen] = useState(false);
  const { phase, running } = useStoryPhases(PHASES);
  const done = phase === 1;
  const elapsed = useElapsed(running && !done);

  return (
    <TaskCard
      {...BASE}
      state={done ? "done" : "working"}
      elapsed={formatSeconds(elapsed)}
      result={done ? "Found the relevant runtime path." : undefined}
      open={open}
      onOpenChange={setOpen}
    >
      {TRANSCRIPT.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </TaskCard>
  );
}

export function TaskCardWorking() {
  return <TaskCard {...BASE} state="working" elapsed="0:18" />;
}

export function TaskCardWaiting() {
  return (
    <TaskCard
      label="Deploy the docs preview"
      meta="deploy"
      state="waiting"
      elapsed="1:04"
      actions={
        <div className="flex items-center justify-between gap-3 text-xs">
          <span className="text-muted-foreground">
            Needs approval to push to the preview branch.
          </span>
          <button
            type="button"
            onClick={noop}
            className={cn(
              inkButton,
              "flex h-7 shrink-0 items-center rounded-full px-3 font-medium",
            )}
          >
            Approve
          </button>
        </div>
      }
    />
  );
}

export function TaskCardDone() {
  return (
    <TaskCard
      {...BASE}
      state="done"
      elapsed="0:42"
      result="Found the relevant runtime path in packages/react/src/runtime."
      open
    >
      {TRANSCRIPT.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </TaskCard>
  );
}

export function TaskCardFailed() {
  return (
    <TaskCard
      label="Run the e2e suite"
      meta="ci"
      state="failed"
      elapsed="3:12"
      result="Playwright timed out waiting for http://localhost:3000 after 120 seconds."
    />
  );
}

export function TaskCardCancelled() {
  return (
    <TaskCard
      label="Bump dependencies"
      meta="maintenance"
      state="cancelled"
      elapsed="0:09"
      result="Stopped by you."
    />
  );
}

export function TaskCardLongLabel() {
  return (
    <TaskCard
      label="Audit every runtime adapter for missing thread list methods and document the gaps"
      meta="research-and-docs"
      state="working"
      elapsed="12:47"
    />
  );
}
