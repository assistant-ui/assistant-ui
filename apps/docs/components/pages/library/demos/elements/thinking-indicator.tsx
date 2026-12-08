"use client";

import { ThinkingIndicator } from "@/components/assistant-ui/elements/thinking-indicator";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

const STATUSES = [
  "Thinking",
  "Reading thread.tsx",
  "Searching the docs",
  "Drafting a reply",
];

const PHASES = [2400, 2400, 2400, 0] as const;

export function ThinkingIndicatorLive() {
  const { phase } = useStoryPhases(PHASES);
  return <ThinkingIndicator label={STATUSES[phase]!} />;
}

export function ThinkingIndicatorElapsed() {
  return <ThinkingIndicator label="Thinking" elapsed="0:14" />;
}

export function ThinkingIndicatorLongLabel() {
  return (
    <div className="w-64">
      <ThinkingIndicator
        label="Reading packages/core/src/react/runtimes/RemoteThreadListThreadListRuntimeCore.tsx"
        elapsed="2:41"
      />
    </div>
  );
}
