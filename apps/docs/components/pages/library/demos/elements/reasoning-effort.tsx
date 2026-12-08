"use client";

import { useState } from "react";
import {
  ReasoningEffort,
  type EffortLevel,
} from "@/components/assistant-ui/elements/reasoning-effort";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

const noop = () => {};

const LEVELS: readonly EffortLevel[] = [
  { key: "low", label: "Low", budget: 2_000 },
  { key: "medium", label: "Medium", budget: 8_000 },
  { key: "high", label: "High", budget: 24_000 },
  { key: "max", label: "Max", budget: 64_000 },
];

const PHASES = [900, 900, 900, 900, 0] as const;
const SPENT = [0.14, 0.29, 0.41, 0.52, 0.58] as const;

export function ReasoningEffortLive() {
  const { phase } = useStoryPhases(PHASES);
  const [selectedKey, setSelectedKey] = useState("high");
  const budget = LEVELS.find((item) => item.key === selectedKey)?.budget ?? 0;
  const ratio = SPENT[Math.min(phase, SPENT.length - 1)] ?? 0;
  return (
    <ReasoningEffort
      levels={LEVELS}
      selectedKey={selectedKey}
      spent={Math.round(budget * ratio)}
      onSelect={setSelectedKey}
    />
  );
}

export function ReasoningEffortNotStarted() {
  return (
    <ReasoningEffort
      levels={LEVELS}
      selectedKey="medium"
      spent={0}
      onSelect={noop}
    />
  );
}

export function ReasoningEffortExhausted() {
  return (
    <ReasoningEffort
      levels={LEVELS}
      selectedKey="low"
      spent={2_000}
      onSelect={noop}
    />
  );
}

export function ReasoningEffortReadOnly() {
  return <ReasoningEffort levels={LEVELS} selectedKey="max" spent={41_312} />;
}
