"use client";

import { useState } from "react";
import {
  ResearchReport,
  type ReportSection,
} from "@/components/assistant-ui/elements/research-report";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const SECTION_MS = 1100;

/** A question big enough to need a report written in sections. */
type Brief = {
  prompt: string;
  title: string;
  sections: readonly { heading: string; sources: number; preview: string }[];
  reply: string;
};

const BRIEFS: readonly Brief[] = [
  {
    prompt: "Research the draft changes in 0.14",
    title: "Draft ownership in 0.14",
    sections: [
      {
        heading: "What changed in 0.14",
        sources: 4,
        preview:
          "Drafts moved from parent state into a per-thread slot owned by the composer.",
      },
      {
        heading: "Who is affected",
        sources: 3,
        preview:
          "Anyone mirroring the draft in their own useState reads a value that never updates.",
      },
      {
        heading: "Migration path",
        sources: 2,
        preview:
          "Replace the mirror with useDraft(threadId) and delete the hydrate effect.",
      },
    ],
    reply: "The report is ready. The migration is one hook swap per composer.",
  },
  {
    prompt: "Compare vector databases for 10M rows",
    title: "Vector stores at 10M rows",
    sections: [
      {
        heading: "Candidates",
        sources: 6,
        preview:
          "pgvector, Qdrant and Turbopuffer all handle 10M rows on one node.",
      },
      {
        heading: "Query latency",
        sources: 4,
        preview: "Qdrant led at 9 ms p95; pgvector reached 21 ms with HNSW.",
      },
      {
        heading: "Monthly cost",
        sources: 3,
        preview:
          "pgvector is cheapest if you already run Postgres: about $140.",
      },
      {
        heading: "Recommendation",
        sources: 2,
        preview: "Start on pgvector and move to Qdrant if p95 passes 30 ms.",
      },
    ],
    reply: "Report written. pgvector is the cheapest place to start.",
  },
];

const briefFor = (prompt: string): Brief =>
  BRIEFS.find((brief) => brief.prompt === prompt) ?? {
    prompt,
    title: prompt,
    sections: [
      { heading: "Background", sources: 3, preview: "What is already known." },
      {
        heading: "Findings",
        sources: 4,
        preview: "What the sources agree on.",
      },
      {
        heading: "Open questions",
        sources: 1,
        preview: "What is still unclear.",
      },
    ],
    reply: "The report is written. Open questions are listed last.",
  };

const STATUS = {
  idle: ["Waiting", "No research has been asked for yet."],
  writing: ["Writing", "One section is written at a time; the rest wait."],
  done: ["Done", "Every section is written, with its sources counted."],
  stopped: ["Stopped", "The run was stopped; unwritten sections stay pending."],
} as const;

/** Ask a research question and watch the report fill in section by section. */
export function WiredResearchReport() {
  const [run, setRun] = useState<{
    id: number;
    brief: Brief;
    stoppedAt: number | null;
  } | null>(null);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    SECTION_MS,
    run?.id,
    run?.brief.sections.length ?? 0,
  );
  const total = run?.brief.sections.length ?? 0;
  const written = Math.min(run?.stoppedAt ?? ticks, total);
  const running = run !== null && run.stoppedAt === null && ticks < total;
  const phase = !run
    ? "idle"
    : run.stoppedAt !== null
      ? "stopped"
      : running
        ? "writing"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  const sections: ReportSection[] = (run?.brief.sections ?? []).map(
    (section, i) => ({
      id: section.heading,
      heading: section.heading,
      state:
        i < written ? "done" : i === written && running ? "writing" : "pending",
      sources: i < written ? section.sources : 0,
      ...(i < written ? { preview: section.preview } : {}),
    }),
  );
  const sourcesRead = (run?.brief.sections ?? [])
    .slice(0, written)
    .reduce((sum, section) => sum + section.sources, running ? 2 : 0);

  return (
    <WiredThread
      starters={BRIEFS.map((brief) => brief.prompt)}
      placeholder="Or ask another question"
      hint="Ask something that needs reading around, and a report gets written."
      prompt={run?.brief.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          brief: briefFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <ResearchReport
            title={run.brief.title}
            sections={sections}
            sourcesRead={sourcesRead}
          />
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {phase === "stopped"
                ? `Stopped after ${written} of ${total} sections.`
                : run.brief.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
