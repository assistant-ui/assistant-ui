"use client";

import { StoppedRun } from "@/components/assistant-ui/elements/stopped-run";
import { useWordStream } from "@/components/demo/hooks/use-demo";

const noop = () => {};

const TEXT =
  "The composer reads the draft from the per-thread slot, so switching threads mid-edit no longer";

const LONG_PARTIAL =
  "The composer reads the draft from the per-thread slot, so switching threads mid-edit no longer clears what you typed. On reload the runtime hydrates every slot from storage before the first render, which is why the text is already there when the thread mounts. Attachments follow the same path, except that large files are stored as references and fetched again when the composer opens. If the thread is remote and has no id yet, the draft lives under a temporary key until the first message".split(
    " ",
  );

export function StoppedRunLive() {
  const { words, count } = useWordStream(TEXT, { interval: 90 });
  return <StoppedRun words={words.slice(0, count)} reason="stopped by you" />;
}

export function StoppedRunNoOutput() {
  return (
    <StoppedRun
      words={[]}
      reason="stopped by you"
      onContinue={noop}
      onDiscard={noop}
    />
  );
}

export function StoppedRunTokenLimit() {
  return (
    <StoppedRun
      words={TEXT.split(" ")}
      reason="hit 4,096 tokens"
      onContinue={noop}
      onDiscard={noop}
    />
  );
}

export function StoppedRunLong() {
  return (
    <StoppedRun
      words={LONG_PARTIAL}
      reason="stopped by you"
      onContinue={noop}
      onDiscard={noop}
    />
  );
}
