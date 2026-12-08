"use client";

import { ArtifactCard } from "@/components/assistant-ui/elements/artifact-card";
import { useElapsed, useStoryPhases } from "@/components/demo/hooks/use-demo";

const PHASES = [3200, 2800] as const;
const MAX_WORDS = 214;

export function ArtifactCardLive() {
  const { phase } = useStoryPhases(PHASES);
  const generating = phase === 0;
  const tenths = useElapsed(generating);
  const words = Math.min(MAX_WORDS, Math.floor((tenths * MAX_WORDS) / 32));

  return (
    <ArtifactCard
      title="Draft persistence RFC"
      meta="Document · v3 · just now"
      generating={generating}
      words={words}
    />
  );
}

export function ArtifactCardJustStarted() {
  return (
    <ArtifactCard
      title="Draft persistence RFC"
      meta="Document · v1 · just now"
      generating
      words={0}
    />
  );
}

export function ArtifactCardWriting() {
  return (
    <ArtifactCard
      title="Draft persistence RFC"
      meta="Document · v3 · just now"
      generating
      words={128}
    />
  );
}

export function ArtifactCardWritten() {
  return (
    <ArtifactCard
      title="Draft persistence RFC"
      meta="Document · v3 · 2 min ago"
    />
  );
}

export function ArtifactCardLongTitle() {
  return (
    <ArtifactCard
      title="Migrating the thread list from local storage to the remote adapter"
      meta="Document · v14 · edited yesterday at 18:42 by Ana Ruiz"
    />
  );
}
