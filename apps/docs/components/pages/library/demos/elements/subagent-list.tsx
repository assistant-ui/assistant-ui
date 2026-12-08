"use client";

import {
  SubagentList,
  type SubagentItem,
} from "@/components/assistant-ui/elements/subagent-list";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

const AGENTS: readonly SubagentItem[] = [
  { name: "Explore the runtime", model: "haiku" },
  { name: "Fix composer types", model: "sonnet" },
  { name: "Write regression tests", model: "sonnet" },
];

const SUMMARY: SubagentItem = { name: "Summarize findings", model: "haiku" };

const PHASES = [1800, 1800, 2800] as const;
const PROGRESS = [
  [68, 44, 22],
  [100, 68, 44],
  [100, 100, 68],
] as const;

export function SubagentListLive() {
  const { phase } = useStoryPhases(PHASES);
  const completedCount = phase === 0 ? 0 : phase === 1 ? 1 : 2;
  const progress =
    phase === 0 ? PROGRESS[0] : phase === 1 ? PROGRESS[1] : PROGRESS[2];

  return (
    <SubagentList
      agents={AGENTS}
      completedCount={completedCount}
      progress={progress}
      showSummary={phase === 2}
      summaryAgent={SUMMARY}
      className="min-h-[14.5rem]"
    />
  );
}

export function SubagentListStarting() {
  return (
    <SubagentList
      agents={AGENTS}
      completedCount={0}
      progress={[0, 0, 0]}
      showSummary={false}
      summaryAgent={SUMMARY}
    />
  );
}

export function SubagentListPartlyDone() {
  return (
    <SubagentList
      agents={AGENTS}
      completedCount={1}
      progress={[100, 62, 35]}
      showSummary={false}
      summaryAgent={SUMMARY}
    />
  );
}

export function SubagentListSummarizing() {
  return (
    <SubagentList
      agents={AGENTS}
      completedCount={3}
      progress={[100, 100, 100]}
      showSummary
      summaryAgent={SUMMARY}
    />
  );
}

export function SubagentListLongNames() {
  return (
    <SubagentList
      agents={[
        {
          name: "Audit every runtime adapter for missing thread list methods",
          model: "sonnet",
        },
        {
          name: "Regenerate the API reference for @assistant-ui/react",
          model: "haiku",
        },
        { name: "Check the docs for broken internal links", model: "haiku" },
        {
          name: "Port the composer tests from Jest to Vitest",
          model: "sonnet",
        },
        { name: "Benchmark the markdown renderer", model: "opus" },
      ]}
      completedCount={2}
      progress={[100, 100, 74, 40, 12]}
      showSummary={false}
      summaryAgent={SUMMARY}
    />
  );
}
