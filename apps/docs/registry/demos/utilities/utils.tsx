"use client";

import { useState } from "react";
import {
  field,
  fieldInteractive,
  mono,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

const BASE =
  "inline-flex items-center rounded-lg px-3 py-1.5 text-xs font-medium";
const INK = "bg-foreground text-background";
const QUIET = "bg-foreground/[0.06] text-foreground";

type Options = {
  quiet: boolean;
  disabled: boolean;
  compact: boolean;
  pill: boolean;
};

const LABELS: Record<keyof Options, string> = {
  quiet: "Quiet variant",
  disabled: "Disabled",
  compact: "Compact",
  pill: "Pill className",
};

export function UtilsDemo() {
  const [options, setOptions] = useState<Options>({
    quiet: false,
    disabled: false,
    compact: true,
    pill: true,
  });

  const variant = options.quiet ? QUIET : INK;
  const state = { "opacity-50 pointer-events-none": options.disabled };
  const size = [options.compact && "px-2 py-1"];
  const className = options.pill ? "rounded-full" : undefined;

  const merged = cn(BASE, variant, state, size, className);
  const joined = [
    BASE,
    variant,
    options.disabled && "opacity-50 pointer-events-none",
    options.compact && "px-2 py-1",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  const kept = new Set(merged.split(" "));
  const dropped = joined.split(" ").filter((token) => !kept.has(token));

  return (
    <div className="flex w-full max-w-xl flex-col gap-4">
      <div
        role="group"
        aria-label="Inputs"
        className="flex flex-wrap items-center gap-1.5"
      >
        {(Object.keys(LABELS) as (keyof Options)[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={options[key]}
            onClick={() =>
              setOptions((prev) => ({ ...prev, [key]: !prev[key] }))
            }
            className={cn(
              "focus-visible:ring-foreground/20 rounded-lg px-2.5 py-1 text-xs outline-none focus-visible:ring-1",
              options[key]
                ? "bg-foreground text-background"
                : cn(fieldInteractive, "text-muted-foreground"),
            )}
          >
            {LABELS[key]}
          </button>
        ))}
      </div>

      <div className="flex min-h-14 items-center justify-center">
        <span className={merged}>Deploy preview</span>
      </div>

      <div className={cn(field, "flex flex-col gap-3 rounded-xl p-3")}>
        <div className="flex flex-col gap-1">
          <span className="text-muted-foreground text-xs">Call</span>
          <pre className={cn(mono, "break-words whitespace-pre-wrap")}>
            <code>
              {`cn(base, ${options.quiet ? "quiet" : "ink"}, { "opacity-50 pointer-events-none": ${options.disabled} }, [${options.compact ? '"px-2 py-1"' : "false"}], ${className ? `"${className}"` : "undefined"})`}
            </code>
          </pre>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-muted-foreground text-xs">Returns</span>
          <pre className={cn(mono, "break-words whitespace-pre-wrap")}>
            <code>{`"${merged}"`}</code>
          </pre>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-muted-foreground text-xs">
            Dropped as conflicts
          </span>
          <pre
            className={cn(
              mono,
              "text-muted-foreground break-words whitespace-pre-wrap",
            )}
          >
            <code>{dropped.length ? dropped.join(" ") : "none"}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
