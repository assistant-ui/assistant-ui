"use client";

import { MessagePair } from "@/components/assistant-ui/elements/message-pair";
import type { LibraryStates } from "../states";
import { DEFAULT_STATE } from "./pick";

const noop = () => {};

const WORDS =
  "Key the draft by thread id inside the runtime, hydrate the composer when a thread becomes active, and drop the entry after the message sends.".split(
    " ",
  );

function Pair({
  variant,
  visibleWords,
  streaming,
}: {
  variant: string | undefined;
  visibleWords: number;
  streaming: boolean;
}) {
  return (
    <MessagePair
      userMessage="How do I persist composer drafts across threads?"
      words={WORDS}
      visibleWords={visibleWords}
      streaming={streaming}
      variant={variant === "flat" ? "flat" : "bubble"}
      onCopy={noop}
      onRegenerate={noop}
    />
  );
}

export const states: LibraryStates = [
  DEFAULT_STATE,
  {
    key: "pending",
    label: "Waiting",
    note: "The question is sent and the reply has no words yet.",
    Component: ({ variant }) => (
      <Pair variant={variant} visibleWords={0} streaming />
    ),
  },
  {
    key: "streaming",
    label: "Streaming",
    note: "The reply is partway in, with the newest words still in blue.",
    Component: ({ variant }) => (
      <Pair variant={variant} visibleWords={11} streaming />
    ),
  },
  {
    key: "success",
    label: "Complete",
    note: "The reply finished, and its actions show on hover or focus.",
    Component: ({ variant }) => (
      <Pair variant={variant} visibleWords={WORDS.length} streaming={false} />
    ),
  },
];
