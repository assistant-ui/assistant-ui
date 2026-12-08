"use client";

import { useState } from "react";
import {
  MessageQueue,
  type QueuedMessage,
} from "@/components/assistant-ui/elements/message-queue";

const noop = () => {};

const RUNNING = "Fix the converter and add a guard";

const INITIAL: QueuedMessage[] = [
  { id: "a", text: "Also add a changeset" },
  { id: "b", text: "Then run the full suite" },
  { id: "c", text: "And open the PR when it's green" },
];

export function MessageQueueLive() {
  const [queued, setQueued] = useState(INITIAL);
  return (
    <MessageQueue
      running={RUNNING}
      queued={queued}
      onCancel={(id) =>
        setQueued((current) => {
          const next = current.filter((message) => message.id !== id);
          return next.length > 0 ? next : INITIAL;
        })
      }
    />
  );
}

export function MessageQueueEmpty() {
  return <MessageQueue running={RUNNING} queued={[]} onCancel={noop} />;
}

export function MessageQueueReadOnly() {
  return <MessageQueue running={RUNNING} queued={INITIAL.slice(0, 2)} />;
}

export function MessageQueueLong() {
  return (
    <MessageQueue
      running="Migrate every package in the monorepo from tsup to tsdown and keep the exports maps identical"
      queued={[
        {
          id: "a",
          text: "After that, bump the peer dependency on react to 19 in every package that still says 18",
        },
        { id: "b", text: "Add a changeset for each package you touched" },
        { id: "c", text: "Run pnpm turbo build --filter=./packages/*" },
        { id: "d", text: "Then run the full test suite" },
        {
          id: "e",
          text: "Open the PR against main and request review from the maintainers",
        },
      ]}
      onCancel={noop}
    />
  );
}
