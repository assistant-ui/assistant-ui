"use client";

import { useState } from "react";
import {
  Timeline,
  type TimelineEvent,
} from "@/components/assistant-ui/elements/timeline";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const EVENT_MS = 600;

/** A question answered by what happened, in order. */
type Story = {
  prompt: string;
  events: readonly TimelineEvent[];
  reply: string;
};

const STORIES: readonly Story[] = [
  {
    prompt: "Where is the draft bug at?",
    events: [
      {
        id: "1",
        when: "past",
        time: "09:02",
        title: "Issue filed",
        detail: "Draft survives a thread switch",
      },
      { id: "2", when: "past", time: "09:40", title: "Reproduced" },
      {
        id: "3",
        when: "now",
        time: "10:15",
        title: "Fix in review",
        detail: "Clears the slot on switch",
      },
      { id: "4", when: "future", time: "11:00", title: "Release 0.14.1" },
    ],
    reply: "The fix is in review and ships with 0.14.1 at 11:00.",
  },
  {
    prompt: "What happened in last night's outage?",
    events: [
      {
        id: "1",
        when: "past",
        time: "23:12",
        title: "Error rate spiked",
        detail: "5xx on /api/chat reached 18%",
      },
      { id: "2", when: "past", time: "23:19", title: "On-call paged" },
      {
        id: "3",
        when: "past",
        time: "23:41",
        title: "Rolled back to 2.8.3",
        detail: "A bad connection pool setting",
      },
      {
        id: "4",
        when: "now",
        time: "09:00",
        title: "Postmortem drafted",
      },
      { id: "5", when: "future", time: "Fri", title: "Review with the team" },
    ],
    reply:
      "Down for 29 minutes. The rollback fixed it; the postmortem is drafted.",
  },
];

const storyFor = (prompt: string): Story =>
  STORIES.find((story) => story.prompt === prompt) ?? {
    prompt,
    events: [
      { id: "1", when: "past", time: "Mon", title: "First mentioned" },
      { id: "2", when: "now", time: "Today", title: "You asked about it" },
      { id: "3", when: "future", time: "Next", title: "Nothing scheduled" },
    ],
    reply: "That is all I could find on it.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  telling: ["Telling", "Events arrive in order; past ones dim, now is marked."],
  done: ["Done", "The story reaches what is planned next."],
  stopped: ["Stopped", "The answer was stopped before the latest events."],
} as const;

/** Ask what happened and get the events in order, up to what comes next. */
export function WiredTimeline() {
  const [run, setRun] = useState<{
    id: number;
    story: Story;
    stoppedAt: number | null;
  } | null>(null);
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    EVENT_MS,
    run?.id,
    (run?.story.events.length ?? 0) - 1,
  );
  const total = run?.story.events.length ?? 0;
  const running = run !== null && run.stoppedAt === null && ticks < total - 1;
  const phase = !run
    ? "idle"
    : run.stoppedAt !== null
      ? "stopped"
      : running
        ? "telling"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={STORIES.map((story) => story.prompt)}
      placeholder="Or ask about something else"
      hint="Ask what happened with something."
      prompt={run?.story.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          story: storyFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <Timeline
            events={run.story.events}
            visibleCount={Math.min((run.stoppedAt ?? ticks) + 1, total)}
          />
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {phase === "stopped"
                ? "Stopped before the latest events."
                : run.story.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
