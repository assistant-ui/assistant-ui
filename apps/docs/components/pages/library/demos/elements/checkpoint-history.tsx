"use client";

import { useState } from "react";
import {
  CheckpointHistory,
  type Checkpoint,
} from "@/components/assistant-ui/elements/checkpoint-history";

const noop = () => {};

const CHECKPOINTS: readonly Checkpoint[] = [
  { id: "1", label: "Before the converter change", at: "09:41", files: 0 },
  { id: "3", label: "Tests added", at: "10:12", files: 4 },
  { id: "4", label: "Formatting sweep", at: "10:20", files: 31 },
];

export function CheckpointHistoryLive() {
  const [currentId, setCurrentId] = useState("3");

  return (
    <CheckpointHistory
      checkpoints={CHECKPOINTS}
      currentId={currentId}
      onRestore={setCurrentId}
    />
  );
}

export function CheckpointHistoryAtLatest() {
  return (
    <CheckpointHistory
      checkpoints={CHECKPOINTS}
      currentId="4"
      onRestore={noop}
    />
  );
}

export function CheckpointHistoryRestored() {
  return (
    <CheckpointHistory
      checkpoints={CHECKPOINTS}
      currentId="1"
      onRestore={noop}
    />
  );
}

export function CheckpointHistoryOneCheckpoint() {
  return (
    <CheckpointHistory
      checkpoints={CHECKPOINTS.slice(0, 1)}
      currentId="1"
      onRestore={noop}
    />
  );
}

export function CheckpointHistoryReadOnly() {
  return <CheckpointHistory checkpoints={CHECKPOINTS} currentId="3" />;
}

export function CheckpointHistoryLongLabels() {
  return (
    <CheckpointHistory
      onRestore={noop}
      currentId="b"
      checkpoints={[
        {
          id: "a",
          label: "Before migrating the thread list to the remote adapter",
          at: "Yesterday 17:05",
          files: 0,
        },
        {
          id: "b",
          label:
            "Remote adapter wired behind the feature flag with optimistic renames",
          at: "Yesterday 18:40",
          files: 12,
        },
        {
          id: "c",
          label: "Backfill script and per-workspace count verification",
          at: "Today 09:15",
          files: 1284,
        },
      ]}
    />
  );
}
