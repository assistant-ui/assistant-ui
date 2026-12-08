"use client";

import { MessagePair } from "@/components/assistant-ui/elements/message-pair";
import { useWordStream } from "@/components/demo/hooks/use-demo";

type Look = { variant?: "bubble" | "flat" };

const noop = () => {};

const USER_MESSAGE = "How do I persist composer drafts across threads?";
const ASSISTANT_MESSAGE =
  "Key the draft by thread id inside the runtime, hydrate the composer when a thread becomes active, and drop the entry after the message sends.";
const WORDS = ASSISTANT_MESSAGE.split(" ");

export function MessagePairLive({ variant = "bubble" }: Look) {
  const { words, count, streaming, restart } = useWordStream(
    ASSISTANT_MESSAGE,
    { interval: 82 },
  );
  return (
    <MessagePair
      userMessage={USER_MESSAGE}
      words={words}
      visibleWords={count}
      streaming={streaming}
      variant={variant}
      onCopy={() => void navigator.clipboard?.writeText(ASSISTANT_MESSAGE)}
      onRegenerate={restart}
    />
  );
}

function Pair({
  variant = "bubble",
  userMessage = USER_MESSAGE,
  visibleWords,
  streaming,
}: Look & { userMessage?: string; visibleWords: number; streaming: boolean }) {
  return (
    <MessagePair
      userMessage={userMessage}
      words={WORDS}
      visibleWords={visibleWords}
      streaming={streaming}
      variant={variant}
      onCopy={noop}
      onRegenerate={noop}
    />
  );
}

export function MessagePairWaiting({ variant = "bubble" }: Look) {
  return <Pair variant={variant} visibleWords={0} streaming />;
}

export function MessagePairStreaming({ variant = "bubble" }: Look) {
  return <Pair variant={variant} visibleWords={11} streaming />;
}

export function MessagePairComplete({ variant = "bubble" }: Look) {
  return (
    <Pair variant={variant} visibleWords={WORDS.length} streaming={false} />
  );
}

export function MessagePairLongQuestion({ variant = "bubble" }: Look) {
  return (
    <Pair
      variant={variant}
      userMessage="We run a remote thread list backed by Postgres and users switch threads constantly on mobile. How do I persist composer drafts across threads so a half-written message survives a reload, a thread switch, and a dropped connection?"
      visibleWords={WORDS.length}
      streaming={false}
    />
  );
}
