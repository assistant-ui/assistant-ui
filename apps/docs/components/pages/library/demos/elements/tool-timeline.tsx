"use client";

import { useState } from "react";
import {
  FileSearchIcon,
  PenLineIcon,
  SearchIcon,
  SparklesIcon,
  TerminalIcon,
} from "lucide-react";
import {
  ToolTimeline,
  type TimelineStat,
  type TimelineStep,
} from "@/components/assistant-ui/elements/tool-timeline";
import { useElapsed, useStoryPhases } from "@/components/demo/hooks/use-demo";

const noop = () => {};

const STEPS: TimelineStep[] = [
  { verb: "Thinking", chip: "planning the change", icon: SparklesIcon },
  { verb: "Read", chip: "thread.tsx", icon: FileSearchIcon },
  { verb: "Ran", chip: "pnpm vitest", icon: TerminalIcon },
  { verb: "Edited", chip: "composer.tsx", icon: PenLineIcon },
];

const STATS: TimelineStat[] = [
  { file: "composer.tsx", added: 14, removed: 3 },
  { file: "use-draft.ts", added: 42 },
];

const RESTING_LABEL = "4 steps · 2 files changed";

const base = {
  steps: STEPS,
  stats: STATS,
  onOpenChange: noop,
  restingLabel: RESTING_LABEL,
  activeLabel: "Working for 3s",
};

const PHASES = [1000, 1000, 1000, 1000, 2400, 0] as const;

export function ToolTimelineLive() {
  const { phase, running, takeOver } = useStoryPhases(PHASES);
  const [userOpen, setUserOpen] = useState<boolean | null>(null);
  const streaming = running && phase < STEPS.length;
  const elapsed = useElapsed(streaming);
  const open = running ? phase !== PHASES.length - 1 : (userOpen ?? false);
  return (
    <ToolTimeline
      steps={STEPS}
      visibleSteps={streaming ? phase + 1 : STEPS.length}
      streaming={streaming}
      open={open}
      onOpenChange={(next) => {
        takeOver();
        setUserOpen(next);
      }}
      restingLabel={RESTING_LABEL}
      activeLabel={`Working for ${Math.floor(elapsed / 10)}s`}
      stats={STATS}
    />
  );
}

export function ToolTimelineStreaming() {
  return <ToolTimeline {...base} stats={[]} visibleSteps={2} streaming open />;
}

export function ToolTimelineCollapsed() {
  return (
    <ToolTimeline
      {...base}
      visibleSteps={STEPS.length}
      streaming={false}
      open={false}
    />
  );
}

export function ToolTimelineNoChanges() {
  return (
    <ToolTimeline
      {...base}
      steps={[
        { verb: "Searched", chip: "useDraft", icon: SearchIcon },
        { verb: "Read", chip: "use-draft.ts", icon: FileSearchIcon },
        { verb: "Read", chip: "composer.tsx", icon: FileSearchIcon },
      ]}
      stats={[]}
      visibleSteps={3}
      streaming={false}
      open
      restingLabel="3 steps · no files changed"
    />
  );
}

export function ToolTimelineLongSession() {
  return (
    <ToolTimeline
      {...base}
      steps={[
        {
          verb: "Thinking",
          chip: "tracing the remote thread list",
          icon: SparklesIcon,
        },
        {
          verb: "Read",
          chip: "packages/react/src/runtimes/remote-thread-list/RemoteThreadListThreadListRuntimeCore.tsx",
          icon: FileSearchIcon,
        },
        {
          verb: "Searched",
          chip: "unstable_RemoteThreadListAdapter",
          icon: SearchIcon,
        },
        {
          verb: "Edited",
          chip: "packages/react/src/runtimes/remote-thread-list/EMPTY_THREAD_CORE.tsx",
          icon: PenLineIcon,
        },
        {
          verb: "Edited",
          chip: "packages/react/src/runtimes/remote-thread-list/OptimisticState.ts",
          icon: PenLineIcon,
        },
        {
          verb: "Ran",
          chip: "pnpm --filter @assistant-ui/react vitest run remote-thread-list",
          icon: TerminalIcon,
        },
        {
          verb: "Ran",
          chip: "pnpm turbo build --filter=@assistant-ui/react",
          icon: TerminalIcon,
        },
      ]}
      stats={[
        {
          file: "RemoteThreadListThreadListRuntimeCore.tsx",
          added: 128,
          removed: 61,
        },
        { file: "EMPTY_THREAD_CORE.tsx", added: 9, removed: 2 },
        { file: "OptimisticState.ts", added: 37, removed: 14 },
        { file: "remote-thread-list.test.ts", added: 204 },
        { file: "legacy-adapter.ts", removed: 88 },
      ]}
      visibleSteps={7}
      streaming={false}
      open
      restingLabel="7 steps · 5 files changed"
    />
  );
}
