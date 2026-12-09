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

/** When an item last changed, in the reader's own time zone once the page is running. */
export function UpdatedBadge({ time }: { time: string }) {
  const label = useSyncExternalStore(
    subscribe,
    () => format(time),
    () => format(time, "UTC"),
  );
  return (
    <time
      dateTime={time}
      className="bg-muted text-muted-foreground shrink-0 rounded-sm px-1.5 py-0.5 text-xs whitespace-nowrap tabular-nums"
    >
      Updated {label}
    </time>
  );
}
