"use client";

import { useEffect, useState } from "react";
import { ThinkingIndicator } from "@/components/assistant-ui/elements/thinking-indicator";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

const STATUSES = [
  "Thinking",
  "Reading thread.tsx",
  "Searching the docs",
  "Drafting a reply",
];

const PHASES = [2400, 2400, 2400, 0] as const;

function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function ThinkingIndicatorTimerDemo() {
  const { phase, running } = useStoryPhases(PHASES);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(id);
  }, [running]);

  return (
    <ThinkingIndicator label={STATUSES[phase]!} elapsed={clock(seconds)} />
  );
}
