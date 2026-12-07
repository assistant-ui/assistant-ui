"use client";

import { useState } from "react";
import {
  ScheduleCard,
  type ScheduleRun,
} from "@/components/assistant-ui/elements/schedule-card";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const SETUP_TICKS = 12;

type Schedule = {
  prompt: string;
  name: string;
  cadence: string;
  nextRun: string;
  /** The test run the agent does when it sets the schedule up. */
  test: ScheduleRun;
  reply: string;
};

const SCHEDULES: readonly Schedule[] = [
  {
    prompt: "Summarize new issues every weekday at 9",
    name: "Summarize new issues",
    cadence: "weekdays at 09:00",
    nextRun: "Tomorrow, 09:00",
    test: { id: "test", at: "Test run, just now", ok: true },
    reply: "Scheduled. The test run found 7 new issues and posted a summary.",
  },
  {
    prompt: "Check the site for broken links on Sundays",
    name: "Check for broken links",
    cadence: "Sundays at 06:00",
    nextRun: "Sun, 06:00",
    test: { id: "test", at: "Test run, just now", ok: false },
    reply:
      "Scheduled, but the test run failed: the sitemap returned 403. Want me to look into it?",
  },
  {
    prompt: "Back up the database every night",
    name: "Back up the database",
    cadence: "every day at 02:00",
    nextRun: "Tonight, 02:00",
    test: { id: "test", at: "Test run, just now", ok: true },
    reply: "Scheduled. The test backup is 1.8 GB and restores cleanly.",
  },
];

const scheduleFor = (prompt: string): Schedule =>
  SCHEDULES.find((schedule) => schedule.prompt === prompt) ?? {
    prompt,
    name: prompt,
    cadence: "every day at 09:00",
    nextRun: "Tomorrow, 09:00",
    test: { id: "test", at: "Test run, just now", ok: true },
    reply: "Scheduled. It runs every day at 9.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing is scheduled yet."],
  setup: [
    "Setting up",
    "The agent does a test run before it saves the schedule.",
  ],
  on: ["Scheduled", "The card shows when it runs next and how runs went."],
  paused: [
    "Paused",
    "Paused, so there is no next run until it is turned back on.",
  ],
  stopped: ["Stopped", "Stopped during the test run, so nothing was saved."],
} as const;

/** Ask for something on a schedule, see the card it makes, and pause it. */
export function WiredScheduleCard() {
  const [run, setRun] = useState<{
    id: number;
    schedule: Schedule;
    enabled: boolean;
    stopped: boolean;
  } | null>(null);
  const ticks = useTicks(
    run !== null && !run.stopped,
    100,
    run?.id,
    SETUP_TICKS,
  );
  const running = run !== null && !run.stopped && ticks < SETUP_TICKS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : running
        ? "setup"
        : run.enabled
          ? "on"
          : "paused";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={SCHEDULES.map((schedule) => schedule.prompt)}
      placeholder="Or say what to run and when"
      hint="Ask for something to happen on a schedule."
      prompt={run?.schedule.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          schedule: scheduleFor(prompt),
          enabled: true,
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run &&
        (run.stopped ? (
          <p className="text-muted-foreground text-sm">
            Stopped. Nothing was scheduled.
          </p>
        ) : running ? (
          <p className="text-muted-foreground text-sm">
            Doing a test run first.
          </p>
        ) : (
          <>
            <ScheduleCard
              name={run.schedule.name}
              cadence={run.schedule.cadence}
              nextRun={run.schedule.nextRun}
              enabled={run.enabled}
              history={[run.schedule.test]}
              onToggle={() =>
                setRun(
                  (current) =>
                    current && { ...current, enabled: !current.enabled },
                )
              }
            />
            <p
              key={String(run.enabled)}
              className="fade-in animate-in text-sm leading-relaxed duration-500"
            >
              {run.enabled
                ? run.schedule.reply
                : "Paused. It won't run until you turn it back on."}
            </p>
          </>
        ))}
    </WiredThread>
  );
}
