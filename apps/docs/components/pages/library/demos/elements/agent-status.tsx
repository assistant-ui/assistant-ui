"use client";

import {
  AgentStatus,
  type StatusStep,
} from "@/components/assistant-ui/elements/agent-status";
import {
  formatSeconds,
  useElapsed,
  useStoryPhases,
} from "@/components/demo/hooks/use-demo";

const PHASES = [3200, 2400, 2600, 3000] as const;
const STEPS: StatusStep[] = [
  { state: "working", label: "Refactoring composer" },
  { state: "waiting", label: "Waiting for approval" },
  { state: "working", label: "Running tests" },
  { state: "done", label: "Finished, 2 files changed" },
];

export function AgentStatusLive() {
  const { phase, running } = useStoryPhases(PHASES);
  const step = STEPS[phase]!;
  const elapsed = useElapsed(running && step.state !== "done");

  return (
    <AgentStatus
      state={step.state}
      label={step.label}
      elapsed={formatSeconds(elapsed)}
    />
  );
}

export function AgentStatusWorking() {
  return (
    <AgentStatus state="working" label="Refactoring composer" elapsed="0:24" />
  );
}

export function AgentStatusWaiting() {
  return (
    <AgentStatus state="waiting" label="Waiting for approval" elapsed="1:02" />
  );
}

export function AgentStatusDone() {
  return <AgentStatus state="done" label="Finished, 2 files changed" />;
}

export function AgentStatusFailed() {
  return <AgentStatus state="failed" label="Tests failed, 3 errors" />;
}

export function AgentStatusLongLabel() {
  return (
    <AgentStatus
      state="working"
      label="Regenerating the API reference for every package in the monorepo"
      elapsed="14:08"
    />
  );
}
