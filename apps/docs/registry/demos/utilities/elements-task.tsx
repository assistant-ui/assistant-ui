"use client";

import type { ToolCallMessagePartStatus } from "@assistant-ui/react";
import { useState } from "react";
import {
  formatElapsed,
  TASK_PAGE_SIZE,
  taskLabel,
  taskMeta,
  taskStateOf,
  useTaskElapsed,
  type TaskTiming,
  type TaskViewState,
} from "@/components/assistant-ui/utils/task";
import { TaskCard } from "@/components/assistant-ui/elements/task-card";
import {
  fieldInteractive,
  ghostButton,
  inkButton,
  mono,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

type Call = {
  id: string;
  toolName: string;
  args: Record<string, string>;
  status: ToolCallMessagePartStatus;
  isError?: boolean;
  timing?: TaskTiming;
};

const CALLS: Call[] = [
  {
    id: "audit",
    toolName: "Task",
    args: { description: "Audit the checkout flow", subagent_type: "explorer" },
    status: { type: "complete" },
    timing: { startedAt: 0, completedAt: 48_300 },
  },
  {
    id: "search",
    toolName: "web_search",
    args: { query: "Stripe webhook retry policy" },
    status: { type: "complete" },
    timing: { startedAt: 0, completedAt: 6_400 },
  },
  {
    id: "deploy",
    toolName: "deploy",
    args: { title: "Approve the production deploy" },
    status: { type: "requires-action", reason: "interrupt" },
  },
  {
    id: "tests",
    toolName: "run_tests",
    args: { name: "Checkout end-to-end tests", model: "haiku" },
    status: { type: "incomplete", reason: "error" },
    timing: { startedAt: 0, completedAt: 125_000 },
  },
  {
    id: "read",
    toolName: "read_file",
    args: { path: "src/cart.ts" },
    status: { type: "complete" },
    isError: true,
    timing: { startedAt: 0, completedAt: 400 },
  },
  {
    id: "notes",
    toolName: "Task",
    args: { prompt: "Draft the release notes", agent: "writer" },
    status: { type: "incomplete", reason: "cancelled" },
  },
];

function TaskRow({
  call,
  onFinish,
  onCancel,
}: {
  call: Call;
  onFinish?: (() => void) | undefined;
  onCancel?: (() => void) | undefined;
}) {
  const state: TaskViewState = taskStateOf(call.status, call.isError);
  const elapsedMs = useTaskElapsed(call.timing, state === "working");

  return (
    <TaskCard
      label={taskLabel(call.toolName, call.args)}
      meta={taskMeta(call.args)}
      state={state}
      elapsed={elapsedMs === undefined ? undefined : formatElapsed(elapsedMs)}
      className="max-w-none"
      actions={
        state === "working" && onFinish && onCancel ? (
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={onCancel}
              className={cn(ghostButton, "h-7 rounded-lg px-2.5 text-xs")}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onFinish}
              className={cn(inkButton, "h-7 rounded-lg px-2.5 text-xs")}
            >
              Finish
            </button>
          </div>
        ) : undefined
      }
    >
      <pre className={cn(mono, "text-muted-foreground whitespace-pre-wrap")}>
        <code>
          {JSON.stringify(
            {
              toolName: call.toolName,
              args: call.args,
              status: call.status,
              ...(call.isError ? { isError: true } : {}),
            },
            null,
            2,
          )}
        </code>
      </pre>
      <p className={cn(mono, "text-muted-foreground")}>
        taskStateOf → &quot;{state}&quot;
      </p>
    </TaskCard>
  );
}

export function ElementsTaskDemo() {
  const [live, setLive] = useState<Call | null>(null);
  const [visible, setVisible] = useState(TASK_PAGE_SIZE);

  const start = () =>
    setLive({
      id: "live",
      toolName: "Task",
      args: { task: "Summarize the open issues", subagentType: "triage" },
      status: { type: "running" },
      timing: { startedAt: Date.now() },
    });
  const settle = (status: ToolCallMessagePartStatus) =>
    setLive((call) =>
      call?.timing
        ? {
            ...call,
            status,
            timing: { ...call.timing, completedAt: Date.now() },
          }
        : call,
    );

  const calls = live ? [live, ...CALLS] : CALLS;
  const shown = calls.slice(0, visible);
  const hidden = calls.length - shown.length;
  const running = live?.status.type === "running";

  return (
    <div className="flex w-full max-w-xl flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <span className="text-muted-foreground text-xs tabular-nums">
          {calls.length} tool calls, {TASK_PAGE_SIZE} per page
        </span>
        <button
          type="button"
          disabled={running}
          onClick={start}
          className={cn(
            fieldInteractive,
            "focus-visible:ring-foreground/20 rounded-lg px-2.5 py-1 text-xs outline-none focus-visible:ring-1 disabled:opacity-50",
          )}
        >
          {live ? "Start another task" : "Start a task"}
        </button>
      </div>
      <ul className="flex flex-col gap-2">
        {shown.map((call) => (
          <li
            key={
              call.id === "live" ? `live-${call.timing?.startedAt}` : call.id
            }
          >
            <TaskRow
              call={call}
              onFinish={
                call.id === "live"
                  ? () => settle({ type: "complete" })
                  : undefined
              }
              onCancel={
                call.id === "live"
                  ? () => settle({ type: "incomplete", reason: "cancelled" })
                  : undefined
              }
            />
          </li>
        ))}
      </ul>
      {hidden > 0 ? (
        <button
          type="button"
          onClick={() => setVisible((count) => count + TASK_PAGE_SIZE)}
          className={cn(ghostButton, "h-8 self-start rounded-lg px-3 text-xs")}
        >
          Show {Math.min(hidden, TASK_PAGE_SIZE)} more
        </button>
      ) : visible > TASK_PAGE_SIZE ? (
        <button
          type="button"
          onClick={() => setVisible(TASK_PAGE_SIZE)}
          className={cn(ghostButton, "h-8 self-start rounded-lg px-3 text-xs")}
        >
          Show fewer
        </button>
      ) : null}
    </div>
  );
}
