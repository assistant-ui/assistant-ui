"use client";

import { useId, useState } from "react";
import { formatTokenCount } from "@/components/assistant-ui/utils/tokens";
import {
  field,
  fieldInteractive,
  mono,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

const PRESETS = [
  950, 48_200, 999_950, 1_234_567, 912_500_000, 2_400_000_000_000,
];

const WINDOW = 200_000;

export function ElementsTokensDemo() {
  const inputId = useId();
  const [text, setText] = useState("48200");
  const tokens = Number(text.replace(/[_,\s]/g, ""));

  return (
    <div className="flex w-full max-w-xl flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor={inputId} className="text-muted-foreground text-xs">
          Token count
        </label>
        <input
          id={inputId}
          inputMode="numeric"
          value={text}
          onChange={(event) => setText(event.target.value)}
          className={cn(
            field,
            mono,
            "focus-visible:ring-foreground/20 w-full rounded-lg px-3 py-2 text-[12px] outline-none focus-visible:ring-1",
          )}
        />
        <div role="group" aria-label="Presets" className="flex flex-wrap gap-1">
          {PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              aria-pressed={tokens === preset}
              onClick={() => setText(String(preset))}
              className={cn(
                mono,
                "focus-visible:ring-foreground/20 rounded-lg px-2 py-1 outline-none focus-visible:ring-1",
                tokens === preset
                  ? "bg-foreground text-background"
                  : cn(fieldInteractive, "text-muted-foreground"),
              )}
            >
              {preset.toLocaleString("en-US")}
            </button>
          ))}
        </div>
      </div>

      <div
        className={cn(
          paper,
          "flex items-baseline justify-between gap-3 rounded-[20px] px-4 py-3",
        )}
      >
        <span className="text-[13.5px]">Context used</span>
        <span className="text-muted-foreground text-[13px] tabular-nums">
          {formatTokenCount(tokens)} / {formatTokenCount(WINDOW)} tokens
        </span>
      </div>

      <dl
        className={cn(
          field,
          "grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 rounded-xl p-3",
        )}
      >
        <dt className={cn(mono, "text-muted-foreground truncate")}>
          formatTokenCount({Number.isNaN(tokens) ? "NaN" : tokens})
        </dt>
        <dd className={cn(mono, "text-end")}>
          &quot;{formatTokenCount(tokens)}&quot;
        </dd>
        <dt className={cn(mono, "text-muted-foreground truncate")}>
          formatTokenCount({WINDOW})
        </dt>
        <dd className={cn(mono, "text-end")}>
          &quot;{formatTokenCount(WINDOW)}&quot;
        </dd>
      </dl>
    </div>
  );
}
