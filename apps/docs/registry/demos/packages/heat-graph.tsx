"use client";

import { type KeyboardEvent, useMemo, useRef, useState } from "react";
import * as HeatGraph from "heat-graph";
import { RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";

const START = "2025-01-01";
const END = "2025-12-31";

const EMPTY = "color-mix(in oklab, var(--foreground) 7%, transparent)";

const ramp = (color: string) => [
  EMPTY,
  ...[30, 55, 80, 100].map(
    (pct) => `color-mix(in oklab, ${color} ${pct}%, transparent)`,
  ),
];

const PALETTES = [
  { id: "blue", label: "Blue", scale: ramp("oklch(0.62 0.19 258)") },
  { id: "green", label: "Green", scale: ramp("oklch(0.64 0.16 150)") },
  { id: "ink", label: "Ink", scale: ramp("var(--foreground)") },
] as const;

type PaletteId = (typeof PALETTES)[number]["id"];

const keyOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateYear(): Record<string, number> {
  const rand = mulberry32(2025);
  const counts: Record<string, number> = {};
  for (let i = 0; i < 365; i++) {
    const date = new Date(2025, 0, 1 + i);
    const weekend = date.getDay() === 0 || date.getDay() === 6;
    const season = 0.65 + 0.35 * Math.sin((i / 365) * Math.PI * 2 - 1.2);
    const growth = 0.6 + (i / 365) * 0.8;
    const idle = rand() < (weekend ? 0.55 : 0.12);
    const base = (weekend ? 3 : 11) * season * growth;
    const count = idle ? 0 : Math.round(base * (0.4 + rand() * 1.2));
    if (count > 0) counts[keyOf(date)] = count;
  }
  return counts;
}

const SEED = generateYear();

const overviewDayFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
});

const runs = (n: number) => `${n} ${n === 1 ? "run" : "runs"}`;

export function HeatGraphDemo() {
  const [counts, setCounts] = useState(SEED);
  const [palette, setPalette] = useState<PaletteId>("blue");
  const [focusKey, setFocusKey] = useState("2025-12-31");
  const [readout, setReadout] = useState<string | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const paletteRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const data = useMemo(
    () => Object.entries(counts).map(([date, count]) => ({ date, count })),
    [counts],
  );
  const total = useMemo(
    () => Object.values(counts).reduce((sum, n) => sum + n, 0),
    [counts],
  );
  const edited = counts !== SEED;
  const scale = PALETTES.find((p) => p.id === palette)!.scale;

  const addRun = (date: Date) => {
    const key = keyOf(date);
    const next = (counts[key] ?? 0) + 1;
    setCounts((prev) => ({ ...prev, [key]: (prev[key] ?? 0) + 1 }));
    setReadout(`${overviewDayFormat.format(date)}: ${runs(next)}`);
  };

  const onCellKeyDown = (
    event: KeyboardEvent<HTMLDivElement>,
    cell: HeatGraph.CellData,
  ) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      addRun(cell.date);
      return;
    }
    const offset =
      {
        ArrowLeft: -7,
        ArrowRight: 7,
        ArrowUp: -1,
        ArrowDown: 1,
      }[event.key] ?? 0;
    if (!offset) return;
    event.preventDefault();
    const next = new Date(
      cell.date.getFullYear(),
      cell.date.getMonth(),
      cell.date.getDate() + offset,
    );
    const nextKey = keyOf(next);
    const target = gridRef.current?.querySelector<HTMLElement>(
      `[data-date="${nextKey}"]`,
    );
    if (!target) return;
    setFocusKey(nextKey);
    target.focus();
  };

  const onPaletteKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;
    if (!step) return;
    event.preventDefault();
    const current = PALETTES.findIndex((p) => p.id === palette);
    const next = (current + step + PALETTES.length) % PALETTES.length;
    setPalette(PALETTES[next]!.id);
    paletteRefs.current[next]?.focus();
  };

  return (
    <div className="text-foreground @container flex w-full max-w-2xl flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <p className="text-sm font-medium">Agent runs in 2025</p>
          <p className="text-muted-foreground text-xs tabular-nums">
            {runs(total)}. Click a day to add one.
          </p>
        </div>
        <div className="flex items-center gap-1">
          {edited && (
            <button
              type="button"
              onClick={() => {
                setCounts(SEED);
                setReadout(null);
              }}
              aria-label="Reset activity"
              className="text-muted-foreground hover:text-foreground focus-visible:ring-foreground/20 hover:bg-foreground/[0.06] dark:hover:bg-foreground/[0.09] flex size-7 items-center justify-center rounded-full outline-hidden transition-colors focus-visible:ring-1 motion-reduce:transition-none"
            >
              <RotateCcw className="size-3.5" aria-hidden />
            </button>
          )}
          <div
            role="radiogroup"
            aria-label="Color scale"
            onKeyDown={onPaletteKeyDown}
            className="bg-foreground/[0.04] dark:bg-foreground/[0.06] flex rounded-lg p-0.5 forced-colors:border"
          >
            {PALETTES.map((p, i) => {
              const checked = p.id === palette;
              return (
                <button
                  key={p.id}
                  ref={(node) => {
                    paletteRefs.current[i] = node;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  tabIndex={checked ? 0 : -1}
                  onClick={() => setPalette(p.id)}
                  className={cn(
                    "focus-visible:ring-foreground/20 flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs outline-hidden transition-colors focus-visible:ring-1 motion-reduce:transition-none",
                    checked
                      ? "bg-background text-foreground dark:bg-foreground/[0.1] shadow-xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span
                    aria-hidden
                    className="size-2 rounded-full"
                    style={{ backgroundColor: p.scale[4] }}
                  />
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <HeatGraph.Root
        data={data}
        start={START}
        end={END}
        colorScale={scale}
        className="flex flex-col gap-2"
      >
        <div className="flex gap-2">
          <div className="hidden w-7 shrink-0 flex-col pt-5 @md:flex">
            <div className="grid flex-1 grid-rows-7 gap-[2px] @xl:gap-[3px]">
              <HeatGraph.DayLabels>
                {({ label }) =>
                  label.dayOfWeek % 2 === 1 ? (
                    <span
                      className="text-muted-foreground flex items-center text-xs leading-none"
                      style={{ gridRow: label.row + 1 }}
                    >
                      {HeatGraph.DAY_SHORT[label.dayOfWeek]}
                    </span>
                  ) : null
                }
              </HeatGraph.DayLabels>
            </div>
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div aria-hidden className="relative h-4">
              <HeatGraph.MonthLabels>
                {({ label, totalWeeks }) =>
                  // The first week starts in late December, which would label it beside January.
                  label.column === 0 && label.month !== 0 ? null : (
                    <span
                      className="text-muted-foreground absolute top-0 text-xs leading-none"
                      style={{ left: `${(label.column / totalWeeks) * 100}%` }}
                    >
                      {HeatGraph.MONTH_SHORT[label.month]}
                    </span>
                  )
                }
              </HeatGraph.MonthLabels>
            </div>
            <HeatGraph.Grid
              ref={gridRef}
              role="group"
              aria-label="Daily agent runs in 2025. Use arrow keys to move, Enter to add a run."
              className="gap-[2px] @xl:gap-[3px]"
            >
              {({ cell }) => {
                const key = keyOf(cell.date);
                const label = `${overviewDayFormat.format(cell.date)}: ${runs(cell.count)}`;
                return (
                  <HeatGraph.Cell
                    data-date={key}
                    role="button"
                    tabIndex={key === focusKey ? 0 : -1}
                    aria-label={label}
                    onClick={() => addRun(cell.date)}
                    onKeyDown={(event) => onCellKeyDown(event, cell)}
                    onFocus={() => {
                      setFocusKey(key);
                      setReadout(label);
                    }}
                    className="focus-visible:ring-foreground hover:ring-foreground/30 aspect-square cursor-pointer rounded-[2px] outline-hidden transition-[background-color] duration-200 hover:ring-1 focus-visible:ring-2 motion-reduce:transition-none forced-colors:border"
                  />
                );
              }}
            </HeatGraph.Grid>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 text-xs @md:ps-9">
          <p
            aria-live="polite"
            className="text-muted-foreground min-w-0 truncate tabular-nums"
          >
            {readout ?? "Arrow keys move between days."}
          </p>
          <div className="text-muted-foreground flex shrink-0 items-center gap-1">
            <span className="me-1">Less</span>
            <HeatGraph.Legend>
              {() => (
                <HeatGraph.LegendLevel className="size-2.5 rounded-[2px]" />
              )}
            </HeatGraph.Legend>
            <span className="ms-1">More</span>
          </div>
        </div>

        <HeatGraph.Tooltip
          side="top"
          sideOffset={6}
          className="bg-background border-border/60 dark:bg-popover text-foreground pointer-events-none z-50 rounded-[10px] border px-2.5 py-1.5 text-xs whitespace-nowrap shadow-md"
        >
          {({ cell }) => (
            <span className="tabular-nums">
              {runs(cell.count)}
              <span className="text-muted-foreground">
                {" "}
                on {overviewDayFormat.format(cell.date)}
              </span>
            </span>
          )}
        </HeatGraph.Tooltip>
      </HeatGraph.Root>
    </div>
  );
}

const countFor = (i: number, weekday: number) => {
  const weekend = weekday === 0 || weekday === 6;
  const noise = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
  if (noise < (weekend ? 0.5 : 0.1)) return 0;
  const season = 1 + 0.5 * Math.sin(i / 38);
  return Math.round((weekend ? 3 : 10) * season * (0.3 + noise * 1.4));
};

function seriesEnding(end: Date, days: number): HeatGraph.DataPoint[] {
  return Array.from({ length: days }, (_, k) => {
    const date = new Date(end.getFullYear(), end.getMonth(), end.getDate() - k);
    return { date: keyOf(date), count: countFor(days - k, date.getDay()) };
  });
}

const FIXED_END = new Date(2025, 11, 31);
const FIXED = seriesEnding(FIXED_END, 400);

const quartiles: HeatGraph.ClassifyFn = (counts) => {
  const sorted = counts.filter((c) => c > 0).sort((a, b) => a - b);
  const q = (p: number) => sorted[Math.floor((sorted.length - 1) * p)] ?? 0;
  const cuts = [q(0.25), q(0.5), q(0.75)];
  return (count) =>
    count <= 0 ? 0 : 1 + cuts.filter((cut) => count > cut).length;
};

const LEVELS = {
  three: { label: "3 levels", classify: HeatGraph.autoLevels(3), n: 3 },
  five: { label: "5 levels", classify: HeatGraph.autoLevels(5), n: 5 },
  seven: { label: "7 levels", classify: HeatGraph.autoLevels(7), n: 7 },
  quartiles: { label: "Quartiles", classify: quartiles, n: 5 },
} as const;

type LevelId = keyof typeof LEVELS;

const scaleOf = (n: number) =>
  Array.from({ length: n }, (_, level) =>
    level === 0
      ? "color-mix(in oklab, var(--foreground) 7%, transparent)"
      : `color-mix(in oklab, oklch(0.62 0.19 258) ${Math.round(20 + (80 * level) / (n - 1))}%, transparent)`,
  );

const RANGES = {
  year: { label: "2025", start: "2025-01-01", end: "2025-12-31", weeks: 53 },
  half: {
    label: "Jul to Dec",
    start: "2025-07-01",
    end: "2025-12-31",
    weeks: 27,
  },
  quarter: { label: "Q4", start: "2025-10-01", end: "2025-12-31", weeks: 14 },
  rolling: { label: "Last year", start: undefined, end: undefined, weeks: 53 },
} as const;

type RangeId = keyof typeof RANGES;

type Option<T> = { value: T; label: string };

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step =
      event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const i = options.findIndex((o) => o.value === value);
    const next = (i + step + options.length) % options.length;
    onChange(options[next]!.value);
    refs.current[next]?.focus();
  };
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-muted-foreground text-xs">{label}</span>
      <div
        role="radiogroup"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="bg-foreground/[0.04] dark:bg-foreground/[0.06] flex rounded-lg p-0.5 forced-colors:border"
      >
        {options.map((o, i) => {
          const checked = o.value === value;
          return (
            <button
              key={o.value}
              ref={(node) => {
                refs.current[i] = node;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              onClick={() => onChange(o.value)}
              className={cn(
                "focus-visible:ring-foreground/20 rounded-md px-2 py-0.5 text-xs whitespace-nowrap outline-hidden transition-colors focus-visible:ring-1 motion-reduce:transition-none",
                checked
                  ? "bg-background text-foreground dark:bg-foreground/[0.1] shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const optionsDayFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
});

export function HeatGraphOptionsDemo() {
  const [weekStart, setWeekStart] = useState<HeatGraph.WeekStart>("sunday");
  const [range, setRange] = useState<RangeId>("year");
  const [levels, setLevels] = useState<LevelId>("five");
  const [today, setToday] = useState<Date | null>(null);

  const chooseRange = (next: RangeId) => {
    if (next === "rolling" && !today) setToday(new Date());
    setRange(next);
  };

  const { start, end, weeks } = RANGES[range];
  const data = useMemo(
    () => (range !== "rolling" ? FIXED : today ? seriesEnding(today, 371) : []),
    [range, today],
  );
  const level = LEVELS[levels];
  const scale = useMemo(() => scaleOf(level.n), [level.n]);

  return (
    <div className="text-foreground flex w-full max-w-2xl flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Segmented
          label="Range"
          value={range}
          onChange={chooseRange}
          options={(Object.keys(RANGES) as RangeId[]).map((value) => ({
            value,
            label: RANGES[value].label,
          }))}
        />
        <Segmented
          label="Week starts"
          value={weekStart}
          onChange={setWeekStart}
          options={[
            { value: "sunday", label: "Sun" },
            { value: "monday", label: "Mon" },
          ]}
        />
        <Segmented
          label="Classify"
          value={levels}
          onChange={setLevels}
          options={(Object.keys(LEVELS) as LevelId[]).map((value) => ({
            value,
            label: LEVELS[value].label,
          }))}
        />
      </div>

      <HeatGraph.Root
        data={data}
        weekStart={weekStart}
        classify={level.classify}
        colorScale={scale}
        {...(start && { start })}
        {...(end && { end })}
        className="flex flex-col gap-2"
      >
        <div className="flex gap-2">
          <div className="grid w-7 shrink-0 grid-rows-7 gap-[2px] pt-5">
            <HeatGraph.DayLabels>
              {({ label }) => (
                <span
                  className="text-muted-foreground flex items-center text-xs leading-none"
                  style={{ gridRow: label.row + 1 }}
                >
                  {HeatGraph.DAY_SHORT[label.dayOfWeek]!.slice(0, 2)}
                </span>
              )}
            </HeatGraph.DayLabels>
          </div>
          <div
            className="flex min-w-0 flex-1 flex-col gap-1"
            style={{ maxWidth: weeks * 16 }}
          >
            <div aria-hidden className="relative h-4 overflow-hidden">
              <HeatGraph.MonthLabels>
                {({ label, totalWeeks }) =>
                  label.column === 0 && totalWeeks > 20 ? null : (
                    <span
                      className="text-muted-foreground absolute top-0 text-xs leading-none"
                      style={{ left: `${(label.column / totalWeeks) * 100}%` }}
                    >
                      {HeatGraph.MONTH_SHORT[label.month]}
                    </span>
                  )
                }
              </HeatGraph.MonthLabels>
            </div>
            <HeatGraph.Grid
              role="img"
              aria-label={`Daily runs, ${RANGES[range].label}, ${level.label}`}
              className="gap-[2px]"
            >
              {() => (
                <HeatGraph.Cell className="aspect-square rounded-[2px] transition-[background-color] duration-200 motion-reduce:transition-none forced-colors:border" />
              )}
            </HeatGraph.Grid>
          </div>
        </div>
        <div className="text-muted-foreground flex items-center justify-between gap-3 text-xs">
          <span className="tabular-nums">
            {range === "rolling"
              ? "start and end omitted: the year ending today"
              : `start ${start} · end ${end}`}
          </span>
          <div className="flex items-center gap-1">
            <span className="me-1">Less</span>
            <HeatGraph.Legend>
              {({ item }) => (
                <HeatGraph.LegendLevel
                  title={`Level ${item.level}`}
                  className="size-2.5 rounded-[2px]"
                />
              )}
            </HeatGraph.Legend>
            <span className="ms-1">More</span>
          </div>
        </div>
        <HeatGraph.Tooltip
          side="top"
          sideOffset={6}
          className="bg-background border-border/60 dark:bg-popover text-foreground pointer-events-none z-50 rounded-[10px] border px-2.5 py-1.5 text-xs whitespace-nowrap shadow-md"
        >
          {({ cell }) => (
            <span className="tabular-nums">
              {cell.count} runs · level {cell.level}
              <span className="text-muted-foreground">
                {" "}
                on {optionsDayFormat.format(cell.date)}
              </span>
            </span>
          )}
        </HeatGraph.Tooltip>
      </HeatGraph.Root>
    </div>
  );
}

const STYLES_DATA: HeatGraph.DataPoint[] = Array.from(
  { length: 182 },
  (_, i) => {
    const date = new Date(2025, 6, 1 + i);
    const noise = Math.abs(Math.sin(i * 78.233) * 12345.678) % 1;
    const weekend = date.getDay() === 0 || date.getDay() === 6;
    return {
      date: keyOf(date),
      count:
        noise < 0.12 ? 0 : Math.round((weekend ? 4 : 12) * (0.3 + noise * 1.2)),
    };
  },
);

const WEEKDAY = ramp("oklch(0.64 0.16 150)");
const WEEKEND = ramp("oklch(0.72 0.15 70)");

type Shape = "square" | "dot" | "bar" | "ring";
type Locale = "en" | "fr" | "ja";
type CellSize = "fluid" | "fixed";

const SHAPES: Option<Shape>[] = [
  { value: "square", label: "Squares" },
  { value: "dot", label: "Dots" },
  { value: "bar", label: "Bars" },
  { value: "ring", label: "Rings" },
];
const LOCALES: Option<Locale>[] = [
  { value: "en", label: "English" },
  { value: "fr", label: "Français" },
  { value: "ja", label: "日本語" },
];
const CELL_SIZES: Option<CellSize>[] = [
  { value: "fluid", label: "Fluid" },
  { value: "fixed", label: "10px" },
];

function CellShape({
  shape,
  cell,
}: {
  shape: Shape;
  cell: HeatGraph.CellData;
}) {
  const weekend = cell.date.getDay() === 0 || cell.date.getDay() === 6;
  const color = (weekend ? WEEKEND : WEEKDAY)[cell.level];
  if (shape === "square") {
    return (
      <HeatGraph.Cell
        colorScale={weekend ? WEEKEND : WEEKDAY}
        className="aspect-square rounded-[2px] forced-colors:border"
      />
    );
  }
  const share = cell.level / 4;
  return (
    <HeatGraph.Cell
      style={{ backgroundColor: "transparent" }}
      className="flex aspect-square items-center justify-center"
    >
      {shape === "dot" && (
        <span
          className="block rounded-full"
          style={{
            backgroundColor: cell.level ? color : EMPTY,
            width: `${cell.level ? 40 + share * 60 : 30}%`,
            height: `${cell.level ? 40 + share * 60 : 30}%`,
          }}
        />
      )}
      {shape === "bar" && (
        <span className="flex h-full w-full items-end">
          <span
            className="block w-full rounded-[1px]"
            style={{
              backgroundColor: cell.level ? color : EMPTY,
              height: `${Math.max(12, share * 100)}%`,
            }}
          />
        </span>
      )}
      {shape === "ring" && (
        <span
          className="block size-[80%] rounded-full border-2"
          style={{ borderColor: cell.level ? color : EMPTY }}
        />
      )}
    </HeatGraph.Cell>
  );
}

export function HeatGraphStylesDemo() {
  const [shape, setShape] = useState<Shape>("square");
  const [locale, setLocale] = useState<Locale>("en");
  const [size, setSize] = useState<CellSize>("fluid");

  const formats = useMemo(
    () => ({
      month: new Intl.DateTimeFormat(locale, { month: "short" }),
      weekday: new Intl.DateTimeFormat(locale, { weekday: "short" }),
      day: new Intl.DateTimeFormat(locale, {
        weekday: "long",
        month: "long",
        day: "numeric",
      }),
    }),
    [locale],
  );
  const monthName = (month: number) =>
    locale === "en"
      ? HeatGraph.MONTH_SHORT[month]
      : formats.month.format(new Date(2025, month, 1));
  const dayName = (dayOfWeek: number) =>
    locale === "en"
      ? HeatGraph.DAY_SHORT[dayOfWeek]
      : formats.weekday.format(new Date(2025, 5, 1 + dayOfWeek));

  const fixed = size === "fixed";

  return (
    <div className="text-foreground flex w-full max-w-2xl flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Segmented
          label="Cell"
          options={SHAPES}
          value={shape}
          onChange={setShape}
        />
        <Segmented
          label="Labels"
          options={LOCALES}
          value={locale}
          onChange={setLocale}
        />
        <Segmented
          label="Size"
          options={CELL_SIZES}
          value={size}
          onChange={setSize}
        />
      </div>

      <HeatGraph.Root
        data={STYLES_DATA}
        start="2025-07-01"
        end="2025-12-31"
        weekStart="monday"
        colorScale={WEEKDAY}
        className={cn("flex flex-col gap-2", fixed && "overflow-x-auto")}
      >
        <div className={cn("flex gap-2", fixed ? "w-max" : "max-w-[30rem]")}>
          <div
            className={cn(
              "grid shrink-0 gap-[3px] pt-5",
              fixed ? "grid-rows-[repeat(7,10px)]" : "grid-rows-7",
            )}
          >
            <HeatGraph.DayLabels>
              {({ label }) =>
                label.row % 2 === 0 ? (
                  <span
                    className="text-muted-foreground flex items-center text-xs leading-none"
                    style={{ gridRow: label.row + 1 }}
                  >
                    {dayName(label.dayOfWeek)}
                  </span>
                ) : null
              }
            </HeatGraph.DayLabels>
          </div>
          <div
            className={cn("flex min-w-0 flex-col gap-1", !fixed && "flex-1")}
          >
            <div aria-hidden className="relative h-4">
              <HeatGraph.MonthLabels>
                {({ label, totalWeeks }) =>
                  label.column === 0 && label.month !== 6 ? null : (
                    <span
                      className="text-muted-foreground absolute top-0 text-xs leading-none whitespace-nowrap"
                      style={{ left: `${(label.column / totalWeeks) * 100}%` }}
                    >
                      {monthName(label.month)}
                    </span>
                  )
                }
              </HeatGraph.MonthLabels>
            </div>
            <HeatGraph.Grid
              role="img"
              aria-label="Daily runs from July to December 2025; weekends in amber"
              className="gap-[3px]"
              style={
                fixed
                  ? {
                      gridTemplateColumns: "repeat(27, 10px)",
                      gridTemplateRows: "repeat(7, 10px)",
                    }
                  : undefined
              }
            >
              {({ cell }) => <CellShape shape={shape} cell={cell} />}
            </HeatGraph.Grid>
          </div>
        </div>

        <div className="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
          <div className="flex items-center gap-1">
            <span className="me-1">Weekdays</span>
            <HeatGraph.Legend>
              {() => (
                <HeatGraph.LegendLevel className="size-2.5 rounded-[2px]" />
              )}
            </HeatGraph.Legend>
          </div>
          <div className="flex items-center gap-1">
            <span className="me-1">Weekends</span>
            {WEEKEND.map((color) => (
              <span
                key={color}
                aria-hidden
                className="size-2.5 rounded-[2px]"
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
        </div>

        <HeatGraph.Tooltip
          side="top"
          sideOffset={6}
          className="bg-background border-border/60 dark:bg-popover text-foreground pointer-events-none z-50 rounded-[10px] border px-2.5 py-1.5 text-xs whitespace-nowrap shadow-md"
        >
          {({ cell }) => (
            <span className="tabular-nums">
              {cell.count}
              <span className="text-muted-foreground">
                {" · "}
                {formats.day.format(cell.date)}
              </span>
            </span>
          )}
        </HeatGraph.Tooltip>
      </HeatGraph.Root>
    </div>
  );
}

const TOOLTIP_AGENTS = ["Support", "Research", "Review"] as const;
type Agent = (typeof TOOLTIP_AGENTS)[number];

type Run = { at: string; agent: Agent };

const pad = (n: number) => String(n).padStart(2, "0");

const RUNS: Run[] = (() => {
  const runs: Run[] = [];
  for (let day = 0; day < 92; day++) {
    const date = new Date(2025, 9, 1 + day);
    const weekend = date.getDay() === 0 || date.getDay() === 6;
    const n = Math.round(
      (weekend ? 1 : 6) * (0.4 + (Math.abs(Math.sin(day * 3.7)) % 1) * 1.3),
    );
    for (let k = 0; k < n; k++) {
      const hour = 8 + ((day * 7 + k * 5) % 11);
      const minute = (day * 13 + k * 17) % 60;
      runs.push({
        at: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(hour)}:${pad(minute)}:00`,
        agent: TOOLTIP_AGENTS[(day + k * 2) % 3]!,
      });
    }
  }
  return runs;
})();

const TOOLTIP_DATA: HeatGraph.DataPoint[] = RUNS.map((run) => ({
  date: run.at,
  count: 1,
}));

const BY_DAY = new Map<string, Run[]>();
for (const run of RUNS) {
  const key = run.at.slice(0, 10);
  BY_DAY.set(key, [...(BY_DAY.get(key) ?? []), run]);
}

const SCALE = [
  "color-mix(in oklab, var(--foreground) 7%, transparent)",
  ...[30, 55, 80, 100].map(
    (pct) => `color-mix(in oklab, oklch(0.62 0.19 258) ${pct}%, transparent)`,
  ),
];

const COLORS: Record<Agent, string> = {
  Support: "oklch(0.62 0.19 258)",
  Research: "oklch(0.64 0.16 150)",
  Review: "oklch(0.72 0.15 70)",
};

const tooltipDayFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "short",
  day: "numeric",
});

type Side = "top" | "right" | "bottom" | "left";
type Align = "start" | "center" | "end";
type Offset = "4" | "8" | "16";

function DayCard({ cell }: { cell: HeatGraph.CellData }) {
  const runs = BY_DAY.get(keyOf(cell.date)) ?? [];
  const times = runs.map((r) => r.at.slice(11, 16)).sort();
  return (
    <div className="flex w-48 flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-medium">
          {tooltipDayFormat.format(cell.date)}
        </span>
        <span className="text-muted-foreground tabular-nums">{cell.count}</span>
      </div>
      {runs.length === 0 ? (
        <p className="text-muted-foreground">No runs</p>
      ) : (
        <>
          {TOOLTIP_AGENTS.map((agent) => {
            const n = runs.filter((r) => r.agent === agent).length;
            return (
              <div key={agent} className="flex items-center gap-2">
                <span className="w-16 shrink-0">{agent}</span>
                <span className="bg-foreground/[0.06] h-1.5 flex-1 overflow-hidden rounded-full">
                  <span
                    className="block h-full rounded-full"
                    style={{
                      width: `${(n / runs.length) * 100}%`,
                      backgroundColor: COLORS[agent],
                    }}
                  />
                </span>
                <span className="text-muted-foreground w-4 text-end tabular-nums">
                  {n}
                </span>
              </div>
            );
          })}
          <p className="text-muted-foreground tabular-nums">
            First {times[0]} · last {times[times.length - 1]}
          </p>
        </>
      )}
    </div>
  );
}

export function HeatGraphTooltipDemo() {
  const [side, setSide] = useState<Side>("top");
  const [align, setAlign] = useState<Align>("center");
  const [offset, setOffset] = useState<Offset>("8");

  return (
    <div className="text-foreground flex w-full max-w-2xl flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Segmented
          label="Side"
          value={side}
          onChange={setSide}
          options={[
            { value: "top", label: "Top" },
            { value: "right", label: "Right" },
            { value: "bottom", label: "Bottom" },
            { value: "left", label: "Left" },
          ]}
        />
        <Segmented
          label="Align"
          value={align}
          onChange={setAlign}
          options={[
            { value: "start", label: "Start" },
            { value: "center", label: "Center" },
            { value: "end", label: "End" },
          ]}
        />
        <Segmented
          label="Offset"
          value={offset}
          onChange={setOffset}
          options={[
            { value: "4", label: "4" },
            { value: "8", label: "8" },
            { value: "16", label: "16" },
          ]}
        />
      </div>
      <p className="text-muted-foreground text-xs tabular-nums">
        {RUNS.length} timestamped runs, summed into days by Root. Hover a day.
      </p>
      <HeatGraph.Root
        data={TOOLTIP_DATA}
        start="2025-10-01"
        end="2025-12-31"
        colorScale={SCALE}
        className="flex flex-col gap-1"
      >
        <div className="flex w-full max-w-[18rem] flex-col gap-1">
          <div aria-hidden className="relative h-4">
            <HeatGraph.MonthLabels>
              {({ label, totalWeeks }) =>
                label.column === 0 && label.month !== 9 ? null : (
                  <span
                    className="text-muted-foreground absolute top-0 text-xs leading-none"
                    style={{ left: `${(label.column / totalWeeks) * 100}%` }}
                  >
                    {HeatGraph.MONTH_SHORT[label.month]}
                  </span>
                )
              }
            </HeatGraph.MonthLabels>
          </div>
          <HeatGraph.Grid
            role="img"
            aria-label="Daily runs, October to December 2025"
            className="gap-[3px]"
          >
            {() => (
              <HeatGraph.Cell className="hover:ring-foreground/40 aspect-square rounded-[3px] hover:ring-1 forced-colors:border" />
            )}
          </HeatGraph.Grid>
        </div>
        <HeatGraph.Tooltip
          side={side}
          align={align}
          sideOffset={Number(offset)}
          collisionPadding={8}
          className="bg-background border-border/60 dark:bg-popover text-foreground pointer-events-none z-50 rounded-[10px] border px-3 py-2 text-xs shadow-md"
        >
          {({ cell }) => <DayCard cell={cell} />}
        </HeatGraph.Tooltip>
      </HeatGraph.Root>
    </div>
  );
}
