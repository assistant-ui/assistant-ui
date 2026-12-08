"use client";

import {
  MemoryChips,
  type MemoryChip,
} from "@/components/assistant-ui/elements/memory-chips";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

const CHIPS: readonly MemoryChip[] = [
  { id: "1", text: "Prefers TypeScript", change: "existing" },
  { id: "2", text: "Works in a pnpm monorepo", change: "existing" },
  { id: "3", text: "Ships with changesets", change: "added" },
  { id: "4", text: "Reviews before merging", change: "added" },
];

const PHASES = [1400, 900, 0] as const;

export function MemoryChipsLive() {
  const { phase } = useStoryPhases(PHASES);

  return (
    <MemoryChips chips={CHIPS.slice(0, 2 + phase)} onForget={() => undefined} />
  );
}

const noop = () => {};

const EXISTING: readonly MemoryChip[] = [
  { id: "1", text: "Prefers TypeScript", change: "existing" },
  { id: "2", text: "Works in a pnpm monorepo", change: "existing" },
];

export function MemoryChipsNothingNew() {
  return <MemoryChips chips={EXISTING} onForget={noop} />;
}

export function MemoryChipsUpdated() {
  return (
    <MemoryChips
      chips={[
        ...EXISTING,
        { id: "3", text: "Deploys on Vercel, not Fly", change: "updated" },
      ]}
      onForget={noop}
    />
  );
}

export function MemoryChipsReadOnly() {
  return (
    <MemoryChips
      chips={[
        ...EXISTING,
        { id: "3", text: "Ships with changesets", change: "added" },
      ]}
    />
  );
}

export function MemoryChipsEmpty() {
  return <MemoryChips chips={[]} onForget={noop} />;
}

export function MemoryChipsManyMemories() {
  return (
    <MemoryChips
      chips={[
        ...EXISTING,
        { id: "3", text: "Ships with changesets", change: "existing" },
        {
          id: "4",
          text: "Wants PR descriptions under five lines with a test plan",
          change: "added",
        },
        { id: "5", text: "Based in San Francisco", change: "existing" },
        {
          id: "6",
          text: "Uses Vitest with jsdom for component tests",
          change: "updated",
        },
        { id: "7", text: "Reviews before merging", change: "existing" },
        { id: "8", text: "Avoids default exports", change: "added" },
      ]}
      onForget={noop}
    />
  );
}
