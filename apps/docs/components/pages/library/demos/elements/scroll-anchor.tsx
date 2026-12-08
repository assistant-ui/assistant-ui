"use client";

import { useCallback, useContext } from "react";
import {
  ScrollAnchor,
  type ScrollAnchorMessage,
} from "@/components/assistant-ui/elements/scroll-anchor";
import { DemoStageContext } from "@/components/demo/elements/demo-stage";

const MESSAGES: ScrollAnchorMessage[] = [
  { role: "user", text: "Why does the thread jump while streaming?" },
  {
    role: "assistant",
    text: "The viewport pins to the bottom only while you are already there, so mid-stream layout shifts never steal your position.",
  },
  { role: "user", text: "And when I scroll up to reread something?" },
  {
    role: "assistant",
    text: "Pinning pauses. New tokens keep arriving below without moving your scroll position at all.",
  },
  { role: "user", text: "How do I get back down quickly?" },
  {
    role: "assistant",
    text: "A jump pill appears once content lands out of view. One click resumes the pinned follow.",
  },
  {
    role: "assistant",
    text: "That is also exactly what the ScrollToBottom primitive wires up for you.",
  },
];
export function ScrollAnchorLive() {
  const stage = useContext(DemoStageContext);
  const handleSettled = useCallback(() => stage?.setPlaying(false), [stage]);

  return (
    <ScrollAnchor
      messages={MESSAGES}
      paused={stage?.stopped ?? false}
      onSettled={handleSettled}
    />
  );
}
const SHORT: ScrollAnchorMessage[] = [
  { role: "user", text: "Why does the thread jump while streaming?" },
  {
    role: "assistant",
    text: "The viewport pins to the bottom only while you are already there.",
  },
];
const LONG: ScrollAnchorMessage[] = [
  {
    role: "user",
    text: "Can you walk me through how the viewport decides whether to follow new content, including what happens when an image loads late?",
  },
  {
    role: "assistant",
    text: "The viewport tracks whether you were at the bottom before each layout change. If you were, it scrolls to the new bottom after the change commits. A late image counts as a layout change, so it is handled the same way as new tokens. If you had scrolled up, nothing moves and the jump pill takes over once new content lands below the fold.",
  },
  {
    role: "user",
    text: "What about a code block that keeps growing horizontally?",
  },
];
export function ScrollAnchorShortThread() {
  return <ScrollAnchor paused messages={SHORT} />;
}

export function ScrollAnchorLongMessages() {
  return <ScrollAnchor paused messages={LONG} />;
}
