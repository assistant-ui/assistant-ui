"use client";

import { useId, type ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { floating, mono, paper } from "./surfaces";
import { formatDuration } from "../utils/duration";
import { pct, take } from "../utils/range";

export type SpanStatus = "running" | "completed" | "failed";

export interface TraceSpan {
  id: string;
  name: string;
  depth: number;
  startMs: number;
  durationMs: number;
  status: SpanStatus;
  /** The end is inferred rather than recorded; the bar is drawn dashed. */
  estimated?: boolean;
  /**
   * How long the span waited on what led to it before its own work began
   * (the model call that decided on a tool call), drawn lighter at its start.
   */
  leadMs?: number;
  /** Facts shown when the row is hovered or focused. */
  detail?: readonly { label: string; value: string }[];
}

const DASHED =
  "repeating-linear-gradient(90deg,#000 0 4px,transparent 4px 6px)";

const TONE: Record<SpanStatus, string> = {
  running: "bg-blue-500 dark:bg-blue-400",
  completed: "bg-foreground/40",
  failed: "bg-red-500/80",
};

export function TraceWaterfall({
  spans,
  totalMs,
  visibleCount,
  className,
  ...props
}: Omit<
  ComponentProps<"div">,
  "children" | "spans" | "totalMs" | "visibleCount"
> & {
  spans: readonly TraceSpan[];
  totalMs: number;
  visibleCount: number;
}) {
  const span = totalMs || 1;

  return (
    <div
      data-slot="trace-waterfall"
      className={cn(
        paper,
        "@container flex w-full max-w-md flex-col gap-1.5 rounded-2xl p-4",
        className,
      )}

      {...props}
    >
      <div className="flex items-baseline justify-between">
        <span className="text-[13.5px] font-medium">Trace</span>
        <span className={cn(mono, "text-muted-foreground tabular-nums")}>
          {formatDuration(totalMs)}
        </span>
      </div>

      <div className="flex flex-col">
        {take(spans, visibleCount).map((item) => (
          <SpanRow key={item.id} item={item} total={span} />
        ))}
      </div>
    </div>
  );
}

function SpanRow({ item, total }: { item: TraceSpan; total: number }) {
  const detailId = useId();
  const left = pct(item.startMs, total);
  const width = Math.max(1.5, pct(item.durationMs, total));
  const lead = Math.min(
    100,
    item.durationMs > 0 ? pct(item.leadMs ?? 0, item.durationMs) : 0,
  );
  const detail = item.detail ?? [];
  const duration = `${item.estimated ? "~" : ""}${formatDuration(item.durationMs)}`;

  return (
    <div
      tabIndex={detail.length > 0 ? 0 : undefined}
      aria-describedby={detail.length > 0 ? detailId : undefined}
      className="group/span fade-in slide-in-from-left-1 animate-in fill-mode-both focus-visible:ring-foreground/20 hover:bg-foreground/[0.03] relative grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)_3.25rem] items-center gap-2 rounded-md py-px duration-300 outline-none hover:z-20 focus-visible:z-20 focus-visible:ring-1 @lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_3.25rem]"
    >
      <span
        title={item.name}
        className="text-foreground/80 min-w-0 truncate text-xs leading-5"
        style={{ paddingInlineStart: `${item.depth * 0.75}rem` }}
      >
        {item.name}
      </span>
      <span
        role="img"
        aria-label={`${item.status}, starts at ${item.startMs}ms, runs ${item.durationMs}ms${item.leadMs ? `, ${item.leadMs}ms of it before its own work` : ""}${item.estimated ? ", end estimated" : ""}`}
        className="relative flex h-4 min-w-0 items-center"
      >
        <span
          className={cn(
            "absolute h-[7px] rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none",
            TONE[item.status],
            item.status === "running" && "animate-pulse",
            item.estimated &&
              "[mask-image:repeating-linear-gradient(90deg,#000_0_4px,transparent_4px_6px)]",
          )}
          style={{
            insetInlineStart: `${left}%`,
            width: `${width}%`,
            ...(lead > 0
              ? {
                  maskImage: [
                    `linear-gradient(90deg, rgb(0 0 0 / 0.45) ${lead}%, #000 ${lead}%)`,
                    ...(item.estimated ? [DASHED] : []),
                  ].join(", "),
                  maskComposite: "intersect",
                }
              : {}),
          }}
        />
      </span>
      <span className={cn(mono, "text-muted-foreground text-end tabular-nums")}>
        {duration}
      </span>
      {detail.length > 0 ? (
        <dl
          id={detailId}
          className={cn(
            floating,
            "absolute top-full z-10 mt-1 hidden max-w-80 min-w-48 flex-col gap-1 rounded-xl p-2.5 text-xs group-hover/span:flex group-focus-visible/span:flex",
          )}
        >
          {detail.map(({ label, value }) => (
            <div key={label} className="flex min-w-0 gap-3">
              <dt className={cn(mono, "text-muted-foreground shrink-0")}>
                {label}
              </dt>
              <dd className="text-foreground/90 ms-auto min-w-0 truncate text-end">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}
