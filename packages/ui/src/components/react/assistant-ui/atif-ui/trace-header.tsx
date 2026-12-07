"use client";

import { useMemo, type ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { live, mono, paper } from "../elements/surfaces";
import {
  atifLineage,
  atifModels,
  atifTotals,
  formatCostUsd,
  type AtifTrajectoriesDocument,
} from "./atif";
import { formatDuration } from "../utils/duration";
import { formatTokenCount } from "../utils/tokens";

/** The run at a glance: agent, status, models, tokens, cost and duration. */
export function AtifTraceHeader({
  document,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  document: AtifTrajectoriesDocument;
}) {
  const totals = useMemo(() => atifTotals(document), [document]);
  const models = useMemo(() => atifModels(document), [document]);
  const root = useMemo(() => atifLineage(document).roots[0], [document]);
  const agent = root?.trajectory.agent;
  const agentLabel =
    agent === undefined
      ? undefined
      : agent.version
        ? `${agent.name} ${agent.version}`
        : agent.name;
  const title = document.sessions?.[0]?.session.title ?? root?.trajectory.title;
  const status = root?.trajectory.status;

  const tokens =
    totals.total_input_tokens === undefined &&
    totals.total_output_tokens === undefined
      ? undefined
      : `${formatTokenCount(totals.total_input_tokens ?? 0)} in · ${formatTokenCount(totals.total_output_tokens ?? 0)} out`;
  const stats: [label: string, value: string | undefined][] = [
    ["Model", models.length > 0 ? models.join(", ") : undefined],
    ["Tokens", tokens],
    [
      "Cached",
      totals.total_cache_read_tokens === undefined
        ? undefined
        : formatTokenCount(totals.total_cache_read_tokens),
    ],
    [
      "Cost",
      totals.total_cost_usd === undefined
        ? undefined
        : formatCostUsd(totals.total_cost_usd),
    ],
    [
      "Duration",
      totals.total_duration_ms === undefined
        ? undefined
        : formatDuration(totals.total_duration_ms),
    ],
    [
      "Steps",
      totals.total_steps === undefined ? undefined : `${totals.total_steps}`,
    ],
  ];

  return (
    <div
      data-slot="atif-trace-header"
      className={cn(
        paper,
        "flex w-full flex-col gap-3 rounded-2xl p-4",
        className,
      )}
      {...props}
    >
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="min-w-0 truncate text-[13.5px] font-medium">
          {title ?? agentLabel ?? "Trace"}
        </span>
        {title !== undefined && agentLabel !== undefined ? (
          <span className={cn(mono, "text-muted-foreground")}>
            {agentLabel}
          </span>
        ) : null}
        {status ? (
          <span
            className={cn(
              mono,
              status === "completed"
                ? "text-muted-foreground"
                : status === "running"
                  ? live
                  : "text-red-600 dark:text-red-400",
            )}
          >
            {status}
          </span>
        ) : null}
      </div>
      <dl className="flex flex-wrap gap-x-6 gap-y-2">
        {stats.map(([label, value]) =>
          value === undefined ? null : (
            <div key={label} className="flex min-w-0 flex-col gap-0.5">
              <dt className={cn(mono, "text-muted-foreground")}>{label}</dt>
              <dd className="text-foreground/90 truncate text-[13px] tabular-nums">
                {value}
              </dd>
            </div>
          ),
        )}
      </dl>
    </div>
  );
}
