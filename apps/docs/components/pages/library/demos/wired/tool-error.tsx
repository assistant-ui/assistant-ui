"use client";

import { useState } from "react";
import { ToolError } from "@/components/assistant-ui/elements/tool-error";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const CALL_TENTHS = 12;
const MAX_ATTEMPTS = 3;

type Call = {
  prompt: string;
  name: string;
  target: string;
  message: string;
  /** The attempt that gets through. When none does, `reply` is the answer after a skip. */
  okOn: number | null;
  reply: string;
};

const CALLS: readonly Call[] = [
  {
    prompt: "List the open issues",
    name: "fetch",
    target: "https://api.github.com/repos/acme/web/issues",
    message: "ETIMEDOUT after 30000ms",
    okOn: 2,
    reply: "There are 14 open issues. Three are labelled bug.",
  },
  {
    prompt: "Check the status page",
    name: "fetch",
    target: "https://status.acme.dev/api/v2/status.json",
    message: "503 Service Unavailable",
    okOn: null,
    reply: "The status page is down too, so I could not check it.",
  },
  {
    prompt: "Read the deploy log",
    name: "read_file",
    target: "logs/deploy-2026-12-02.log",
    message: "EACCES: permission denied",
    okOn: null,
    reply: "The log is not readable from here, so I left it out.",
  },
];

const callFor = (prompt: string): Call =>
  CALLS.find((call) => call.prompt === prompt) ?? {
    prompt,
    name: "search",
    target: prompt,
    message: "429 Too Many Requests",
    okOn: 2,
    reply:
      "The search went through on the second try. Nothing relevant came back.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  calling: ["Calling", "The tool is running."],
  failed: [
    "Failed",
    "The call failed. Retry it, or skip it and answer without it.",
  ],
  retrying: ["Retrying", "The same call is sent again."],
  exhausted: ["Out of retries", "Every attempt failed, so only Skip is left."],
  ok: ["Recovered", "A retry got through and the answer uses its result."],
  skipped: [
    "Skipped",
    "The call was skipped and the answer goes on without it.",
  ],
  stopped: ["Stopped", "The call was stopped before it came back."],
} as const;

/** Ask for something whose tool call fails, then retry it or skip it. */
export function WiredToolError() {
  const [run, setRun] = useState<{
    id: number;
    call: Call;
    retries: number;
    skipped: boolean;
    stopped: boolean;
  } | null>(null);
  const tick = useTicks(
    run !== null && !run.stopped && !run.skipped,
    100,
    `${run?.id}:${run?.retries}`,
    CALL_TENTHS,
  );
  const busy =
    run !== null && !run.stopped && !run.skipped && tick < CALL_TENTHS;
  const attempt = run ? run.retries + 1 : 0;
  const ok =
    run !== null &&
    !run.stopped &&
    !run.skipped &&
    !busy &&
    run.call.okOn === attempt;
  const failures = run ? (busy || run.stopped ? run.retries : attempt) : 0;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : run.skipped
        ? "skipped"
        : busy
          ? run.retries === 0
            ? "calling"
            : "retrying"
          : ok
            ? "ok"
            : failures >= MAX_ATTEMPTS
              ? "exhausted"
              : "failed";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={CALLS.map((call) => call.prompt)}
      placeholder="Or search for something"
      hint="Ask for something that needs a tool. The tool will fail."
      prompt={run?.call.prompt ?? null}
      running={busy}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          call: callFor(prompt),
          retries: 0,
          skipped: false,
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run &&
        (phase === "calling" ? (
          <p className="text-muted-foreground text-sm">
            Calling {run.call.name}
          </p>
        ) : phase === "stopped" && run.retries === 0 ? (
          <p className="text-muted-foreground text-sm">
            Stopped before the tool answered.
          </p>
        ) : (
          <>
            {!ok && (
              <ToolError
                name={run.call.name}
                target={run.call.target}
                message={run.call.message}
                attempt={failures}
                maxAttempts={MAX_ATTEMPTS}
                retrying={phase === "retrying"}
                {...(phase === "failed" || phase === "exhausted"
                  ? {
                      onRetry: () =>
                        setRun(
                          (current) =>
                            current && {
                              ...current,
                              retries: current.retries + 1,
                            },
                        ),
                      onSkip: () =>
                        setRun(
                          (current) => current && { ...current, skipped: true },
                        ),
                    }
                  : {})}
              />
            )}
            {(ok || phase === "skipped" || phase === "stopped") && (
              <p className="fade-in animate-in text-sm leading-relaxed duration-500">
                {ok
                  ? run.call.reply
                  : phase === "stopped"
                    ? "Stopped before the retry came back."
                    : run.call.okOn === null
                      ? run.call.reply
                      : "Skipped it. I answered without that result."}
              </p>
            )}
          </>
        ))}
    </WiredThread>
  );
}
