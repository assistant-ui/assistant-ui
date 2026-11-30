"use client";

import { cn } from "@/lib/utils";

/** An on/off switch in the Elements' look. */
export function Switch({
  on,
  label,
  describedBy,
  onChange,
  className,
}: {
  on: boolean;
  label: string;
  describedBy?: string;
  onChange: (on: boolean) => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      aria-describedby={describedBy}
      onClick={() => onChange(!on)}
      className={cn(
        "focus-visible:ring-foreground/30 flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 outline-none focus-visible:ring-1 motion-reduce:transition-none",
        on ? "bg-foreground/80" : "bg-foreground/15",
        className,
      )}
    >
      <span
        className={cn(
          "bg-background size-4 rounded-full transition-transform duration-200 motion-reduce:transition-none",
          on && "translate-x-4 rtl:-translate-x-4",
        )}
      />
    </button>
  );
}
