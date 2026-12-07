"use client";

import { useState } from "react";
import { ToolCall } from "@/components/assistant-ui/elements/tool-call";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const RUN_TENTHS = 18;

type Call = {
  prompt: string;
  label: string;
  activeLabel: string;
  query: string;
  request: string;
  result: string;
  failed?: boolean;
  reply: string;
};

const CALLS: readonly Call[] = [
  {
    prompt: "How do drafts persist?",
    label: "Searched the docs",
    activeLabel: "Searching the docs",
    query: "draft persistence",
    request: '{"query": "draft persistence"}',
    result: "3 matches, best hit /docs/runtime/drafts",
    reply:
      "Each thread keeps its own draft in the runtime, so switching threads restores what you had typed.",
  },
  {
    prompt: "Who opened issue #2143?",
    label: "Looked up the issue",
    activeLabel: "Looking up the issue",
    query: "#2143",
    request: '{"repo": "assistant-ui/assistant-ui", "number": 2143}',
    result: '@mgrant opened "Composer loses draft on thread switch" on Oct 2',
    reply: "@mgrant opened it on October 2. It is still open, with 4 comments.",
  },
  {
    prompt: "Check the staging health",
    label: "Pinged staging",
    activeLabel: "Pinging staging",
    query: "staging.acme.dev/health",
    request: '{"url": "https://staging.acme.dev/health"}',
    result: "503 Service Unavailable after 30000ms",
    failed: true,
    reply: "Staging did not answer: the health check returned 503.",
  },
];

const callFor = (prompt: string): Call =>
  CALLS.find((call) => call.prompt === prompt) ?? {
    prompt,
    label: "Searched the docs",
    activeLabel: "Searching the docs",
    query: prompt,
    request: JSON.stringify({ query: prompt }),
    result: "1 match, best hit /docs/getting-started",
    reply: "The getting started guide covers it.",
  };

const STATUS = {
  idle: ["Waiting", "Nothing has been asked yet."],
  running: ["Running", "The call shimmers while the tool works."],
  done: ["Done", "The call settles with a check. Open it to see what it sent."],
  failed: [
    "Failed",
    "The tool returned an error, so the call ends in a cross.",
  ],
  stopped: ["Stopped", "The call was stopped before the tool answered."],
} as const;

/** Ask something a tool can answer, watch the call run, and open it to see the request and result. */
export function WiredToolCall() {
  const [run, setRun] = useState<{
    id: number;
    call: Call;
    open: boolean;
    stopped: boolean;
  } | null>(null);
  const tick = useTicks(run !== null && !run.stopped, 100, run?.id, RUN_TENTHS);
  const running = run !== null && !run.stopped && tick < RUN_TENTHS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : running
        ? "running"
        : run.call.failed
          ? "failed"
          : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={CALLS.map((call) => call.prompt)}
      placeholder="Or ask the docs something"
      hint="Ask something a tool has to look up."
      prompt={run?.call.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          call: callFor(prompt),
          open: false,
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run && (
        <>
          <ToolCall
            label={run.stopped ? "Stopped" : run.call.label}
            activeLabel={run.call.activeLabel}
            query={run.call.query}
            request={run.call.request}
            result={
              run.stopped ? "No result, the call was stopped." : run.call.result
            }
            running={running}
            failed={run.stopped || run.call.failed === true}
            open={run.open}
            onOpenChange={(open) =>
              setRun((current) => current && { ...current, open })
            }
          />
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {run.stopped
                ? "Stopped before the tool answered."
                : run.call.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
