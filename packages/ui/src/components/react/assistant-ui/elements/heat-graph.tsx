"use client";

import * as HeatGraphPrimitive from "heat-graph";
import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { useIsomorphicLayoutEffect } from "../utils/useIsomorphicLayoutEffect";

const LEVEL_TINT = [
  "bg-foreground/[0.06] inset-ring inset-ring-border forced-colors:border",
  "bg-blue-500/25 dark:bg-blue-400/25 forced-color-adjust-none",
  "bg-blue-500/45 dark:bg-blue-400/45 forced-color-adjust-none",
  "bg-blue-500/70 dark:bg-blue-400/70 forced-color-adjust-none",
  "bg-blue-500 dark:bg-blue-400 forced-color-adjust-none",
] as const;

// A date-only string names a local calendar day; one whose fields do not
// round-trip (2025-02-30) names no day at all, matching the primitive.
function parseDataDate(date: HeatGraphPrimitive.DataPoint["date"]): Date {
  if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const [year, month, day] = date.split("-").map(Number);
    const value = new Date(2000, 0, 1);
    value.setFullYear(year!, month! - 1, day);
    return value.getFullYear() === year &&
      value.getMonth() === month! - 1 &&
      value.getDate() === day
      ? value
      : new Date(Number.NaN);
  }
  return new Date(date);
}

export function HeatGraph({ data }: { data: HeatGraphPrimitive.DataPoint[] }) {
  const [today, setToday] = useState<Date>();
  useIsomorphicLayoutEffect(() => {
    setToday(new Date());
  }, [data]);
  const latestDataDate = useMemo(
    () =>
      data.reduce<Date | undefined>((latest, point) => {
        const value = parseDataDate(point.date);
        if (Number.isNaN(value.getTime())) return latest;
        return latest === undefined || value > latest ? value : latest;
      }, undefined),
    [data],
  );
  const end = today ?? latestDataDate;
  if (end === undefined) return <div className="flex flex-col gap-2" />;
  return (
    <HeatGraphPrimitive.Root
      data={data}
      end={end}
      weekStart="monday"
      className="flex flex-col gap-2"
    >
      <div className="flex flex-row-reverse overflow-x-auto">
        <div className="flex min-w-fit grow flex-col gap-2">
          <MonthLabels end={end} />
          <div className="flex gap-2">
            <DayLabels />
            <CellGrid />
          </div>
        </div>
      </div>
      <GraphLegend />
      <CellTooltip />
    </HeatGraphPrimitive.Root>
  );
}

// A month is labelled over the first week that starts in it, so a month whose first week falls before the grid, and a month starting in the current week, stay unlabelled instead of colliding with a neighbour or running past the grid.
function labelsMonth({ date, row }: HeatGraphPrimitive.CellData, end: Date) {
  const weekLater = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + 7,
  );
  return row === 0 && date.getDate() <= 7 && weekLater <= end;
}

function MonthLabels({ end }: { end: Date }) {
  return (
    <HeatGraphPrimitive.Grid
      className="ms-10 h-5 gap-x-[3px] overflow-hidden"
      style={{ gridTemplateRows: "auto" }}
    >
      {({ cell }) =>
        labelsMonth(cell, end) ? (
          <span
            className="text-muted-foreground w-0 text-xs whitespace-nowrap"
            style={{ gridColumn: cell.column + 1, gridRow: 1 }}
          >
            {HeatGraphPrimitive.MONTH_SHORT[cell.date.getMonth()]}
          </span>
        ) : null
      }
    </HeatGraphPrimitive.Grid>
  );
}

function DayLabels() {
  return (
    <div className="flex w-8 shrink-0 flex-col justify-between py-[2px]">
      <HeatGraphPrimitive.DayLabels>
        {({ label }) => (
          <span className="text-muted-foreground flex h-[13px] items-center text-xs">
            {label.row % 2 === 0
              ? HeatGraphPrimitive.DAY_SHORT[label.dayOfWeek]
              : ""}
          </span>
        )}
      </HeatGraphPrimitive.DayLabels>
    </div>
  );
}

function CellGrid() {
  return (
    <HeatGraphPrimitive.Grid className="flex-1 gap-[3px]">
      {({ cell }) => (
        <HeatGraphPrimitive.Cell
          className={cn(
            "aspect-square w-full min-w-[9px] rounded-sm",
            LEVEL_TINT[cell.level] ?? LEVEL_TINT[0],
          )}
        />
      )}
    </HeatGraphPrimitive.Grid>
  );
}

function CellTooltip() {
  return (
    <HeatGraphPrimitive.Tooltip className="bg-foreground text-background pointer-events-none rounded-md px-3 py-1.5 text-xs whitespace-nowrap">
      {({ cell }) => (
        <>
          <strong>{cell.count} contributions</strong> on{" "}
          {cell.date.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
        </>
      )}
    </HeatGraphPrimitive.Tooltip>
  );
}

function GraphLegend() {
  return (
    <div className="text-muted-foreground ms-auto flex items-center gap-1 text-xs">
      <span>Less</span>
      <HeatGraphPrimitive.Legend>
        {({ item }) => (
          <HeatGraphPrimitive.LegendLevel
            className={cn(
              "h-[13px] w-[13px] rounded-sm",
              LEVEL_TINT[item.level] ?? LEVEL_TINT[0],
            )}
          />
        )}
      </HeatGraphPrimitive.Legend>
      <span>More</span>
    </div>
  );
}
