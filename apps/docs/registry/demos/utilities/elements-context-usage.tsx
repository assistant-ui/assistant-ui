"use client";

import { useId, useState } from "react";
import {
  getBarColor,
  getContextSegments,
  getPercentColor,
  getStrokeColor,
  getUsagePercent,
  type TokenUsage,
} from "@/components/assistant-ui/utils/context-usage";
import {
  field,
  fieldInteractive,
  mono,
  paper,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

const WINDOWS = [128_000, 200_000, 1_000_000] as const;

const RING = 40;
const STROKE = 4;
const RADIUS = (RING - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function usageFor(total: number): TokenUsage {
  const output = Math.round(total * 0.12);
  return {
    totalTokens: total,
    inputTokens: total - output,
    cachedInputTokens: Math.round(total * 0.4),
    outputTokens: output,
    reasoningTokens: Math.round(output * 0.5),
  };
}

const count = (tokens: number) => tokens.toLocaleString("en-US");

export function ElementsContextUsageDemo() {
  const sliderId = useId();
  const [windowSize, setWindowSize] = useState<number>(200_000);
  const [total, setTotal] = useState(141_000);

  const used = Math.min(total, windowSize);
  const usage = usageFor(used);
  const percent = getUsagePercent(usage.totalTokens, windowSize);
  const segments = getContextSegments(usage);

  return (
    <div className="flex w-full max-w-xl flex-col gap-4">
      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor={sliderId} className="text-muted-foreground text-xs">
            Total tokens
          </label>
          <span className={mono}>{count(used)}</span>
        </div>
        <input
          id={sliderId}
          type="range"
          min={0}
          max={windowSize}
          step={windowSize / 200}
          value={used}
          onChange={(event) => setTotal(Number(event.target.value))}
          className="accent-foreground w-full"
        />
        <div
          role="group"
          aria-label="Context window"
          className="flex flex-wrap items-center gap-1"
        >
          {WINDOWS.map((size) => (
            <button
              key={size}
              type="button"
              aria-pressed={size === windowSize}
              onClick={() => setWindowSize(size)}
              className={cn(
                mono,
                "focus-visible:ring-foreground/20 rounded-lg px-2 py-1 outline-none focus-visible:ring-1",
                size === windowSize
                  ? "bg-foreground text-background"
                  : cn(fieldInteractive, "text-muted-foreground"),
              )}
            >
              {count(size)}
            </button>
          ))}
        </div>
      </div>

      <div className={cn(paper, "flex items-center gap-4 rounded-[20px] p-4")}>
        <svg
          aria-hidden
          width={RING}
          height={RING}
          viewBox={`0 0 ${RING} ${RING}`}
          className="shrink-0 -rotate-90"
        >
          <circle
            cx={RING / 2}
            cy={RING / 2}
            r={RADIUS}
            fill="none"
            strokeWidth={STROKE}
            className="stroke-foreground/10"
          />
          <circle
            cx={RING / 2}
            cy={RING / 2}
            r={RADIUS}
            fill="none"
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE * (1 - percent / 100)}
            className={cn(
              getStrokeColor(percent),
              "transition-[stroke-dashoffset] duration-300 motion-reduce:transition-none",
            )}
          />
        </svg>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[13.5px] font-medium">Context</span>
            <span
              className={cn(
                "text-[13px] tabular-nums",
                getPercentColor(percent),
              )}
            >
              {Math.round(percent)}%
            </span>
          </div>
          <div
            role="meter"
            aria-label="Context used"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(percent)}
            className="bg-foreground/[0.08] h-1.5 overflow-hidden rounded-full"
          >
            <div
              className={cn("h-full rounded-full", getBarColor(percent))}
              style={{ width: `${percent}%` }}
            />
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <dl
          className={cn(
            field,
            "grid grid-cols-[minmax(0,1fr)_auto] content-start gap-x-4 gap-y-1.5 rounded-xl p-3",
          )}
        >
          <dt className={cn(mono, "text-muted-foreground")}>getUsagePercent</dt>
          <dd className={mono}>{percent.toFixed(1)}</dd>
          <dt className={cn(mono, "text-muted-foreground")}>getStrokeColor</dt>
          <dd className={mono}>{getStrokeColor(percent)}</dd>
          <dt className={cn(mono, "text-muted-foreground")}>getBarColor</dt>
          <dd className={mono}>{getBarColor(percent)}</dd>
          <dt className={cn(mono, "text-muted-foreground")}>getPercentColor</dt>
          <dd className={mono}>{getPercentColor(percent)}</dd>
        </dl>
        <div className={cn(field, "flex flex-col gap-1.5 rounded-xl p-3")}>
          <span className={cn(mono, "text-muted-foreground")}>
            getContextSegments
          </span>
          <ul className="flex flex-col gap-1">
            {segments.length === 0 ? (
              <li className="text-muted-foreground text-xs">No segments</li>
            ) : (
              segments.map((segment) => (
                <li
                  key={segment.label}
                  className="flex items-baseline justify-between gap-3 text-xs"
                >
                  <span>{segment.label}</span>
                  <span className="tabular-nums">{count(segment.tokens)}</span>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>
      <p className="text-muted-foreground text-xs">
        Warning from 65%, critical above 85%. Segments with no tokens are left
        out.
      </p>
    </div>
  );
}
