"use client";

import { useState } from "react";
import {
  DaySeparator,
  type DatedMessage,
} from "@/components/assistant-ui/elements/day-separator";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const ACK_TENTHS = 8;
const DAY_TENTHS = 16;

/** A request the assistant answers now and follows up on later days. */
type Request = {
  prompt: string;
  ack: string;
  followUps: readonly Omit<DatedMessage, "id" | "role">[];
};

const REQUESTS: readonly Request[] = [
  {
    prompt: "Check the deploy tomorrow morning",
    ack: "Will do. I'll look at it tomorrow at 09:00.",
    followUps: [
      {
        day: "Friday",
        time: "09:00",
        text: "The deploy finished at 02:13. All 48 checks passed and error rates are flat.",
      },
    ],
  },
  {
    prompt: "Watch the nightly build this weekend",
    ack: "I'll check each nightly run and tell you how it went.",
    followUps: [
      {
        day: "Saturday",
        time: "06:10",
        text: "The nightly build passed in 11 minutes.",
      },
      {
        day: "Sunday",
        time: "06:12",
        text: "The nightly build failed: thread-list.test.tsx timed out. I opened an issue with the log.",
      },
    ],
  },
  {
    prompt: "Follow up on the Acme invoice Monday",
    ack: "Noted. I'll check on INV-1142 Monday at 10:00.",
    followUps: [
      {
        day: "Monday",
        time: "10:00",
        text: "INV-1142 is still unpaid, 12 days past due. I drafted a reminder for you to send.",
      },
    ],
  },
];

const requestFor = (prompt: string): Request =>
  REQUESTS.find((request) => request.prompt === prompt) ?? {
    prompt,
    ack: "I'll come back to this tomorrow.",
    followUps: [
      {
        day: "Friday",
        time: "09:00",
        text: `Following up on "${prompt}" as promised.`,
      },
    ],
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  waiting: ["Waiting a day", "Each follow-up lands under the day it was sent."],
  done: ["Followed up", "Hover a message to see the time it was sent."],
  stopped: ["Cancelled", "The follow-ups still to come were cancelled."],
} as const;

/** Ask for a follow-up later, then skip ahead and see each day marked in the thread. */
export function WiredDaySeparator() {
  const [run, setRun] = useState<{
    id: number;
    request: Request;
    /** How many follow-ups had landed when it was cancelled. */
    stoppedAt: number | null;
  } | null>(null);
  const total = run?.request.followUps.length ?? 0;
  const tick = useTicks(
    run !== null && run.stoppedAt === null,
    100,
    run?.id,
    ACK_TENTHS + total * DAY_TENTHS,
  );
  const landed = Math.min(
    Math.max(Math.floor((tick - ACK_TENTHS) / DAY_TENTHS), 0),
    total,
  );
  const shown = run?.stoppedAt ?? landed;
  const running = run !== null && run.stoppedAt === null && landed < total;
  const phase = !run
    ? "idle"
    : run.stoppedAt !== null
      ? "stopped"
      : running
        ? "waiting"
        : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={REQUESTS.map((request) => request.prompt)}
      placeholder="Or ask for another follow-up"
      hint="Ask for something to be checked later. The thread skips ahead a day at a time."
      prompt={run?.request.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          request: requestFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: landed })
      }
    >
      {run && (
        <>
          {tick >= ACK_TENTHS && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {run.request.ack}
            </p>
          )}
          {shown > 0 && (
            <DaySeparator
              messages={run.request.followUps
                .slice(0, shown)
                .map((message, index) => ({
                  ...message,
                  id: String(index),
                  role: "assistant",
                }))}
              className="fade-in animate-in duration-500"
            />
          )}
          {run.stoppedAt !== null && (
            <p className="text-muted-foreground text-sm">
              Cancelled the rest of the follow-ups.
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
