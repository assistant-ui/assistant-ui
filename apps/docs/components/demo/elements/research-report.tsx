"use client";

import {
  ResearchReport,
  type ReportSection,
} from "@/components/assistant-ui/elements/research-report";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

export const HEADINGS = [
  "What changed in 0.14",
  "Who is affected",
  "Migration path",
  "Open questions",
] as const;

export const PREVIEWS = [
  "Drafts moved into a per-thread composer slot.",
  "Anyone mirroring the draft in useState.",
  "Swap the mirror for useDraft(threadId).",
] as const;

const PHASES = [1100, 1100, 0] as const;

export function ResearchReportDemo() {
  const { phase } = useStoryPhases(PHASES);

  const sections: ReportSection[] = HEADINGS.slice(0, PHASES.length).map(
    (heading, i) => ({
      id: heading,
      heading,
      state: i < phase ? "done" : i === phase ? "writing" : "pending",
      sources: i < phase ? 4 - i : 0,
      ...(i < phase && PREVIEWS[i] ? { preview: PREVIEWS[i] } : {}),
    }),
  );

  return (
    <ResearchReport
      title="Draft ownership in 0.14"
      sections={sections}
      sourcesRead={9 + phase * 3}
    />
  );
}
