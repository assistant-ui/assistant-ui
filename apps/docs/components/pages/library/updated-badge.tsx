"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

const format = (time: string, timeZone?: string) =>
  new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    ...(timeZone ? { timeZone, timeZoneName: "short" } : {}),
  }).format(new Date(time));

/** A time in the reader's own time zone once the page is running, and in UTC before. */
export function useTimeLabel(time: string) {
  return useSyncExternalStore(
    subscribe,
    () => format(time),
    () => format(time, "UTC"),
  );
}

/** When an item last changed: a badge beside a title, or plain words in a caption. */
export function UpdatedBadge({
  time,
  plain = false,
}: {
  time: string;
  plain?: boolean;
}) {
  const label = useTimeLabel(time);
  return (
    <time
      dateTime={time}
      className={
        plain
          ? "whitespace-nowrap tabular-nums"
          : "bg-muted text-muted-foreground shrink-0 rounded-sm px-1.5 py-0.5 text-xs whitespace-nowrap tabular-nums"
      }
    >
      Updated {label}
    </time>
  );
}
