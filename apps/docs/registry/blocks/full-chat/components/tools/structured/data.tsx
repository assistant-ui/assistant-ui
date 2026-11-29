"use client";

import type { ToolCallMessagePartProps } from "@assistant-ui/react";
import { useEffect, useState } from "react";
import { ActivityGraph } from "@/components/assistant-ui/elements/activity-graph";
import { Chart } from "@/components/assistant-ui/elements/chart";
import { ComparisonCard } from "@/components/assistant-ui/elements/comparison-card";
import {
  DataTable,
  type DataTableColumn,
  type DataTableFormat,
  type DataTableRow,
} from "@/components/assistant-ui/elements/data-table";
import { NumberTicker } from "@/components/assistant-ui/elements/number-ticker";
import { ScoreBreakdown } from "@/components/assistant-ui/elements/score-breakdown";
import { SpecSheet } from "@/components/assistant-ui/elements/spec-sheet";
import { Timeline } from "@/components/assistant-ui/elements/timeline";
import type {
  ActivityInput,
  ChartInput,
  ComparisonInput,
  FiguresInput,
  ScoreInput,
  SpecInput,
  TableInput,
  TimelineInput,
  WritingActivityResult,
} from "../../../lib/tools/structured";
import { list, num, Pending, str, useReveal, type Streaming } from "./shared";

type Props<T, R = unknown> = ToolCallMessagePartProps<Streaming<T>, R>;

export function ChartTool({ args }: Props<ChartInput>) {
  const points = list(args.points).filter((point) => num(point) !== undefined);
  const visible = useReveal(points.length, 70);
  if (points.length === 0) return <Pending label="Drawing the chart" />;
  return (
    <Chart
      label={str(args.label) ?? ""}
      value={str(args.value) ?? ""}
      delta={str(args.delta)}
      trend={args.trend}
      upIsGood={args.upIsGood}
      variant={args.variant}
      points={points}
      visibleCount={Math.max(1, visible)}
    />
  );
}

/** Starts at the smallest number with as many digits, so every digit rolls. */
function CountUp({ value, label }: { value: number; label: string }) {
  const digits = String(Math.trunc(Math.abs(value))).length;
  const [target, setTarget] = useState<number | undefined>(undefined);
  useEffect(() => {
    const timer = setTimeout(() => setTarget(value), 80);
    return () => clearTimeout(timer);
  }, [value]);
  const start = value === 0 ? 0 : Math.sign(value) * 10 ** (digits - 1);
  return <NumberTicker value={target ?? start} label={label} />;
}

export function FiguresTool({ args }: Props<FiguresInput>) {
  const figures = list(args.figures).flatMap((figure) => {
    const value = num(figure.value);
    return value === undefined
      ? []
      : [{ value, label: str(figure.label) ?? "" }];
  });
  if (figures.length === 0) return <Pending label="Adding it up" />;
  return (
    <div className="flex flex-wrap justify-center gap-x-12 gap-y-6 py-3">
      {figures.map((figure, i) => (
        <CountUp key={i} value={figure.value} label={figure.label} />
      ))}
    </div>
  );
}

function formatOf(
  column: NonNullable<Streaming<TableInput["columns"][number]>>,
): DataTableFormat | undefined {
  switch (column.type) {
    case "number":
      return { kind: "number", unit: str(column.unit) };
    case "currency":
      return { kind: "currency", currency: str(column.currency) ?? "USD" };
    case "percent":
      return { kind: "percent", basis: "unit" };
    case "date":
      return { kind: "date" };
    case "badge":
      return { kind: "badge" };
    default:
      return { kind: "text" };
  }
}

export function TableTool({ args }: Props<TableInput>) {
  const columns: DataTableColumn[] = list(args.columns).flatMap((column) => {
    const key = str(column.key);
    if (!key) return [];
    return [
      {
        key,
        label: str(column.label) ?? key,
        format: formatOf(column),
        align: column.align,
      },
    ];
  });
  const rows: DataTableRow[] = list(args.rows).map((row) =>
    Object.fromEntries(
      Object.entries(row).filter(
        ([, value]) =>
          typeof value === "string" ||
          typeof value === "number" ||
          value === null,
      ),
    ),
  );
  if (columns.length === 0) return <Pending label="Building the table" />;
  return (
    <DataTable
      columns={columns}
      rows={rows}
      caption={str(args.caption)}
      emptyMessage="Adding rows"
    />
  );
}

export function ComparisonTool({ args }: Props<ComparisonInput>) {
  const options = list(args.options).flatMap((option) => {
    const id = str(option.id);
    const name = str(option.name);
    if (!id || !name) return [];
    return [
      {
        id,
        name,
        headline: str(option.headline) ?? "",
        traits: (option.traits ?? []).map((trait) => str(trait) ?? false),
      },
    ];
  });
  if (options.length === 0) return <Pending label="Lining up the options" />;
  return (
    <ComparisonCard
      traitLabels={list(args.traitLabels)}
      options={options}
      recommendedId={str(args.recommendedId) ?? ""}
      reason={str(args.reason) ?? ""}
    />
  );
}

export function TimelineTool({ args }: Props<TimelineInput>) {
  const events = list(args.events).flatMap((event, i) => {
    const title = str(event.title);
    if (!title) return [];
    return [
      {
        id: String(i),
        when: event.when ?? "past",
        time: str(event.time) ?? "",
        title,
        ...(event.detail ? { detail: event.detail } : {}),
      },
    ];
  });
  const visible = useReveal(events.length, 160);
  if (events.length === 0) return <Pending label="Placing the events" />;
  return <Timeline events={events} visibleCount={visible} />;
}

export function SpecSheetTool({ args }: Props<SpecInput>) {
  const rows = list(args.rows).flatMap((row) => {
    const label = str(row.label);
    const value = str(row.value);
    if (!label || value === undefined) return [];
    return [{ label, value, ...(row.emphasis ? { emphasis: true } : {}) }];
  });
  const visible = useReveal(rows.length, 80);
  if (!args.title) return <Pending label="Writing up the specs" />;
  return (
    <SpecSheet
      title={args.title}
      {...(args.subtitle ? { subtitle: args.subtitle } : {})}
      rows={rows}
      visibleCount={visible}
    />
  );
}

export function ScoreTool({ args }: Props<ScoreInput>) {
  const criteria = list(args.criteria).flatMap((criterion) => {
    const label = str(criterion.label);
    const score = num(criterion.score);
    const weight = num(criterion.weight);
    if (!label || score === undefined || weight === undefined) return [];
    return [
      {
        label,
        score,
        weight,
        ...(criterion.note ? { note: criterion.note } : {}),
      },
    ];
  });
  const visible = useReveal(criteria.length, 180);
  const weights = criteria.reduce((sum, item) => sum + item.weight, 0);
  const total =
    weights > 0
      ? criteria.reduce((sum, item) => sum + item.score * item.weight, 0) /
        weights
      : 0;
  if (criteria.length === 0) return <Pending label="Scoring" />;
  return (
    <ScoreBreakdown
      verdict={str(args.verdict) ?? ""}
      total={total}
      outOf={num(args.outOf) ?? 10}
      criteria={criteria}
      visibleCount={visible}
    />
  );
}

function Activity({ input }: { input: Streaming<ActivityInput> }) {
  const data = list(input.days).flatMap((day) => {
    const date = str(day.date);
    const count = num(day.count);
    return date && count !== undefined ? [{ date, count }] : [];
  });
  const start = str(input.start);
  const end = str(input.end);
  if (!start || !end) return <Pending label="Laying out the year" />;
  return (
    <ActivityGraph
      data={data}
      start={start}
      end={end}
      title={str(input.title) ?? ""}
      total={str(input.total) ?? ""}
    />
  );
}

export function ActivityTool({ args }: Props<ActivityInput>) {
  return <Activity input={args} />;
}

export function WritingActivityTool({
  result,
}: Props<{ year: number }, WritingActivityResult>) {
  if (!result) return <Pending label="Reading your writing log" />;
  return <Activity input={result} />;
}
