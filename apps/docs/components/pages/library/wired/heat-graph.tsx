"use client";

import { useState } from "react";
import { HeatGraph } from "@/components/assistant-ui/elements/heat-graph";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const WEEKS = 16;

type Report = {
  prompt: string;
  /** What is being counted, for the reply. */
  noun: string;
  /** Counts a day by its index and weekday (0 is Sunday). */
  count: (day: number, weekday: number) => number;
};

const REPORTS: readonly Report[] = [
  {
    prompt: "Show my commits for the last 16 weeks",
    noun: "commits",
    count: (day, weekday) =>
      weekday === 0 || weekday === 6 ? (day % 5 === 0 ? 2 : 0) : (day * 7) % 9,
  },
  {
    prompt: "How often have I chatted lately?",
    noun: "chats",
    count: (day) => (day < 40 ? day % 3 : (day * 5) % 11),
  },
  {
    prompt: "When did the nightly build fail?",
    noun: "failed builds",
    count: (day) => (day % 17 === 0 || day % 23 === 0 ? 1 + (day % 3) : 0),
  },
];

const reportFor = (prompt: string): Report =>
  REPORTS.find((report) => report.prompt === prompt) ?? {
    prompt,
    noun: "matching days",
    count: (day) => (day % 4 === 0 ? 1 : 0),
  };

const pointsFor = (report: Report) => {
  const today = new Date();
  const start = new Date(today);
  start.setDate(today.getDate() - ((today.getDay() + 6) % 7) - (WEEKS - 1) * 7);
  const days = Math.round((today.getTime() - start.getTime()) / 86_400_000) + 1;
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return { date, count: report.count(index, date.getDay()) };
  });
};

const STATUS = {
  idle: ["Waiting", "Nothing has been asked for yet."],
  counting: ["Counting", "Weeks fill in as the activity is tallied."],
  done: ["Done", "Sixteen weeks of activity; hover a day for its count."],
  stopped: ["Stopped", "The tally was stopped; the weeks so far stay."],
} as const;

/** Ask about your activity and watch the weeks fill in, one column at a time. */
export function WiredHeatGraph() {
  const [run, setRun] = useState<{
    id: number;
    report: Report;
    points: ReturnType<typeof pointsFor>;
    stoppedAt: number | null;
  } | null>(null);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    180,
    run?.id,
    WEEKS,
  );
  const stopped = run !== null && run.stoppedAt !== null;
  const running = run !== null && !stopped && ticks < WEEKS;
  const phase = !run
    ? "idle"
    : stopped
      ? "stopped"
      : running
        ? "counting"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);
  const shown = run?.points.slice(0, (run.stoppedAt ?? ticks) * 7) ?? [];
  const total = shown.reduce((sum, point) => sum + point.count, 0);
  const busiest = shown.reduce(
    (best, point) => (point.count > best.count ? point : best),
    { date: new Date(0), count: 0 },
  );

  return (
    <WiredThread
      starters={REPORTS.map((report) => report.prompt)}
      placeholder="Or ask about something else"
      hint="Ask about your activity and it comes back as a heat map."
      prompt={run?.report.prompt ?? null}
      running={running}
      onSend={(prompt) => {
        const report = reportFor(prompt);
        setRun({
          id: (run?.id ?? 0) + 1,
          report,
          points: pointsFor(report),
          stoppedAt: null,
        });
      }}
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <div className="w-full">
            <HeatGraph data={shown} />
          </div>
          <p className="text-sm leading-relaxed">
            {running
              ? `${total} ${run.report.noun} so far`
              : stopped
                ? `Stopped at ${total} ${run.report.noun}.`
                : total === 0
                  ? `No ${run.report.noun} in the last ${WEEKS} weeks.`
                  : `${total} ${run.report.noun} in the last ${WEEKS} weeks. The busiest day was ${busiest.date.toLocaleDateString("en-US", { month: "long", day: "numeric" })}, with ${busiest.count}.`}
          </p>
        </>
      )}
    </WiredThread>
  );
}
