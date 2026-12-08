"use client";

import { useState } from "react";
import { LauncherBubble } from "@/components/assistant-ui/elements/launcher-bubble";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

const PROMPTS = ["How do I add a thread list?"];
const PHASES = [1200, 0] as const;
export function LauncherBubbleLive() {
  const { phase, takeOver } = useStoryPhases(PHASES);
  const [override, setOverride] = useState<boolean | null>(null);
  const open = override ?? phase >= 1;

  return (
    <LauncherBubble
      open={open}
      unread={2}
      greeting="Need a hand with assistant-ui?"
      prompts={PROMPTS}
      onPick={() => undefined}
      onStart={() => undefined}
      onToggle={() => {
        takeOver();
        setOverride(!open);
      }}
    />
  );
}
const noop = () => {};
const STATE_PROMPTS = [
  "How do I add a thread list?",
  "What changed in 0.14?",
  "Show me an external store example",
];
const base = {
  greeting: "Need a hand with assistant-ui?",
  prompts: STATE_PROMPTS,
  onToggle: noop,
  onPick: noop,
  onStart: noop,
};
export function LauncherBubbleClosed() {
  return <LauncherBubble {...base} open={false} unread={0} />;
}

export function LauncherBubbleUnread() {
  return <LauncherBubble {...base} open={false} unread={3} />;
}

export function LauncherBubbleOpen() {
  return <LauncherBubble {...base} open unread={0} />;
}

export function LauncherBubbleNoPrompts() {
  return <LauncherBubble {...base} open unread={0} prompts={[]} />;
}

export function LauncherBubbleReadOnly() {
  return (
    <LauncherBubble
      open
      unread={0}
      greeting="Need a hand with assistant-ui?"
      prompts={STATE_PROMPTS}
    />
  );
}
