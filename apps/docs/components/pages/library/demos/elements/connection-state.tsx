"use client";

import {
  ConnectionState,
  type ConnectionPhase,
} from "@/components/assistant-ui/elements/connection-state";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

const PHASES = [1600, 2400, 0] as const;
const SEQUENCE: readonly ConnectionPhase[] = [
  "dropped",
  "reconnecting",
  "resumed",
];
export function ConnectionStateLive() {
  const { phase } = useStoryPhases(PHASES);
  const current = SEQUENCE[Math.min(phase, SEQUENCE.length - 1)]!;

  return <ConnectionState phase={current} attempt={2} resumedTokens={184} />;
}
const noop = () => {};
export function ConnectionStateDropped() {
  return <ConnectionState phase="dropped" onRetry={noop} />;
}

export function ConnectionStateReconnecting() {
  return <ConnectionState phase="reconnecting" attempt={3} />;
}

export function ConnectionStateResumed() {
  return <ConnectionState phase="resumed" resumedTokens={1248} />;
}
