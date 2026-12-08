"use client";

import { useState } from "react";
import type { ToolCallMessagePartStatus } from "@assistant-ui/react";
import {
  ToolFallbackArgs,
  ToolFallbackContent,
  ToolFallbackError,
  ToolFallbackResult,
  ToolFallbackRoot,
  ToolFallbackTrigger,
} from "@/components/assistant-ui/elements/tool-fallback.aui";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const CHARS_PER_TICK = 6;
const RUN_TICKS = 12;

/** A tool call that has no UI of its own, so the fallback draws it. */
type Call = {
  prompt: string;
  toolName: string;
  args: Record<string, unknown>;
  result?: unknown;
  error?: string;
  reply: string;
};

const CALLS: readonly Call[] = [
  {
    prompt: "Look up order 4821",
    toolName: "get_order",
    args: { orderId: "4821", include: ["items", "shipping"] },
    result: {
      status: "shipped",
      carrier: "UPS",
      tracking: "1Z999AA10123456784",
      items: 3,
      eta: "Thursday",
    },
    reply: "Order 4821 shipped with UPS and should arrive Thursday.",
  },
  {
    prompt: "Refund invoice INV-0098",
    toolName: "create_refund",
    args: { invoiceId: "INV-0098", amount: 249, currency: "USD" },
    error: "Invoice INV-0098 was already refunded on 12 Nov.",
    reply: "That invoice was already refunded on 12 Nov, so nothing was sent.",
  },
];

const callFor = (prompt: string): Call =>
  CALLS.find((call) => call.prompt === prompt) ?? {
    prompt,
    toolName: "search_docs",
    args: { query: prompt, limit: 3 },
    result: { matches: 3, top: "guides/getting-started.mdx" },
    reply: "Three pages matched. Getting started is the closest.",
  };

const STATUS = {
  idle: ["Waiting", "No tool has been called yet."],
  running: [
    "Running",
    "The arguments stream in, then the call runs with a spinner on its name.",
  ],
  done: ["Done", "The call returned, and its result sits under the arguments."],
  failed: ["Failed", "The tool reported an error, shown above the arguments."],
  stopped: [
    "Stopped",
    "The run was cancelled before the call returned, so the name is struck through.",
  ],
} as const;

/** Ask for something a tool has no UI for, and watch the fallback show the call, its arguments and what came back. */
export function WiredToolFallback() {
  const [run, setRun] = useState<{
    id: number;
    call: Call;
    stopped: boolean;
  } | null>(null);
  const ticks = useTicks(
    run !== null && !run.stopped,
    100,
    run?.id,
    run
      ? Math.ceil(
          JSON.stringify(run.call.args, null, 2).length / CHARS_PER_TICK,
        ) + RUN_TICKS
      : 0,
  );
  const argsText = run ? JSON.stringify(run.call.args, null, 2) : "";
  const streamTicks = Math.ceil(argsText.length / CHARS_PER_TICK);
  const running =
    run !== null && !run.stopped && ticks < streamTicks + RUN_TICKS;
  const phase = !run
    ? "idle"
    : run.stopped
      ? "stopped"
      : running
        ? "running"
        : run.call.error
          ? "failed"
          : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);
  const status: ToolCallMessagePartStatus =
    phase === "running"
      ? { type: "running" }
      : phase === "stopped"
        ? { type: "incomplete", reason: "cancelled" }
        : phase === "failed"
          ? { type: "incomplete", reason: "error", error: run?.call.error }
          : { type: "complete" };

  return (
    <WiredThread
      starters={CALLS.map((call) => call.prompt)}
      placeholder="Or search the docs"
      hint="Ask for something a tool does, and the call shows up in the reply."
      prompt={run?.call.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          call: callFor(prompt),
          stopped: false,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stopped: true })
      }
    >
      {run && (
        <>
          <ToolFallbackRoot key={run.id} defaultOpen className="w-full">
            <ToolFallbackTrigger
              toolName={run.call.toolName}
              status={status}
              isError={phase === "failed"}
            />
            <ToolFallbackContent>
              <ToolFallbackError status={status} />
              <ToolFallbackArgs
                argsText={argsText.slice(0, ticks * CHARS_PER_TICK)}
              />
              {phase === "done" && (
                <ToolFallbackResult result={run.call.result} />
              )}
            </ToolFallbackContent>
          </ToolFallbackRoot>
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
