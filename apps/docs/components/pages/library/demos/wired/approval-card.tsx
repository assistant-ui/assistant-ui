"use client";

import { useState, type ReactNode } from "react";
import { DatabaseIcon, Trash2Icon } from "lucide-react";
import { ApprovalCard } from "@/components/assistant-ui/elements/approval-card";
import {
  WiredThread,
  useTicks,
  useWiredLook,
  useWiredStatus,
} from "./wired-thread";

const RUN_TICKS = 18;

type Request = {
  prompt: string;
  title: string;
  subtitle: string;
  command?: string;
  description?: string;
  details?: readonly { label: string; value: string }[];
  icon?: ReactNode;
  allowLabel?: string;
  denyLabel?: string;
  done: string;
  denied: string;
};

const COMMANDS: readonly Request[] = [
  {
    prompt: "Run the tests",
    title: "Run command",
    subtitle: "The agent wants to run a shell command",
    command: "pnpm vitest run --changed",
    done: "12 tests ran and all of them pass.",
    denied: "Okay, I won't run them. The change is untested.",
  },
  {
    prompt: "Push my branch",
    title: "Run command",
    subtitle: "The agent wants to push to the remote",
    command: "git push -u origin fix/composer-draft",
    done: "Pushed fix/composer-draft with 3 commits.",
    denied: "Okay, the branch stays local.",
  },
];

const DESTRUCTIVE: readonly Request[] = [
  {
    prompt: "Delete old conversations",
    title: "Delete 12 archived conversations",
    subtitle: "This action cannot be undone",
    description:
      "The conversations and the files made in them will be removed for good.",
    details: [
      { label: "Conversations", value: "12 archived" },
      { label: "Generated files", value: "38 files" },
    ],
    icon: <Trash2Icon className="size-4" />,
    allowLabel: "Delete conversations",
    denyLabel: "Keep conversations",
    done: "The 12 archived conversations are deleted.",
    denied: "Okay, all 12 conversations are still there.",
  },
  {
    prompt: "Drop the staging table",
    title: "Drop table events_staging",
    subtitle: "This action cannot be undone",
    command: "DROP TABLE events_staging;",
    details: [
      { label: "Rows", value: "1.2 million" },
      { label: "Database", value: "analytics-staging" },
    ],
    icon: <DatabaseIcon className="size-4" />,
    allowLabel: "Drop table",
    denyLabel: "Keep table",
    done: "events_staging is dropped.",
    denied: "Okay, the table is untouched.",
  },
];

const requestFor = (prompt: string, destructive: boolean): Request =>
  (destructive ? DESTRUCTIVE : COMMANDS).find(
    (request) => request.prompt === prompt,
  ) ??
  (destructive
    ? {
        prompt,
        title: "Make a change that cannot be undone",
        subtitle: "This action cannot be undone",
        description: `The agent wants to act on "${prompt}".`,
        icon: <Trash2Icon className="size-4" />,
        done: "Done. The change is made.",
        denied: "Okay, nothing was changed.",
      }
    : {
        prompt,
        title: "Run command",
        subtitle: "The agent wants to run a shell command",
        command: `echo "${prompt.replaceAll('"', "'")}"`,
        done: "Ran it. One line came back.",
        denied: "Okay, I won't run it.",
      });

const STATUS = {
  idle: ["Waiting", "Nothing needs approval yet."],
  request: [
    "Asking",
    "The agent waits for your answer before it runs anything.",
  ],
  running: ["Running", "Approved, so the agent is running it now."],
  done: ["Done", "It ran, and the card keeps a receipt of what happened."],
  denied: ["Denied", "Nothing ran, and the agent carries on without it."],
  stopped: ["Stopped", "It was approved, then stopped before it finished."],
} as const;

/** Ask for something risky, answer the agent's approval request, and see what happens next. */
export function WiredApprovalCard() {
  const destructive = useWiredLook() === "destructive";
  const [allowed, setAllowed] = useState<ReadonlySet<string>>(new Set());
  const [run, setRun] = useState<{
    id: number;
    destructive: boolean;
    request: Request;
    decision: "pending" | "once" | "always" | "denied";
    /** Whether the request was let through by an earlier "Always allow". */
    preapproved: boolean;
    stopped: boolean;
  } | null>(null);
  const shown = run?.destructive === destructive ? run : null;
  const approved =
    shown !== null &&
    (shown.decision === "once" || shown.decision === "always");
  const ticks = useTicks(
    approved && !shown.stopped,
    100,
    `${shown?.id}:${shown?.decision}`,
    RUN_TICKS,
  );
  const running = approved && !shown.stopped && ticks < RUN_TICKS;
  const phase = !shown
    ? "idle"
    : shown.decision === "pending"
      ? "request"
      : shown.decision === "denied"
        ? "denied"
        : shown.stopped
          ? "stopped"
          : running
            ? "running"
            : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  const decide = (decision: "once" | "always" | "denied") =>
    setRun((current) => current && { ...current, decision });

  return (
    <WiredThread
      starters={(destructive ? DESTRUCTIVE : COMMANDS).map(
        (request) => request.prompt,
      )}
      placeholder="Or ask for something else"
      hint="Ask for something the agent needs your approval to do."
      prompt={shown?.request.prompt ?? null}
      running={running}
      onSend={(prompt) => {
        const request = requestFor(prompt, destructive);
        const preapproved =
          request.command !== undefined && allowed.has(request.command);
        setRun({
          id: (run?.id ?? 0) + 1,
          destructive,
          request,
          decision: preapproved ? "always" : "pending",
          preapproved,
          stopped: false,
        });
      }}
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {shown && (
        <>
          <ApprovalCard
            state={
              phase === "request"
                ? "request"
                : phase === "denied" || phase === "stopped"
                  ? "denied"
                  : phase === "running"
                    ? "running"
                    : "done"
            }
            variant={destructive ? "destructive" : "default"}
            title={shown.request.title}
            subtitle={shown.request.subtitle}
            command={shown.request.command}
            description={shown.request.description}
            details={shown.request.details}
            icon={shown.request.icon}
            allowOnceLabel={shown.request.allowLabel}
            denyLabel={shown.request.denyLabel}
            statusLabel={
              phase === "stopped"
                ? "Stopped"
                : shown.preapproved && running
                  ? "Always allowed, running"
                  : undefined
            }
            onAllowOnce={() => decide("once")}
            onAlwaysAllow={
              destructive || shown.request.command === undefined
                ? undefined
                : () => {
                    const command = shown.request.command;
                    if (command)
                      setAllowed((current) => new Set(current).add(command));
                    decide("always");
                  }
            }
            onDeny={() => decide("denied")}
          />
          {(phase === "done" || phase === "denied" || phase === "stopped") && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {phase === "done"
                ? shown.request.done
                : phase === "denied"
                  ? shown.request.denied
                  : "Stopped before it finished."}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
