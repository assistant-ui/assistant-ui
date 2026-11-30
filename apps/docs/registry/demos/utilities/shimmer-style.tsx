"use client";

import { useState, type CSSProperties } from "react";
import {
  field,
  fieldInteractive,
  mono,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

const DURATIONS = [600, 1000, 2400] as const;

type Duration = (typeof DURATIONS)[number];

const sweepBar =
  "animate-shimmer bg-[linear-gradient(90deg,transparent_30%,color-mix(in_oklab,var(--foreground)_10%,transparent)_50%,transparent_70%)] bg-[length:200%_100%] motion-reduce:animate-none motion-reduce:bg-none";

const sweepText =
  "animate-shimmer bg-[linear-gradient(90deg,var(--muted-foreground)_40%,var(--foreground)_50%,var(--muted-foreground)_60%)] bg-[length:200%_100%] bg-clip-text text-transparent motion-reduce:animate-none motion-reduce:bg-none motion-reduce:text-muted-foreground";

function Choice({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Duration;
  onChange: (value: Duration) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex items-center gap-1">
      {DURATIONS.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === value}
          onClick={() => onChange(option)}
          className={cn(
            mono,
            "focus-visible:ring-foreground/20 rounded-lg px-2.5 py-1 outline-none focus-visible:ring-1",
            option === value
              ? "bg-foreground text-background"
              : cn(fieldInteractive, "text-muted-foreground"),
          )}
        >
          {option}ms
        </button>
      ))}
    </div>
  );
}

export function ShimmerStyleDemo() {
  const [duration, setDuration] = useState<Duration>(1000);
  const [loading, setLoading] = useState(true);
  const style = { "--shimmer-duration": `${duration}ms` } as CSSProperties;

  return (
    <div className="flex w-full max-w-xl flex-col gap-4">
      <div
        style={style}
        aria-busy={loading}
        className={cn(paper, "flex flex-col gap-4 rounded-[20px] p-4")}
      >
        <p className="text-[13.5px]">
          {loading ? (
            <span className={sweepText}>Reading the changelog</span>
          ) : (
            <span className="text-muted-foreground">Read the changelog</span>
          )}
        </p>
        {loading ? (
          <div aria-hidden className="flex flex-col gap-2.5">
            {["w-full", "w-11/12", "w-2/3"].map((width) => (
              <div
                key={width}
                className={cn(field, sweepBar, "h-3 rounded-full", width)}
              />
            ))}
          </div>
        ) : (
          <p className="text-[13.5px] leading-relaxed">
            Version 4.2 adds thread search, faster cold starts, and a smaller
            composer bundle.
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Choice
          label="Shimmer duration"
          value={duration}
          onChange={setDuration}
        />
        <button
          type="button"
          aria-pressed={loading}
          onClick={() => setLoading((value) => !value)}
          className={cn(
            fieldInteractive,
            "focus-visible:ring-foreground/20 rounded-lg px-3 py-1 text-xs outline-none focus-visible:ring-1",
          )}
        >
          {loading ? "Finish loading" : "Load again"}
        </button>
      </div>

      <dl
        className={cn(
          field,
          "grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 rounded-xl p-3",
        )}
      >
        <dt className="text-muted-foreground text-xs">Utility</dt>
        <dd className={mono}>animate-shimmer</dd>
        <dt className="text-muted-foreground text-xs">Keyframes</dt>
        <dd className={mono}>shimmer-sweep, 150% 0 to -100% 0</dd>
        <dt className="text-muted-foreground text-xs">Variable</dt>
        <dd className={mono}>--shimmer-duration: {duration}ms</dd>
      </dl>
    </div>
  );
}
