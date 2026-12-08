"use client";

import {
  RetrievalChunks,
  type RetrievalChunk,
} from "@/components/assistant-ui/elements/retrieval-chunks";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

const CHUNKS: readonly RetrievalChunk[] = [
  {
    id: "c1",
    source: "migration-0.14.md",
    locator: "§ 2",
    score: 0.91,
    text: "The composer owns its draft from 0.14 onward.",
  },
  {
    id: "c2",
    source: "composer.tsx",
    locator: "L12–31",
    score: 0.84,
    text: "useDraft(threadId) reads the thread's draft slot.",
  },
];

const PHASES = [1400, 700, 0] as const;

export function RetrievalChunksDemo() {
  const { phase } = useStoryPhases(PHASES);

  return (
    <RetrievalChunks
      query="how does draft restore work"
      chunks={CHUNKS}
      visibleCount={phase === 0 ? 0 : Math.min(phase, CHUNKS.length)}
      searching={phase === 0}
    />
  );
}
