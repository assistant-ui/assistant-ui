"use client";

import {
  ResearchReport,
  type ReportSection,
} from "@/components/assistant-ui/elements/research-report";
import { useStoryPhases } from "@/components/demo/hooks/use-demo";

const HEADINGS = [
  "What changed in 0.14",
  "Who is affected",
  "Migration path",
  "Open questions",
] as const;

const PREVIEWS = [
  "Drafts moved into a per-thread composer slot.",
  "Anyone mirroring the draft in useState.",
  "Swap the mirror for useDraft(threadId).",
] as const;

const PHASES = [1100, 1100, 0] as const;

export function ResearchReportLive() {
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

const TITLE = "Draft ownership in 0.14";

function sectionsAt(progress: number): ReportSection[] {
  return HEADINGS.map((heading, i) => ({
    id: heading,
    heading,
    state: i < progress ? "done" : i === progress ? "writing" : "pending",
    sources: i < progress ? 4 - i : 0,
    ...(i < progress && PREVIEWS[i] ? { preview: PREVIEWS[i] } : {}),
  }));
}

export function ResearchReportEmpty() {
  return <ResearchReport title={TITLE} sections={[]} sourcesRead={0} />;
}

export function ResearchReportOutline() {
  return (
    <ResearchReport title={TITLE} sections={sectionsAt(0)} sourcesRead={6} />
  );
}

export function ResearchReportPartial() {
  return (
    <ResearchReport title={TITLE} sections={sectionsAt(2)} sourcesRead={15} />
  );
}

export function ResearchReportDone() {
  return (
    <ResearchReport title={TITLE} sections={sectionsAt(4)} sourcesRead={21} />
  );
}

export function ResearchReportLongSections() {
  return (
    <ResearchReport
      title="How assistant-ui, Vercel AI SDK, and CopilotKit handle composer drafts, attachments, and thread switching"
      sections={[
        {
          id: "a",
          heading:
            "Where each library stores the unsent draft and when it is cleared",
          state: "done",
          sources: 12,
          preview:
            "assistant-ui keeps a per-thread slot owned by the composer. The AI SDK leaves the input in component state, so it resets on unmount. CopilotKit stores it in its context provider and keeps it across route changes but not across reloads.",
        },
        {
          id: "b",
          heading:
            "Attachment uploads that are still in flight when the thread changes",
          state: "writing",
          sources: 5,
        },
        {
          id: "c",
          heading: "Recommendations for apps that sync drafts across devices",
          state: "pending",
          sources: 0,
        },
      ]}
      sourcesRead={38}
    />
  );
}
