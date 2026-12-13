"use client";

import { useMemo, type ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { live } from "../elements/surfaces";
import {
  atifLineage,
  atifModels,
  atifTotals,
  atifTokenSides,
  formatCostUsd,
  type AtifTrajectoriesDocument,
} from "./atif";
import { formatDuration } from "../utils/duration";
import { formatTokenCount } from "../utils/tokens";

/** The run at a glance, on one line: agent, status, models, tokens, cost and duration. */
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

  const tokens = atifTokenSides(
    totals.total_input_tokens,
    totals.total_output_tokens,
  );
  const facts = [
    models.length > 0 ? models.join(", ") : undefined,
    tokens,
    totals.total_cache_read_tokens === undefined
      ? undefined
      : `${formatTokenCount(totals.total_cache_read_tokens)} cached`,
    totals.total_cost_usd === undefined
      ? undefined
      : formatCostUsd(totals.total_cost_usd),
    totals.total_duration_ms === undefined
      ? undefined
      : formatDuration(totals.total_duration_ms),
    totals.total_steps === undefined
      ? undefined
      : `${totals.total_steps} ${totals.total_steps === 1 ? "step" : "steps"}`,
  ].filter((fact) => fact !== undefined);

  return (
    <div
      data-slot="atif-trace-header"
      className={cn(
        "flex w-full min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[13px]",
        className,
      )}
      {...props}
    >
      <span className="text-foreground/90 min-w-0 truncate font-medium">
        {title ?? agentLabel ?? "Trace"}
      </span>
      {title !== undefined && agentLabel !== undefined ? (
        <span className="text-muted-foreground">{agentLabel}</span>
      ) : null}
      {status && status !== "completed" ? (
        <span
          className={
            status === "running"
              ? live
              : status === "interrupted"
                ? "text-muted-foreground"
                : "text-red-600 dark:text-red-400"
          }
        >
          {status}
        </span>
      ) : null}
      {facts.length > 0 ? (
        <span className="text-muted-foreground tabular-nums">
          {facts.join(" · ")}
        </span>
      ) : null}
    </div>
  );
}
