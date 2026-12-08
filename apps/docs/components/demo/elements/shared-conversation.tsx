"use client";

import {
  SharedConversation,
  type SharedTurn,
} from "@/components/assistant-ui/elements/shared-conversation";

const TURNS: readonly SharedTurn[] = [
  {
    id: "1",
    role: "user",
    text: "Why did my draft survive a switch?",
  },
  {
    id: "2",
    role: "assistant",
    text: "The composer read a slot keyed by the old thread. Clearing it on switch fixes it.",
  },
];

export function SharedConversationDemo() {
  return (
    <SharedConversation
      title="Draft restore across threads"
      sharedBy="harry"
      sharedAt="2 days ago"
      turns={TURNS}
    />
  );
}
