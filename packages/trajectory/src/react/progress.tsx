"use client";

import { useEffect, useState } from "react";
import {
  CheckIcon,
  CircleCheckIcon,
  CircleDotIcon,
  CircleIcon,
  XIcon,
} from "lucide-react";
import { formatDuration, formatTokenCount, plural } from "../format.ts";
import type { CallNode, Notice, TaskState } from "../tree/nodes.ts";
import { cn } from "./content.tsx";
import { Block, ICON, QUIET_OPACITY, STATE_COLOR } from "./rows.tsx";

/** Now, again each second while `live`. */
function useNow(live: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!live) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [live]);
  return now;
}

const DAY_MS = 86_400_000;

const TASK_CHIP: Record<TaskState["state"], string> = {
  running: "text-muted-foreground border-border",
  background: "text-muted-foreground border-border",
  done: "text-emerald-600 dark:text-emerald-400 border-emerald-600/30 dark:border-emerald-400/30",
  failed:
    "text-red-600 dark:text-red-400 border-red-600/30 dark:border-red-400/30",
};

const TASK_WORD: Partial<Record<TaskState["state"], string>> = {
  background: "in the background",
};

/** A subagent's state as a chip: running for how long so far, in the background, or done or failed after how long. */
export function TaskChip({ task }: { task: TaskState }) {
  const now = useNow(task.state === "running" && task.since !== undefined);
  const ms =
    task.state === "running"
      ? task.since === undefined
        ? undefined
        : now - task.since
      : task.ms;
  return (
    <span
      data-slot="trajectory-transcript-task-state"
      data-state={task.state}
      className={cn(
        "ms-2 inline-flex items-center gap-1 rounded-full border px-1.5 align-[1px] text-[11px] leading-4 whitespace-nowrap",
        TASK_CHIP[task.state],
      )}
    >
      {task.state === "running" ? (
        <span
          aria-hidden
          className="size-1.5 animate-pulse rounded-full bg-current"
        />
      ) : null}
      {task.word ?? TASK_WORD[task.state] ?? task.state}
      {ms !== undefined && ms >= 0 && ms < DAY_MS
        ? ` · ${formatDuration(task.state === "running" ? Math.floor(ms / 1000) * 1000 : ms)}`
        : null}
    </span>
  );
}

/** A notification's usage in a few words: `3m 05s · 41.2k tokens · 6 tool uses`. */
export const usageLine = (
  notice: Pick<Notice, "ms" | "tokens" | "toolUses" | "usage">,
) =>
  notice.usage ??
  [
    notice.ms === undefined ? undefined : formatDuration(notice.ms),
    notice.tokens === undefined
      ? undefined
      : `${formatTokenCount(notice.tokens)} tokens`,
    notice.toolUses === undefined
      ? undefined
      : plural(notice.toolUses, "tool use"),
  ]
    .filter((fact) => fact !== undefined)
    .join(" · ");

export function Totals({
  line,
  status,
}: {
  line: string[];
  status: string | undefined;
}) {
  if (line.length === 0) return null;
  const failed =
    status === "failed" ||
    status === "cancelled" ||
    status === "max_steps" ||
    status === "context_limit";
  const ended = status !== "running" && status !== "interrupted";
  return (
    <li
      aria-label="The run"
      data-status={failed ? "failed" : ended ? "done" : status}
      className={cn(
        QUIET_OPACITY,
        "text-foreground text-xs transition-opacity duration-150 hover:opacity-100",
      )}
    >
      <Block
        icon={
          failed ? (
            <XIcon className={cn(ICON, STATE_COLOR.failed)} strokeWidth={1.5} />
          ) : ended ? (
            <CheckIcon
              className={cn(
                ICON,
                "text-emerald-600/70 dark:text-emerald-400/70",
              )}
              strokeWidth={1.5}
            />
          ) : (
            <CircleIcon className={ICON} strokeWidth={1.5} />
          )
        }
      >
        {line.join(" · ")}
      </Block>
    </li>
  );
}

export function Todos({ todos }: { todos: NonNullable<CallNode["todos"]> }) {
  return (
    <ul aria-label="Todos" className="ms-[26px] flex flex-col gap-0.5 py-1">
      {todos.map((todo, index) => {
        const done = todo.status === "completed";
        const active = todo.status === "in_progress";
        const Mark = done
          ? CircleCheckIcon
          : active
            ? CircleDotIcon
            : CircleIcon;
        return (
          <li
            key={index}
            data-status={todo.status}
            className={cn(
              "grid grid-cols-[14px_minmax(0,1fr)] items-start gap-2 text-[13px]",
              done && "text-muted-foreground line-through",
              !done && !active && "text-muted-foreground",
            )}
          >
            <span className="flex h-[1lh] items-center">
              <Mark
                className={cn(
                  "size-3.5",
                  done && "text-emerald-600 dark:text-emerald-400",
                  active && "text-foreground",
                )}
                strokeWidth={1.5}
              />
            </span>
            <span className={cn(active && "font-medium")}>{todo.text}</span>
          </li>
        );
      })}
    </ul>
  );
}
