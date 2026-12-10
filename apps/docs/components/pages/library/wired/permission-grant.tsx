"use client";

import { useState } from "react";
import {
  PermissionGrant,
  type GrantScope,
} from "@/components/assistant-ui/elements/permission-grant";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const ASK_TENTHS = 12;
const WORK_TENTHS = 14;

type Task = {
  prompt: string;
  capability: string;
  requester: string;
  reach: readonly string[];
  working: string;
  reply: string;
  denied: string;
};

const TASKS: readonly Task[] = [
  {
    prompt: "Clear the build folders",
    capability: "Filesystem access",
    requester: "filesystem-mcp",
    reach: [
      "Read and write files under ~/acme-web",
      "Run commands you have already approved",
      "No network access",
    ],
    working: "Removing dist and .next",
    reply: "Removed dist and .next. That freed 412 MB.",
    denied: "Left the folders alone. Nothing was deleted.",
  },
  {
    prompt: "What's on my calendar Friday?",
    capability: "Calendar read access",
    requester: "google-calendar",
    reach: [
      "Read events on your primary calendar",
      "No access to create or change events",
    ],
    working: "Reading Friday's events",
    reply:
      "Friday has three meetings: standup at 9:30, design review at 1, and a 1:1 at 4.",
    denied:
      "Without calendar access I can't see Friday. You can paste the events instead.",
  },
  {
    prompt: "Post the summary to #releases",
    capability: "Post to Slack",
    requester: "slack-mcp",
    reach: [
      "Post messages as you in channels you are in",
      "No access to direct messages",
    ],
    working: "Posting to #releases",
    reply: "Posted to #releases.",
    denied: "Not posted. The summary is still here if you want to copy it.",
  },
];

const taskFor = (prompt: string): Task =>
  TASKS.find((task) => task.prompt === prompt) ?? {
    prompt,
    capability: "Web access",
    requester: "fetch-mcp",
    reach: ["Fetch public web pages", "No access to pages behind a sign-in"],
    working: "Searching the web",
    reply: "Found two pages about it. Neither changes the answer above.",
    denied: "Answering from what I already know, without the web.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked for yet."],
  asking: [
    "Asking",
    "The task needs a permission the agent does not have yet.",
  ],
  pending: [
    "Needs permission",
    "Grant it for this session, always, or deny it.",
  ],
  working: ["Working", "The grant is recorded and the task goes ahead."],
  done: ["Done", "The task finished with the access that was granted."],
  denied: ["Denied", "The grant was denied, so the task did not run."],
  stopped: ["Stopped", "The task was stopped before permission was asked."],
} as const;

/** Ask for a task that needs a new permission, then grant it or deny it. */
export function WiredPermissionGrant() {
  const [run, setRun] = useState<{
    id: number;
    task: Task;
    scope: GrantScope | "pending";
    stopped: boolean;
  } | null>(null);
  const tick = useTicks(
    run !== null && !run.stopped,
    100,
    `${run?.id}:${run?.scope}`,
    run?.scope === "pending" ? ASK_TENTHS : WORK_TENTHS,
  );
  const asking =
    run !== null &&
    !run.stopped &&
    run.scope === "pending" &&
    tick < ASK_TENTHS;
  const granted =
    run !== null && run.scope !== "pending" && run.scope !== "denied";
  const working = granted && tick < WORK_TENTHS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : asking
        ? "asking"
        : run.scope === "pending"
          ? "pending"
          : run.scope === "denied"
            ? "denied"
            : working
              ? "working"
              : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={TASKS.map((task) => task.prompt)}
      placeholder="Or ask for something from the web"
      hint="Ask for something the agent needs a new permission for."
      prompt={run?.task.prompt ?? null}
      running={asking || working}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          task: taskFor(prompt),
          scope: "pending",
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run &&
        (phase === "asking" ? (
          <p className="text-muted-foreground text-sm">
            Checking what {run.task.requester} can do
          </p>
        ) : phase === "stopped" && run.scope === "pending" ? (
          <p className="text-muted-foreground text-sm">
            Stopped before anything was asked.
          </p>
        ) : (
          <>
            <PermissionGrant
              capability={run.task.capability}
              requester={run.task.requester}
              reach={run.task.reach}
              scope={run.scope}
              onGrant={(scope) =>
                setRun((current) => current && { ...current, scope })
              }
            />
            {phase === "working" ? (
              <p className="text-muted-foreground text-sm">
                {run.task.working}
              </p>
            ) : phase !== "pending" ? (
              <p className="fade-in animate-in text-sm leading-relaxed duration-500">
                {phase === "stopped"
                  ? "Stopped before the task finished."
                  : phase === "denied"
                    ? run.task.denied
                    : run.task.reply}
              </p>
            ) : null}
          </>
        ))}
    </WiredThread>
  );
}
