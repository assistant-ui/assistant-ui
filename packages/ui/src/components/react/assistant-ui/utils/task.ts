"use client";

import { useState } from "react";
import type {
  ToolCallMessagePart,
  ToolCallMessagePartStatus,
} from "@assistant-ui/react";
import { useIsomorphicLayoutEffect } from "./useIsomorphicLayoutEffect";
import { taskStateOf as getTaskState, type TaskViewState } from "./task.shared";

export {
  TASK_PAGE_SIZE,
  taskLabel,
  taskMeta,
  formatElapsed,
  type TaskViewState,
} from "./task.shared";

export const taskStateOf: (
  status: ToolCallMessagePartStatus,
  isError?: boolean,
) => TaskViewState = getTaskState;

export type TaskTiming = NonNullable<ToolCallMessagePart["timing"]>;

export function useTaskElapsed(
  timing: TaskTiming | undefined,
  running: boolean,
) {
  const ticking =
    timing !== undefined && timing.completedAt === undefined && running;
  const [now, setNow] = useState<number | undefined>(undefined);

  useIsomorphicLayoutEffect(() => {
    if (!ticking) return undefined;
    // The clock is read only after mount so a prerender never reads it; the
    // layout effect still catches the elapsed value up before the first paint.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [ticking]);

  if (timing === undefined) return undefined;
  if (timing.completedAt !== undefined) {
    return Math.max(0, timing.completedAt - timing.startedAt);
  }
  if (!ticking || now === undefined) return undefined;
  return Math.max(0, now - timing.startedAt);
}
