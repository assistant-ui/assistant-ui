"use client";

import { useState } from "react";
import {
  DataTable,
  type DataTableColumn,
  type DataTableRow,
  type DataTableSort,
} from "@/components/assistant-ui/elements/data-table";
import { WiredThread, useTicks, useWiredStatus } from "./wired-thread";

const ROW_MS = 350;

/** A question answered by a query, its rows arriving as they are read. */
type Query = {
  prompt: string;
  caption: string;
  rowKey: string;
  columns: readonly DataTableColumn[];
  rows: readonly DataTableRow[];
  defaultSort: DataTableSort;
  reply: string;
};

const QUERIES: readonly Query[] = [
  {
    prompt: "Compare models by price and speed",
    caption: "Model comparison",
    rowKey: "name",
    columns: [
      { key: "name", label: "Model", priority: "primary", width: "34%" },
      {
        key: "context",
        label: "Context",
        format: { kind: "number", compact: true },
      },
      {
        key: "input",
        label: "Input",
        format: { kind: "currency", currency: "USD", decimals: 2 },
      },
      {
        key: "latency",
        label: "Latency",
        format: { kind: "number", unit: "ms" },
      },
    ],
    rows: [
      { name: "Sonnet 4.5", context: 200_000, input: 3, latency: 820 },
      { name: "GPT-5", context: 400_000, input: 5, latency: 690 },
      { name: "Haiku 4.5", context: 200_000, input: 0.8, latency: 420 },
    ],
    defaultSort: { key: "input", direction: "asc" },
    reply: "Haiku is cheapest and fastest; GPT-5 has the longest context.",
  },
  {
    prompt: "Top customers this quarter",
    caption: "Q3 revenue by customer",
    rowKey: "customer",
    columns: [
      { key: "customer", label: "Customer", priority: "primary", width: "36%" },
      {
        key: "revenue",
        label: "Revenue",
        format: { kind: "currency", currency: "USD", compact: true },
      },
      {
        key: "growth",
        label: "vs Q2",
        format: { kind: "delta", decimals: 1, unit: "%" },
      },
      {
        key: "plan",
        label: "Plan",
        format: {
          kind: "badge",
          tones: { Enterprise: "success", Team: "neutral" },
        },
      },
    ],
    rows: [
      {
        customer: "Northwind",
        revenue: 184_000,
        growth: 12.4,
        plan: "Enterprise",
      },
      {
        customer: "Acme Labs",
        revenue: 142_500,
        growth: -3.1,
        plan: "Enterprise",
      },
      { customer: "Brightline", revenue: 61_200, growth: 28, plan: "Team" },
      { customer: "Kestrel AI", revenue: 48_900, growth: 6.7, plan: "Team" },
    ],
    defaultSort: { key: "revenue", direction: "desc" },
    reply: "Northwind leads. Acme Labs is the only one down on Q2.",
  },
];

const queryFor = (prompt: string): Query =>
  QUERIES.find((query) => query.prompt === prompt) ?? {
    prompt,
    caption: "Matching records",
    rowKey: "id",
    columns: [
      { key: "id", label: "ID", priority: "primary" },
      { key: "name", label: "Name" },
    ],
    rows: [],
    defaultSort: { key: "id", direction: "asc" },
    reply: "Nothing matched that. Try one of the questions above.",
  };

const STATUS = {
  idle: ["Waiting", "No query has been run yet."],
  loading: ["Loading", "Rows land in sorted order as the query returns them."],
  done: ["Done", "Every row is in; click a header to sort by it."],
  empty: ["Empty", "The query ran and returned no rows."],
  stopped: ["Stopped", "The query was stopped, so the table is partial."],
} as const;

/** Ask a question that needs a query and get the rows back as a sortable table. */
export function WiredDataTable() {
  const [run, setRun] = useState<{
    id: number;
    query: Query;
    stoppedAt: number | null;
  } | null>(null);
  const total = run?.query.rows.length ?? 0;
  const ticks = useTicks(
    run !== null && run.stoppedAt === null,
    ROW_MS,
    run?.id,
    total,
  );
  const running = run !== null && run.stoppedAt === null && ticks < total;
  const phase = !run
    ? "idle"
    : run.stoppedAt !== null
      ? "stopped"
      : running
        ? "loading"
        : total === 0
          ? "empty"
          : "done";
  const [label, note] = STATUS[phase];
  useWiredStatus(label, note);

  return (
    <WiredThread
      starters={QUERIES.map((query) => query.prompt)}
      placeholder="Or ask for other data"
      hint="Ask a question whose answer is a table."
      prompt={run?.query.prompt ?? null}
      running={running}
      onSend={(prompt) =>
        setRun({
          id: (run?.id ?? 0) + 1,
          query: queryFor(prompt),
          stoppedAt: null,
        })
      }
      onStop={() =>
        setRun((current) => current && { ...current, stoppedAt: ticks })
      }
    >
      {run && (
        <>
          <DataTable
            key={run.id}
            columns={run.query.columns}
            rows={run.query.rows.slice(0, run.stoppedAt ?? ticks)}
            rowKey={run.query.rowKey}
            caption={run.query.caption}
            defaultSort={run.query.defaultSort}
            emptyMessage={running ? "Running the query" : "No rows matched."}
            className="w-full"
          />
          {!running && (
            <p className="fade-in animate-in text-sm leading-relaxed duration-500">
              {phase === "stopped"
                ? "Stopped before every row came back."
                : run.query.reply}
            </p>
          )}
        </>
      )}
    </WiredThread>
  );
}
