"use client";

import "diagrammatic/styles.css";

import {
  type KeyboardEvent,
  useRef,
  useState,
  type ReactNode,
  type CSSProperties,
  useEffect,
  Component,
  useId,
} from "react";
import {
  Line,
  Pie,
  StackedArea,
  StackedBar,
  type Series,
  ABSTRACT_TILES,
  HEX_TILES,
  ArcDiagram,
  Area,
  Bar,
  Beeswarm,
  BoxPlot,
  Bullet,
  Bump,
  Candlestick,
  Chord,
  Choropleth,
  CirclePacking,
  Column,
  ConnectedScatter,
  Contour,
  Dendrogram,
  DifferenceArea,
  DivergingBar,
  DivergingStacked,
  DotMap,
  DotPlot,
  Dumbbell,
  FlowMap,
  Funnel,
  Gantt,
  Gauge,
  GroupedBar,
  Heatmap,
  Hexbin,
  Histogram,
  Horizon,
  Icicle,
  Leaderboard,
  Lollipop,
  Marimekko,
  MirroredArea,
  Network,
  ParallelCoordinates,
  Pictogram,
  PolarArea,
  PopulationPyramid,
  ProgressRing,
  Quadrant,
  Radar,
  RadialBar,
  RangeBar,
  Ridgeline,
  Sankey,
  Scatter,
  Slope,
  Sparkbar,
  Sparkline,
  SplitBar,
  Streamgraph,
  StripPlot,
  Sunburst,
  SymbolMap,
  Tree,
  Treemap,
  Upset,
  Venn,
  Violin,
  Waffle,
  Waterfall,
  WinLoss,
  type Graph,
  type TreeNode,
  DEFAULT_FONT_SIZE,
  type Guide,
  Legend,
  SmallMultiples,
  type TickSpec,
  formatCompact,
  niceTicks,
  truncate,
} from "diagrammatic";
import {
  Fit,
  type MarkDatum,
  Root,
  Tooltip,
  type MarkQuery,
  type RootProps,
  type TooltipProps,
  getSeriesColor,
  IDENTITY,
  type Transform,
  Zoom,
  viewOf,
  zoomAbout,
} from "diagrammatic/interactive";
import { cn } from "@/lib/utils";
import { DotWorldMap, WorldMap, WORLD, WORLD_HEIGHT } from "diagrammatic/world";
import { Minus, Plus, RotateCcw } from "lucide-react";
import {
  CHART_TYPES,
  Chart,
  type ChartSpec,
  validateSpec,
} from "diagrammatic/spec";

const OVERVIEW_WEEKS = Array.from({ length: 10 }, (_, i) => `W${i + 1}`);

const OVERVIEW_SERIES: Series[] = [
  { name: "Support", data: [118, 126, 121, 139, 148, 144, 162, 171, 168, 186] },
  { name: "Research", data: [64, 71, 83, 79, 92, 104, 101, 117, 128, 133] },
  { name: "Code review", data: [42, 40, 51, 58, 55, 63, 72, 70, 81, 94] },
];

const OVERVIEW_TOTALS = OVERVIEW_SERIES.map((s) => ({
  label: s.name,
  value: s.data.reduce((sum, v) => sum + v, 0),
}));

const GRAND_TOTAL = OVERVIEW_TOTALS.reduce((sum, t) => sum + t.value, 0);

const FORMS = [
  { id: "line", label: "Line" },
  { id: "bars", label: "Bars" },
  { id: "area", label: "Area" },
  { id: "donut", label: "Donut" },
] as const;

type Form = (typeof FORMS)[number]["id"];

const SUMMARY =
  "Weekly runs for three agents over ten weeks. All three grow; support stays the largest.";

const number = new Intl.NumberFormat("en-US");

function swatch(k: number) {
  return `var(--dg-c${k + 1})`;
}

function Swatch({ k }: { k: number }) {
  return (
    <span
      aria-hidden
      className="size-2 shrink-0 rounded-full"
      style={{ backgroundColor: swatch(k) }}
    />
  );
}

function WeekRows({ index, active }: { index: number; active?: string }) {
  return (
    <>
      <p className="text-muted-foreground">Week {index + 1}</p>
      {OVERVIEW_SERIES.map((s, k) => (
        <p
          key={s.name}
          className={cn(
            "flex items-center gap-1.5",
            active && active !== s.name && "text-muted-foreground",
          )}
        >
          <Swatch k={k} />
          <span className="me-3">{s.name}</span>
          <span className="ms-auto tabular-nums">
            {number.format(s.data[index] ?? 0)}
          </span>
        </p>
      ))}
    </>
  );
}

function OverviewTooltipBody({
  form,
  datum,
}: {
  form: Form;
  datum: MarkDatum;
}) {
  if (form === "donut") {
    const item = OVERVIEW_TOTALS[datum.index ?? -1];
    if (!item) return null;
    return (
      <p className="flex items-center gap-1.5">
        <Swatch k={datum.index ?? 0} />
        <span className="me-3">{item.label}</span>
        <span className="ms-auto tabular-nums">
          {number.format(item.value)} ·{" "}
          {Math.round((item.value / GRAND_TOTAL) * 100)}%
        </span>
      </p>
    );
  }
  if (form === "area") {
    const k = OVERVIEW_SERIES.findIndex((s) => s.name === datum.series);
    const item = OVERVIEW_TOTALS[k];
    if (!item) return null;
    return (
      <>
        <p className="flex items-center gap-1.5">
          <Swatch k={k} />
          <span className="me-3">{item.label}</span>
          <span className="ms-auto tabular-nums">
            {number.format(item.value)}
          </span>
        </p>
        <p className="text-muted-foreground">Runs over ten weeks</p>
      </>
    );
  }
  if (datum.index === undefined) return null;
  return (
    <WeekRows
      index={datum.index}
      {...(form === "line" && datum.series && { active: datum.series })}
    />
  );
}

function OverviewChart({ form, width }: { form: Form; width: number }) {
  const shared = {
    width,
    height: 196,
    title: "Agent runs per week",
    summary: SUMMARY,
  };
  switch (form) {
    case "line":
      return (
        <Line
          {...shared}
          series={OVERVIEW_SERIES}
          labels={OVERVIEW_WEEKS}
          yTicks={4}
        />
      );
    case "bars":
      return (
        <StackedBar
          {...shared}
          groups={OVERVIEW_WEEKS}
          series={OVERVIEW_SERIES}
          yTicks={4}
        />
      );
    case "area":
      return (
        <StackedArea
          {...shared}
          series={OVERVIEW_SERIES}
          labels={OVERVIEW_WEEKS}
          yTicks={4}
        />
      );
    case "donut":
      return (
        <Pie
          {...shared}
          items={OVERVIEW_TOTALS}
          inner={0.62}
          center={number.format(GRAND_TOTAL)}
          centerLabel="runs"
        />
      );
  }
}

export function DiagrammaticDemo() {
  const [form, setForm] = useState<Form>("line");
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;
    if (!step) return;
    event.preventDefault();
    const current = FORMS.findIndex((f) => f.id === form);
    const next = (current + step + FORMS.length) % FORMS.length;
    setForm(FORMS[next]!.id);
    buttons.current[next]?.focus();
  };

  return (
    <div className="text-foreground flex w-full max-w-2xl flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <p className="text-sm font-medium">Agent runs per week</p>
          <p className="text-muted-foreground text-xs tabular-nums">
            {number.format(GRAND_TOTAL)} runs across three agents
          </p>
        </div>
        <div
          role="radiogroup"
          aria-label="Chart form"
          onKeyDown={onKeyDown}
          className="bg-foreground/[0.04] dark:bg-foreground/[0.06] flex rounded-lg p-0.5 forced-colors:border"
        >
          {FORMS.map((f, i) => {
            const checked = f.id === form;
            return (
              <button
                key={f.id}
                ref={(node) => {
                  buttons.current[i] = node;
                }}
                type="button"
                role="radio"
                aria-checked={checked}
                tabIndex={checked ? 0 : -1}
                onClick={() => setForm(f.id)}
                className={cn(
                  "focus-visible:ring-foreground/20 rounded-md px-2.5 py-1 text-xs outline-hidden transition-colors focus-visible:ring-1 motion-reduce:transition-none",
                  checked
                    ? "bg-background text-foreground dark:bg-foreground/[0.1] shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>
      <Fit initial={560}>
        {({ width }) => (
          <Root
            key={form}
            highlightOnHover={
              form === "line" || form === "area" ? "series" : "index"
            }
            className="[--dg-surface:var(--background)]"
          >
            <OverviewChart form={form} width={width} />
            <Tooltip side="top" sideOffset={12} className="pointer-events-none">
              {({ datum }) => (
                <div className="bg-background border-border/60 dark:bg-popover w-max min-w-36 rounded-[10px] border px-2.5 py-1.5 text-xs shadow-md">
                  <OverviewTooltipBody form={form} datum={datum} />
                </div>
              )}
            </Tooltip>
          </Root>
        )}
      </Fit>
      <table className="sr-only">
        <caption>Agent runs per week</caption>
        <thead>
          <tr>
            <th scope="col">Week</th>
            {OVERVIEW_SERIES.map((s) => (
              <th key={s.name} scope="col">
                {s.name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {OVERVIEW_WEEKS.map((week, i) => (
            <tr key={week}>
              <th scope="row">{week}</th>
              {OVERVIEW_SERIES.map((s) => (
                <td key={s.name}>{s.data[i]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const wave = (n: number, seed: number, base = 40, amp = 18) =>
  Array.from({ length: n }, (_, i) =>
    Math.round(
      base +
        amp * Math.sin(i * 0.7 + seed) +
        (amp / 2) * Math.cos(i * 1.9 + seed * 2) +
        i * (seed % 3),
    ),
  );

const GALLERY_WEEKS = ["W1", "W2", "W3", "W4", "W5", "W6", "W7", "W8"];
const GALLERY_AGENTS = ["Support", "Research", "Review"];
const GALLERY_SERIES: Series[] = GALLERY_AGENTS.map((name, k) => ({
  name,
  data: wave(8, k + 1, 50 - k * 12, 12 - k * 2),
}));
const MODELS = [
  { label: "Opus", value: 412 },
  { label: "Sonnet", value: 338 },
  { label: "Haiku", value: 221 },
  { label: "Local", value: 96 },
];

const points = (n: number, seed: number) =>
  Array.from({ length: n }, (_, i) => {
    const t = i / n;
    return {
      x: Math.round((20 + 70 * t + 9 * Math.sin(i * 2.3 + seed)) * 10) / 10,
      y: Math.round((15 + 55 * t + 14 * Math.cos(i * 1.7 + seed)) * 10) / 10,
    };
  });

const CLOUD = points(120, 1);

const TREE: TreeNode = {
  label: "Tokens",
  children: [
    {
      label: "Support",
      children: [
        { label: "Replies", value: 42 },
        { label: "Triage", value: 18 },
        { label: "Search", value: 12 },
      ],
    },
    {
      label: "Research",
      children: [
        { label: "Browse", value: 30 },
        { label: "Summaries", value: 16 },
      ],
    },
    {
      label: "Review",
      children: [
        { label: "Diffs", value: 22 },
        { label: "Tests", value: 9 },
      ],
    },
  ],
};

const GALLERY_FLOW: Graph = {
  nodes: [
    { id: "chat", label: "Chat" },
    { id: "api", label: "API" },
    { id: "plan", label: "Plan" },
    { id: "tools", label: "Tools" },
    { id: "done", label: "Done" },
    { id: "failed", label: "Failed" },
  ],
  links: [
    { source: "chat", target: "plan", value: 60 },
    { source: "api", target: "plan", value: 30 },
    { source: "plan", target: "tools", value: 70 },
    { source: "plan", target: "done", value: 20 },
    { source: "tools", target: "done", value: 62 },
    { source: "tools", target: "failed", value: 8 },
  ],
};

const NET: Graph = {
  nodes: ["Router", "Search", "Code", "Memory", "Mail", "Docs", "Calendar"].map(
    (id) => ({ id, label: id }),
  ),
  links: [
    { source: "Router", target: "Search" },
    { source: "Router", target: "Code" },
    { source: "Router", target: "Memory" },
    { source: "Router", target: "Mail" },
    { source: "Search", target: "Docs" },
    { source: "Mail", target: "Calendar" },
    { source: "Code", target: "Docs" },
  ],
};

const bins = (seed: number) =>
  Array.from({ length: 12 }, (_, i) =>
    Math.round(30 * Math.exp(-(((i - 4 - seed) / 2.4) ** 2)) + 2),
  );

const tileAt = (i: number) => ABSTRACT_TILES[i % ABSTRACT_TILES.length]!;

type FormEntry = {
  name: string;
  render: (width: number) => ReactNode;
  micro?: boolean;
};

const chart = { aspect: 1.8 };

const FAMILIES: { id: string; label: string; forms: FormEntry[] }[] = [
  {
    id: "time",
    label: "Change over time",
    forms: [
      {
        name: "Line",
        render: (w) => (
          <Line
            {...chart}
            width={w}
            series={GALLERY_SERIES}
            labels={GALLERY_WEEKS}
          />
        ),
      },
      {
        name: "Area",
        render: (w) => (
          <Area
            {...chart}
            width={w}
            data={GALLERY_SERIES[0]!.data}
            labels={GALLERY_WEEKS}
          />
        ),
      },
      {
        name: "StackedArea",
        render: (w) => (
          <StackedArea
            {...chart}
            width={w}
            series={GALLERY_SERIES}
            labels={GALLERY_WEEKS}
          />
        ),
      },
      {
        name: "Streamgraph",
        render: (w) => (
          <Streamgraph
            {...chart}
            width={w}
            series={GALLERY_SERIES}
            labels={GALLERY_WEEKS}
          />
        ),
      },
      {
        name: "MirroredArea",
        render: (w) => (
          <MirroredArea
            {...chart}
            width={w}
            labels={GALLERY_WEEKS}
            up={{ name: "Input", data: GALLERY_SERIES[0]!.data }}
            down={{ name: "Output", data: GALLERY_SERIES[1]!.data }}
          />
        ),
      },
      {
        name: "Slope",
        render: (w) => (
          <Slope
            {...chart}
            width={w}
            labels={["Q1", "Q2"]}
            items={MODELS.map((m, i) => ({
              label: m.label,
              from: m.value,
              to: m.value + (i % 2 ? -60 : 80),
            }))}
          />
        ),
      },
      {
        name: "Bump",
        render: (w) => (
          <Bump
            {...chart}
            width={w}
            labels={["Jan", "Feb", "Mar", "Apr", "May"]}
            series={[
              { name: "Opus", ranks: [2, 1, 1, 2, 1] },
              { name: "Sonnet", ranks: [1, 2, 3, 1, 2] },
              { name: "Haiku", ranks: [3, 3, 2, 3, 3] },
            ]}
          />
        ),
      },
      {
        name: "Candlestick",
        render: (w) => (
          <Candlestick
            {...chart}
            width={w}
            labels={GALLERY_WEEKS}
            data={GALLERY_SERIES[0]!.data.map((v, i) => ({
              open: v,
              close: v + (i % 3 === 0 ? -6 : 5),
              high: v + 9,
              low: v - 9,
            }))}
          />
        ),
      },
      {
        name: "Horizon",
        render: (w) => (
          <Horizon
            {...chart}
            width={w}
            labels={GALLERY_WEEKS}
            series={GALLERY_SERIES.map((s) => ({
              name: s.name,
              data: s.data.map((v) => v - 40),
            }))}
          />
        ),
      },
      {
        name: "Gantt",
        render: (w) => (
          <Gantt
            {...chart}
            width={w}
            labels={["Mon", "Tue", "Wed", "Thu", "Fri"]}
            today={2.5}
            rows={[
              { label: "Plan", from: 0, to: 1.5, state: "done" },
              { label: "Build", from: 1, to: 3.5, state: "active" },
              { label: "Review", from: 3, to: 4.5, state: "planned" },
            ]}
          />
        ),
      },
    ],
  },
  {
    id: "comparison",
    label: "Comparison",
    forms: [
      {
        name: "Bar",
        render: (w) => <Bar {...chart} width={w} items={MODELS} />,
      },
      {
        name: "Column",
        render: (w) => <Column {...chart} width={w} items={MODELS} values />,
      },
      {
        name: "GroupedBar",
        render: (w) => (
          <GroupedBar
            {...chart}
            width={w}
            groups={GALLERY_WEEKS.slice(0, 4)}
            series={GALLERY_SERIES.map((s) => ({
              ...s,
              data: s.data.slice(0, 4),
            }))}
          />
        ),
      },
      {
        name: "StackedBar",
        render: (w) => (
          <StackedBar
            {...chart}
            width={w}
            groups={GALLERY_WEEKS}
            series={GALLERY_SERIES}
          />
        ),
      },
      {
        name: "Lollipop",
        render: (w) => <Lollipop {...chart} width={w} items={MODELS} />,
      },
      {
        name: "DotPlot",
        render: (w) => <DotPlot {...chart} width={w} items={MODELS} />,
      },
      {
        name: "RangeBar",
        render: (w) => (
          <RangeBar
            {...chart}
            width={w}
            items={MODELS.map((m) => ({
              label: m.label,
              from: m.value * 0.6,
              to: m.value,
              at: m.value * 0.8,
            }))}
          />
        ),
      },
      {
        name: "Leaderboard",
        render: (w) => (
          <Leaderboard {...chart} width={w} items={MODELS} showValues />
        ),
      },
      {
        name: "Pictogram",
        render: (w) => (
          <Pictogram
            {...chart}
            width={w}
            items={MODELS}
            unit={50}
            unitLabel="runs"
          />
        ),
      },
      {
        name: "RadialBar",
        render: (w) => (
          <RadialBar
            {...chart}
            width={w}
            items={MODELS.map((m) => ({ ...m, max: 500 }))}
          />
        ),
      },
      {
        name: "PolarArea",
        render: (w) => <PolarArea {...chart} width={w} items={MODELS} />,
      },
    ],
  },
  {
    id: "part",
    label: "Part to whole",
    forms: [
      {
        name: "Pie",
        render: (w) => <Pie {...chart} width={w} items={MODELS} />,
      },
      {
        name: "Waffle",
        render: (w) => <Waffle {...chart} width={w} items={MODELS} />,
      },
      {
        name: "Treemap",
        render: (w) => <Treemap {...chart} width={w} root={TREE} />,
      },
      {
        name: "Sunburst",
        render: (w) => <Sunburst {...chart} width={w} root={TREE} />,
      },
      {
        name: "Icicle",
        render: (w) => <Icicle {...chart} width={w} root={TREE} />,
      },
      {
        name: "CirclePacking",
        render: (w) => <CirclePacking {...chart} width={w} root={TREE} />,
      },
      {
        name: "Marimekko",
        render: (w) => (
          <Marimekko
            {...chart}
            width={w}
            columns={["Chat", "API", "Batch"].map((label, i) => ({
              label,
              width: [50, 30, 20][i]!,
              shares: MODELS.slice(0, 3).map((m, k) => ({
                label: m.label,
                value: 20 + (((i + 1) * (k + 2) * 7) % 40),
              })),
            }))}
          />
        ),
      },
      {
        name: "Funnel",
        render: (w) => (
          <Funnel
            {...chart}
            width={w}
            rates
            items={[
              { label: "Started", value: 1200 },
              { label: "Tool call", value: 860 },
              { label: "Answered", value: 640 },
              { label: "Accepted", value: 410 },
            ]}
          />
        ),
      },
    ],
  },
  {
    id: "distribution",
    label: "Distribution",
    forms: [
      {
        name: "Histogram",
        render: (w) => (
          <Histogram {...chart} width={w} bins={bins(0)} compare={bins(2)} />
        ),
      },
      {
        name: "BoxPlot",
        render: (w) => (
          <BoxPlot
            {...chart}
            width={w}
            groups={GALLERY_AGENTS.map((label, k) => ({
              label,
              low: 120 + k * 40,
              q1: 260 + k * 50,
              median: 340 + k * 60,
              q3: 460 + k * 60,
              high: 720 + k * 80,
            }))}
          />
        ),
      },
      {
        name: "Violin",
        render: (w) => (
          <Violin
            {...chart}
            width={w}
            groups={GALLERY_AGENTS.map((label, k) => ({
              label,
              widths: bins(k - 1).slice(0, 9),
              median: 4 + k,
            }))}
          />
        ),
      },
      {
        name: "Ridgeline",
        render: (w) => (
          <Ridgeline
            {...chart}
            width={w}
            rows={GALLERY_AGENTS.map((label, k) => ({
              label,
              bins: bins(k * 2 - 2),
            }))}
          />
        ),
      },
      {
        name: "Beeswarm",
        render: (w) => (
          <Beeswarm
            {...chart}
            width={w}
            values={CLOUD.slice(0, 60).map((p) => p.y)}
            flag={{ at: 60, label: "p90" }}
          />
        ),
      },
      {
        name: "StripPlot",
        render: (w) => (
          <StripPlot
            {...chart}
            width={w}
            showMean
            rows={GALLERY_AGENTS.map((label, k) => ({
              label,
              values: CLOUD.slice(k * 20, k * 20 + 20).map((p) => p.x),
            }))}
          />
        ),
      },
      {
        name: "PopulationPyramid",
        render: (w) => (
          <PopulationPyramid
            {...chart}
            width={w}
            bands={["<1s", "1–5s", "5–30s", "30s+"]}
            left={{ name: "Cached", data: [40, 32, 18, 6] }}
            right={{ name: "Cold", data: [12, 28, 30, 14] }}
          />
        ),
      },
    ],
  },
  {
    id: "correlation",
    label: "Correlation",
    forms: [
      {
        name: "Scatter",
        render: (w) => (
          <Scatter
            {...chart}
            width={w}
            trend
            points={CLOUD.slice(0, 40)}
            xLabel="Prompt"
            yLabel="Latency"
          />
        ),
      },
      {
        name: "ConnectedScatter",
        render: (w) => (
          <ConnectedScatter
            {...chart}
            width={w}
            points={CLOUD.slice(0, 8).map((p, i) => ({
              ...p,
              label: GALLERY_WEEKS[i]!,
            }))}
          />
        ),
      },
      {
        name: "Hexbin",
        render: (w) => <Hexbin {...chart} width={w} points={CLOUD} />,
      },
      {
        name: "Contour",
        render: (w) => <Contour {...chart} width={w} points={CLOUD} />,
      },
      {
        name: "Heatmap",
        render: (w) => (
          <Heatmap
            {...chart}
            width={w}
            matrix={{
              rows: ["Mon", "Tue", "Wed", "Thu", "Fri"],
              cols: ["6", "9", "12", "15", "18", "21"],
              values: [0, 1, 2, 3, 4].map((r) => wave(6, r, 10, 8)),
            }}
          />
        ),
      },
      {
        name: "Quadrant",
        render: (w) => (
          <Quadrant
            {...chart}
            width={w}
            xLabel="Cost"
            yLabel="Quality"
            points={MODELS.map((m, i) => ({
              label: m.label,
              x: [80, 45, 15, 5][i]!,
              y: [92, 85, 70, 52][i]!,
            }))}
          />
        ),
      },
      {
        name: "ParallelCoordinates",
        render: (w) => (
          <ParallelCoordinates
            {...chart}
            width={w}
            axes={["Speed", "Cost", "Quality", "Context"]}
            records={MODELS.map((m, i) => ({
              name: m.label,
              values: [40 + i * 15, 90 - i * 20, 92 - i * 12, 200 - i * 40],
            }))}
          />
        ),
      },
      {
        name: "Radar",
        render: (w) => (
          <Radar
            {...chart}
            width={w}
            axes={["Speed", "Cost", "Quality", "Context", "Tools"]}
            series={[
              { name: "Opus", data: [60, 40, 95, 90, 92] },
              { name: "Haiku", data: [95, 90, 70, 60, 75] },
            ]}
          />
        ),
      },
    ],
  },
  {
    id: "deviation",
    label: "Deviation",
    forms: [
      {
        name: "DivergingBar",
        render: (w) => (
          <DivergingBar
            {...chart}
            width={w}
            items={MODELS.map((m, i) => ({
              label: m.label,
              value: [12, -8, 5, -14][i]!,
            }))}
          />
        ),
      },
      {
        name: "DivergingStacked",
        render: (w) => (
          <DivergingStacked
            {...chart}
            width={w}
            endLabels={["Unhelpful", "Helpful"]}
            rows={GALLERY_AGENTS.map((label, k) => ({
              label,
              values: [6 + k, 10, 18, 36 - k * 4, 30 + k * 3],
            }))}
          />
        ),
      },
      {
        name: "Dumbbell",
        render: (w) => (
          <Dumbbell
            {...chart}
            width={w}
            fromLabel="Before"
            toLabel="After"
            items={MODELS.map((m) => ({
              label: m.label,
              from: m.value * 0.7,
              to: m.value,
            }))}
          />
        ),
      },
      {
        name: "DifferenceArea",
        render: (w) => (
          <DifferenceArea
            {...chart}
            width={w}
            labels={GALLERY_WEEKS}
            actual={GALLERY_SERIES[0]!}
            reference={{ name: "Plan", data: GALLERY_WEEKS.map(() => 50) }}
          />
        ),
      },
    ],
  },
  {
    id: "flow",
    label: "Flow",
    forms: [
      {
        name: "Sankey",
        render: (w) => <Sankey {...chart} width={w} graph={GALLERY_FLOW} />,
      },
      {
        name: "Chord",
        render: (w) => (
          <Chord
            {...chart}
            width={w}
            groups={GALLERY_AGENTS}
            flows={[
              { from: "Support", to: "Research", value: 12 },
              { from: "Research", to: "Review", value: 8 },
              { from: "Review", to: "Support", value: 5 },
              { from: "Support", to: "Review", value: 6 },
            ]}
          />
        ),
      },
      {
        name: "Waterfall",
        render: (w) => (
          <Waterfall
            {...chart}
            width={w}
            steps={[
              { label: "Budget", value: 100, total: true },
              { label: "Tools", value: -24 },
              { label: "Retries", value: -12 },
              { label: "Cache", value: 18 },
              { label: "Left", value: 82, total: true },
            ]}
          />
        ),
      },
    ],
  },
  {
    id: "network",
    label: "Networks",
    forms: [
      {
        name: "Network",
        render: (w) => <Network {...chart} width={w} graph={NET} />,
      },
      {
        name: "ArcDiagram",
        render: (w) => <ArcDiagram {...chart} width={w} graph={NET} />,
      },
      {
        name: "Tree",
        render: (w) => <Tree {...chart} width={w} root={TREE} />,
      },
      {
        name: "Dendrogram",
        render: (w) => (
          <Dendrogram
            {...chart}
            width={w}
            leaves={["Opus", "Sonnet", "Haiku", "Local"]}
            merges={[
              { a: 0, b: 1, height: 2 },
              { a: 2, b: 3, height: 3 },
              { a: 4, b: 5, height: 6 },
            ]}
          />
        ),
      },
      {
        name: "Venn",
        render: (w) => (
          <Venn
            {...chart}
            width={w}
            a={{ label: "Used tools", value: 620 }}
            b={{ label: "Used memory", value: 410 }}
            overlap={180}
          />
        ),
      },
      {
        name: "Upset",
        render: (w) => (
          <Upset
            {...chart}
            width={w}
            sets={["Search", "Code", "Memory"]}
            intersections={[
              { sets: ["Search"], value: 120 },
              { sets: ["Code"], value: 90 },
              { sets: ["Search", "Code"], value: 64 },
              { sets: ["Search", "Memory"], value: 40 },
              { sets: ["Search", "Code", "Memory"], value: 22 },
            ]}
          />
        ),
      },
    ],
  },
  {
    id: "maps",
    label: "Maps",
    forms: [
      {
        name: "Choropleth",
        render: (w) => (
          <Choropleth
            {...chart}
            width={w}
            values={ABSTRACT_TILES.map((_, i) => (i * 37) % 100)}
          />
        ),
      },
      {
        name: "SymbolMap",
        render: (w) => (
          <SymbolMap
            {...chart}
            width={w}
            marks={[3, 14, 22, 30, 41, 50].map((i, k) => ({
              col: tileAt(i).col,
              row: tileAt(i).row,
              value: 20 + k * 15,
            }))}
          />
        ),
      },
      {
        name: "DotMap",
        render: (w) => (
          <DotMap
            {...chart}
            width={w}
            unitLabel="users"
            counts={ABSTRACT_TILES.map((_, i) => (i * 13) % 9)}
          />
        ),
      },
      {
        name: "FlowMap",
        render: (w) => (
          <FlowMap
            {...chart}
            width={w}
            origin={{ col: tileAt(20).col, row: tileAt(20).row, label: "Hub" }}
            routes={[2, 9, 33, 47, 55].map((i, k) => ({
              col: tileAt(i).col,
              row: tileAt(i).row,
              value: 10 + k * 8,
            }))}
          />
        ),
      },
      {
        name: "WorldMap",
        render: (w) => (
          <WorldMap
            {...chart}
            width={w}
            values={{ US: 90, CA: 40, BR: 35, DE: 60, FR: 52, IN: 70, JP: 48 }}
          />
        ),
      },
      {
        name: "DotWorldMap",
        render: (w) => (
          <DotWorldMap
            {...chart}
            width={w}
            groups={{
              Americas: ["US", "CA", "BR", "MX"],
              Europe: ["DE", "FR", "GB", "ES"],
              Asia: ["IN", "JP", "CN"],
            }}
            flows={[
              { from: "US", to: "DE" },
              { from: "DE", to: "IN" },
            ]}
          />
        ),
      },
    ],
  },
  {
    id: "micro",
    label: "Inline",
    forms: [
      {
        name: "Sparkline",
        micro: true,
        render: (w) => (
          <Sparkline
            width={w}
            height={32}
            data={GALLERY_SERIES[0]!.data}
            fill
          />
        ),
      },
      {
        name: "Sparkbar",
        micro: true,
        render: (w) => (
          <Sparkbar width={w} height={32} data={GALLERY_SERIES[1]!.data} />
        ),
      },
      {
        name: "WinLoss",
        micro: true,
        render: (w) => (
          <WinLoss width={w} height={24} data={[1, 1, -1, 1, 0, -1, 1, 1]} />
        ),
      },
      {
        name: "SplitBar",
        micro: true,
        render: (w) => (
          <SplitBar
            width={w}
            height={20}
            a={{ label: "Cached", value: 64 }}
            b={{ label: "Cold", value: 36 }}
          />
        ),
      },
      {
        name: "Bullet",
        render: (w) => (
          <Bullet
            width={w}
            aspect={6}
            label="Tasks"
            value={72}
            target={80}
            bands={[50, 75, 100]}
          />
        ),
      },
      {
        name: "ProgressRing",
        render: (w) => (
          <ProgressRing width={w} aspect={2.4} value={0.68} label="Eval pass" />
        ),
      },
      {
        name: "Gauge",
        render: (w) => (
          <Gauge
            width={w}
            aspect={2}
            value={0.74}
            label="Context used"
            redline={0.9}
          />
        ),
      },
    ],
  },
  {
    id: "variants",
    label: "Variants",
    forms: [
      {
        name: "Line step",
        render: (w) => (
          <Line
            {...chart}
            width={w}
            step
            data={GALLERY_SERIES[2]!.data}
            labels={GALLERY_WEEKS}
          />
        ),
      },
      {
        name: "Line forecastFrom bands",
        render: (w) => (
          <Line
            {...chart}
            width={w}
            data={GALLERY_SERIES[0]!.data}
            labels={GALLERY_WEEKS}
            forecastFrom={5}
            bands={[
              {
                lower: GALLERY_SERIES[0]!.data.map(
                  (v, i) => v - (i > 4 ? (i - 4) * 4 : 0),
                ),
                upper: GALLERY_SERIES[0]!.data.map(
                  (v, i) => v + (i > 4 ? (i - 4) * 4 : 0),
                ),
              },
            ]}
          />
        ),
      },
      {
        name: "Column mark dot",
        render: (w) => (
          <Column
            {...chart}
            width={w}
            items={MODELS}
            mark="dot"
            highlight="max"
          />
        ),
      },
      {
        name: "StackedBar normalize",
        render: (w) => (
          <StackedBar
            {...chart}
            width={w}
            normalize
            groups={GALLERY_WEEKS}
            series={GALLERY_SERIES}
          />
        ),
      },
      {
        name: "Histogram smooth cumulative",
        render: (w) => (
          <Histogram {...chart} width={w} bins={bins(1)} smooth cumulative />
        ),
      },
      {
        name: "Heatmap mark dot",
        render: (w) => (
          <Heatmap
            {...chart}
            width={w}
            mark="dot"
            matrix={{
              rows: ["Mon", "Tue", "Wed", "Thu", "Fri"],
              cols: ["6", "9", "12", "15", "18", "21"],
              values: [0, 1, 2, 3, 4].map((r) => wave(6, r, 10, 8)),
            }}
          />
        ),
      },
      {
        name: "Heatmap mark calendar",
        render: (w) => (
          <Heatmap
            {...chart}
            width={w}
            mark="calendar"
            matrix={{
              rows: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
              cols: Array.from({ length: 12 }, (_, i) => `W${i + 1}`),
              values: Array.from({ length: 7 }, (_, r) =>
                wave(12, r * 2, r > 4 ? 3 : 12, 6).map((v) => Math.max(0, v)),
              ),
            }}
          />
        ),
      },
      {
        name: "Scatter size series",
        render: (w) => (
          <Scatter
            {...chart}
            width={w}
            points={CLOUD.slice(0, 24).map((p, i) => ({
              ...p,
              size: 1 + (i % 5),
              series: GALLERY_AGENTS[i % 3]!,
            }))}
          />
        ),
      },
      {
        name: "Waffle mark hex",
        render: (w) => (
          <Waffle {...chart} width={w} items={MODELS} mark="hex" />
        ),
      },
      {
        name: "Choropleth HEX_TILES",
        render: (w) => (
          <Choropleth
            {...chart}
            width={w}
            tiles={HEX_TILES}
            values={HEX_TILES.map((_, i) => (i * 29) % 100)}
          />
        ),
      },
    ],
  },
];

const TOTAL = FAMILIES.filter((f) => f.id !== "variants").reduce(
  (sum, f) => sum + f.forms.length,
  0,
);

function describeAddress(datum: MarkDatum) {
  const parts = [
    datum.series !== undefined && `series ${datum.series}`,
    datum.series2 !== undefined && `to ${datum.series2}`,
    datum.index !== undefined && `index ${datum.index}`,
    datum.index2 !== undefined && `row ${datum.index2}`,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

function Tile({ form }: { form: FormEntry }) {
  return (
    <figure className="flex min-w-0 flex-col gap-1.5">
      <figcaption className="text-muted-foreground font-mono text-[11px] tracking-tight">
        {form.name}
      </figcaption>
      <Fit initial={300}>
        {({ width }) => (
          <Root
            highlightOnHover
            className={cn(
              "[--dg-surface:var(--background)]",
              form.micro && "py-2",
            )}
          >
            {form.render(width)}
            <Tooltip className="pointer-events-none">
              {({ datum }) => {
                const text = describeAddress(datum);
                return text ? (
                  <div className="bg-background border-border/60 dark:bg-popover w-max rounded-[10px] border px-2 py-1 text-xs shadow-md">
                    {text}
                  </div>
                ) : null;
              }}
            </Tooltip>
          </Root>
        )}
      </Fit>
    </figure>
  );
}

export function DiagrammaticGalleryDemo() {
  const [family, setFamily] = useState(FAMILIES[0]!.id);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const current = FAMILIES.find((f) => f.id === family)!;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step =
      event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const i = FAMILIES.findIndex((f) => f.id === family);
    const next = (i + step + FAMILIES.length) % FAMILIES.length;
    setFamily(FAMILIES[next]!.id);
    buttons.current[next]?.focus();
  };

  return (
    <div className="text-foreground @container flex w-full max-w-2xl flex-col gap-3">
      <div className="flex items-baseline justify-between gap-4">
        <p className="text-sm font-medium">Every form, live</p>
        <p className="text-muted-foreground text-xs tabular-nums">
          {current.id === "variants"
            ? `${current.forms.length} variants set by props`
            : `${current.forms.length} of ${TOTAL} forms`}
        </p>
      </div>
      <div
        role="radiogroup"
        aria-label="Chart family"
        onKeyDown={onKeyDown}
        className="-mx-1 flex [scrollbar-width:none] gap-1 overflow-x-auto px-1 pb-1"
      >
        {FAMILIES.map((f, i) => {
          const checked = f.id === family;
          return (
            <button
              key={f.id}
              ref={(node) => {
                buttons.current[i] = node;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              onClick={() => setFamily(f.id)}
              className={cn(
                "focus-visible:ring-foreground/20 shrink-0 rounded-md px-2.5 py-1 text-xs whitespace-nowrap outline-hidden transition-colors focus-visible:ring-1 motion-reduce:transition-none",
                checked
                  ? "bg-foreground/[0.07] text-foreground dark:bg-foreground/[0.1]"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {f.label}
            </button>
          );
        })}
      </div>
      <div
        key={family}
        className="grid grid-cols-1 gap-x-6 gap-y-5 @md:grid-cols-2"
      >
        {current.forms.map((form) => (
          <Tile key={form.name} form={form} />
        ))}
      </div>
    </div>
  );
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

const INTERACTION_SERIES: Series[] = [
  { name: "Search", data: [42, 51, 47, 63, 58] },
  { name: "Code", data: [30, 38, 44, 41, 52] },
  { name: "Memory", data: [12, 17, 15, 22, 26] },
];

type HoverMode = "index" | "series" | "off";
type Side = NonNullable<TooltipProps["side"]>;

const HOVER: Option<HoverMode>[] = [
  { value: "index", label: "Day" },
  { value: "series", label: "Tool" },
  { value: "off", label: "Off" },
];

const SIDES: Option<Side>[] = [
  { value: "top", label: "Top" },
  { value: "right", label: "Right" },
  { value: "bottom", label: "Bottom" },
  { value: "left", label: "Left" },
];

function describeHover(datum: MarkDatum | null) {
  if (!datum) return "Nothing hovered";
  const day = datum.index !== undefined ? DAYS[datum.index] : undefined;
  return [datum.series, day].filter(Boolean).join(" on ") || "A mark";
}

function InteractionTooltipBody({ datum }: { datum: MarkDatum }) {
  const g = datum.index;
  if (g === undefined) return null;
  return (
    <div className="bg-background border-border/60 dark:bg-popover w-max min-w-32 rounded-[10px] border px-2.5 py-1.5 text-xs shadow-md">
      <p className="text-muted-foreground">{DAYS[g]}</p>
      {INTERACTION_SERIES.map((s) => (
        <p
          key={s.name}
          className={cn(
            "flex items-center gap-1.5",
            datum.series && datum.series !== s.name && "text-muted-foreground",
          )}
        >
          <span
            aria-hidden
            className="size-2 rounded-full"
            style={{
              backgroundColor: getSeriesColor(datum.element, s.name) ?? "",
            }}
          />
          <span className="me-3">{s.name}</span>
          <span className="ms-auto tabular-nums">{s.data[g]}</span>
        </p>
      ))}
    </div>
  );
}

export function DiagrammaticInteractionDemo() {
  const [hover, setHover] = useState<HoverMode>("index");
  const [side, setSide] = useState<Side>("top");
  const [pinned, setPinned] = useState<string[]>([]);
  const [last, setLast] = useState<MarkDatum | null>(null);

  const toggle = (name: string) =>
    setPinned((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name],
    );

  const highlight: MarkQuery[] = pinned.map((series) => ({ series }));
  const rootProps: Partial<RootProps> = {
    ...(pinned.length > 0 && { highlight }),
    ...(hover !== "off" && { highlightOnHover: hover }),
  };

  return (
    <div className="text-foreground flex w-full max-w-2xl flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Segmented
          label="Hover highlights"
          options={HOVER}
          value={hover}
          onChange={setHover}
        />
        <Segmented
          label="Tooltip"
          options={SIDES}
          value={side}
          onChange={setSide}
        />
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-muted-foreground me-1 text-xs">Pin a tool</span>
        {INTERACTION_SERIES.map((s, k) => {
          const on = pinned.includes(s.name);
          return (
            <button
              key={s.name}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(s.name)}
              className={cn(
                "focus-visible:ring-foreground/20 flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs outline-hidden transition-colors focus-visible:ring-1 motion-reduce:transition-none",
                on
                  ? "bg-foreground/[0.08] text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span
                aria-hidden
                className="size-2 rounded-full"
                style={{ backgroundColor: `var(--dg-c${k + 1})` }}
              />
              {s.name}
            </button>
          );
        })}
      </div>
      <Fit initial={560}>
        {({ width }) => (
          <Root
            {...rootProps}
            onMarkHover={setLast}
            onMarkClick={(datum) => datum.series && toggle(datum.series)}
            className="[--dg-surface:var(--background)]"
          >
            <GroupedBar
              width={width}
              height={180}
              title="Tool calls per day"
              summary="Search leads every day; memory calls are the fewest but grow fastest."
              groups={DAYS}
              series={INTERACTION_SERIES}
              yTicks={3}
              legend={false}
            />
            <Tooltip
              side={side}
              sideOffset={10}
              className="pointer-events-none"
            >
              {({ datum }) => <InteractionTooltipBody datum={datum} />}
            </Tooltip>
          </Root>
        )}
      </Fit>
      <p className="text-muted-foreground text-xs">
        <span className="font-mono text-[11px] tracking-tight">
          onMarkHover
        </span>{" "}
        {describeHover(last)}. Click a bar to pin its tool.
      </p>
    </div>
  );
}

const USERS: Record<string, number> = {
  US: 980,
  CA: 210,
  MX: 140,
  BR: 330,
  AR: 90,
  GB: 420,
  DE: 510,
  FR: 380,
  ES: 190,
  IT: 170,
  NL: 160,
  SE: 80,
  PL: 120,
  NG: 110,
  ZA: 95,
  EG: 70,
  IN: 720,
  CN: 260,
  JP: 450,
  KR: 300,
  ID: 150,
  AU: 230,
  NZ: 40,
};

const NAMES = new Map(WORLD.map((c) => [c.iso, c.name]));
const ZOOM_MIN = 1;
const ZOOM_MAX = 8;

const iconButton =
  "text-muted-foreground hover:text-foreground hover:bg-foreground/[0.06] dark:hover:bg-foreground/[0.09] focus-visible:ring-foreground/20 flex size-7 items-center justify-center rounded-full outline-hidden transition-colors focus-visible:ring-1 disabled:opacity-40 motion-reduce:transition-none";

export function DiagrammaticZoomDemo() {
  const [transform, setTransform] = useState<Transform>(IDENTITY);

  return (
    <div className="text-foreground flex w-full max-w-2xl flex-col gap-2">
      <Fit initial={560}>
        {({ width }) => {
          const height = Math.round((width * WORLD_HEIGHT) / 200);
          const view = viewOf(transform, width, height);
          const scaleBy = (factor: number) =>
            setTransform(
              zoomAbout(
                transform,
                Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, transform.k * factor)),
                width / 2,
                height / 2,
              ),
            );
          return (
            <>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium">Users by country</p>
                  <p className="text-muted-foreground text-xs tabular-nums">
                    {transform.k.toFixed(1)}× · window{" "}
                    {Math.round(view.x * 100)}
                    %, {Math.round(view.y * 100)}% · {Math.round(view.w * 100)}%
                    wide
                  </p>
                </div>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    aria-label="Zoom out"
                    disabled={transform.k <= ZOOM_MIN}
                    onClick={() => scaleBy(1 / 1.5)}
                    className={iconButton}
                  >
                    <Minus className="size-3.5" aria-hidden />
                  </button>
                  <button
                    type="button"
                    aria-label="Zoom in"
                    disabled={transform.k >= ZOOM_MAX}
                    onClick={() => scaleBy(1.5)}
                    className={iconButton}
                  >
                    <Plus className="size-3.5" aria-hidden />
                  </button>
                  <button
                    type="button"
                    aria-label="Reset zoom"
                    disabled={transform.k <= ZOOM_MIN}
                    onClick={() => setTransform(IDENTITY)}
                    className={iconButton}
                  >
                    <RotateCcw className="size-3.5" aria-hidden />
                  </button>
                </div>
              </div>
              <Root highlightOnHover="series">
                <Zoom
                  min={ZOOM_MIN}
                  max={ZOOM_MAX}
                  transform={transform}
                  onChange={setTransform}
                  aria-label="World map. Plus and minus zoom, arrow keys pan, Escape resets."
                  className="focus-visible:ring-foreground/20 rounded-[6px] outline-hidden focus-visible:ring-1"
                >
                  {(windowView) => (
                    <WorldMap
                      width={width}
                      height={height}
                      title="Users by country"
                      summary="Most users are in the United States, India and Germany."
                      values={USERS}
                      view={windowView}
                    />
                  )}
                </Zoom>
                <Tooltip className="pointer-events-none">
                  {({ datum }) =>
                    datum.series ? (
                      <div className="bg-background border-border/60 dark:bg-popover w-max rounded-[10px] border px-2 py-1 text-xs shadow-md">
                        {NAMES.get(datum.series) ?? datum.series}
                        <span className="text-muted-foreground ms-2 tabular-nums">
                          {USERS[datum.series] ?? 0}
                        </span>
                      </div>
                    ) : null
                  }
                </Tooltip>
              </Root>
            </>
          );
        }}
      </Fit>
      <p className="text-muted-foreground text-xs">
        Scroll or use the buttons to zoom, drag to pan, double click to reset.
      </p>
    </div>
  );
}

const MOTION_FLOW: Graph = {
  nodes: [
    { id: "chat", label: "Chat" },
    { id: "api", label: "API" },
    { id: "plan", label: "Plan" },
    { id: "tools", label: "Tools" },
    { id: "answer", label: "Answer" },
    { id: "handoff", label: "Handoff" },
  ],
  links: [
    { source: "chat", target: "plan", value: 64 },
    { source: "api", target: "plan", value: 36 },
    { source: "plan", target: "tools", value: 72 },
    { source: "plan", target: "answer", value: 28 },
    { source: "tools", target: "answer", value: 61 },
    { source: "tools", target: "handoff", value: 11 },
  ],
};

const reading = (i: number) =>
  Math.round(
    120 + 30 * Math.sin(i * 0.45) + 14 * Math.cos(i * 1.3) + (i % 5) * 3,
  );

const WINDOW = 24;

const SPEEDS = [
  { value: "1.2s", label: "Fast" },
  { value: "2.4s", label: "Default" },
  { value: "4.8s", label: "Slow" },
] as const;

export function DiagrammaticMotionDemo() {
  const [live, setLive] = useState(true);
  const [speed, setSpeed] = useState<string>("2.4s");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => setTick((t) => t + 1), 1500);
    return () => clearInterval(id);
  }, [live]);

  const data = Array.from({ length: WINDOW }, (_, i) => reading(tick + i));
  const latest = data[data.length - 1]!;

  return (
    <div
      className="text-foreground flex w-full max-w-2xl flex-col gap-3"
      style={{ "--dg-motion-duration": speed } as CSSProperties}
      {...(live && { "data-dg-motion": "" })}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <label className="flex cursor-pointer items-center gap-2 text-xs">
          <button
            type="button"
            role="switch"
            aria-checked={live}
            onClick={() => setLive((v) => !v)}
            className={cn(
              "focus-visible:ring-foreground/20 relative h-4 w-7 shrink-0 rounded-full outline-hidden transition-colors focus-visible:ring-2 motion-reduce:transition-none forced-colors:border",
              live ? "bg-blue-500" : "bg-foreground/15",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "bg-background absolute top-0.5 left-0.5 size-3 rounded-full transition-transform motion-reduce:transition-none",
                live && "translate-x-3",
              )}
            />
          </button>
          <span>
            Live{" "}
            <span className="text-muted-foreground font-mono text-[11px] tracking-tight">
              data-dg-motion
            </span>
          </span>
        </label>
        <div
          role="radiogroup"
          aria-label="Pass duration"
          className="bg-foreground/[0.04] dark:bg-foreground/[0.06] flex rounded-lg p-0.5 forced-colors:border"
        >
          {SPEEDS.map((s) => {
            const checked = s.value === speed;
            return (
              <button
                key={s.value}
                type="button"
                role="radio"
                aria-checked={checked}
                onClick={() => setSpeed(s.value)}
                className={cn(
                  "focus-visible:ring-foreground/20 rounded-md px-2 py-0.5 text-xs outline-hidden transition-colors focus-visible:ring-1 motion-reduce:transition-none",
                  checked
                    ? "bg-background text-foreground dark:bg-foreground/[0.1] shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </div>
      <Fit initial={560}>
        {({ width }) => (
          <div className="flex flex-col gap-3">
            <Sankey
              width={width}
              height={130}
              title="Where runs go"
              summary="Most runs plan, call tools, then answer; a few hand off."
              graph={MOTION_FLOW}
              className="[--dg-surface:var(--background)]"
            />
            <div className="flex items-end gap-4">
              <div className="min-w-0 flex-1">
                <Line
                  width={Math.max(160, width - 140)}
                  height={70}
                  title="Requests per second"
                  data={data}
                />
              </div>
              <div className="flex w-32 shrink-0 flex-col gap-1">
                <p className="text-muted-foreground text-xs">Requests/s</p>
                <p className="text-lg font-medium tabular-nums">{latest}</p>
                <Sparkline block data={data} title="Requests per second" />
              </div>
            </div>
          </div>
        )}
      </Fit>
    </div>
  );
}

const THEME_WEEKS = ["W1", "W2", "W3", "W4", "W5", "W6"];
const THEME_SERIES: Series[] = [
  { name: "Input", data: [42, 48, 51, 58, 61, 66] },
  { name: "Output", data: [30, 29, 33, 35, 34, 38] },
  { name: "Cached", data: [12, 15, 14, 18, 22, 25] },
];
const THEME_TOTALS = THEME_SERIES.map((s) => ({
  label: s.name,
  value: s.data.reduce((a, b) => a + b, 0),
}));

const shadcnBridge = {
  "--chart-1": "oklch(0.646 0.222 41.116)",
  "--chart-2": "oklch(0.6 0.118 184.704)",
  "--chart-3": "oklch(0.398 0.07 227.392)",
  "--chart-4": "oklch(0.828 0.189 84.429)",
  "--chart-5": "oklch(0.769 0.188 70.08)",
  "--dg-c1": "var(--chart-1)",
  "--dg-c2": "var(--chart-2)",
  "--dg-c3": "var(--chart-3)",
  "--dg-c4": "var(--chart-4)",
  "--dg-c5": "var(--chart-5)",
  "--dg-ink": "var(--foreground)",
  "--dg-muted": "var(--muted-foreground)",
  "--dg-grid": "var(--border)",
  "--dg-surface": "var(--background)",
};

const SKINS = [
  { id: "shipped", label: "Shipped", tokens: {} },
  { id: "shadcn", label: "shadcn", tokens: shadcnBridge },
  {
    id: "ink",
    label: "Ink",
    tokens: {
      "--dg-c1": "var(--foreground)",
      "--dg-c2": "color-mix(in oklab, var(--foreground) 55%, transparent)",
      "--dg-c3": "color-mix(in oklab, var(--foreground) 25%, transparent)",
      "--dg-grid": "color-mix(in oklab, var(--foreground) 6%, transparent)",
    },
  },
  {
    id: "dusk",
    label: "Dusk",
    tokens: {
      "--dg-c1": "oklch(0.62 0.17 300)",
      "--dg-c2": "oklch(0.7 0.14 350)",
      "--dg-c3": "oklch(0.78 0.12 60)",
      "--dg-muted": "oklch(0.62 0.08 300)",
    },
  },
] as const;

type SkinId = (typeof SKINS)[number]["id"];

const TOKENS = ["--dg-c1", "--dg-c2", "--dg-c3", "--dg-ink", "--dg-grid"];

export function DiagrammaticThemingDemo() {
  const [skin, setSkin] = useState<SkinId>("shipped");
  const [rounded, setRounded] = useState(false);
  const [monoType, setMonoType] = useState(false);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const tokens = SKINS.find((s) => s.id === skin)!.tokens;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step =
      event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const i = SKINS.findIndex((s) => s.id === skin);
    const next = (i + step + SKINS.length) % SKINS.length;
    setSkin(SKINS[next]!.id);
    refs.current[next]?.focus();
  };

  const style = {
    "--dg-surface": "var(--background)",
    ...tokens,
    ...(monoType && { "--dg-font": "var(--font-mono)" }),
  } as CSSProperties;

  return (
    <div className="text-foreground @container flex w-full max-w-2xl flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div
          role="radiogroup"
          aria-label="Skin"
          onKeyDown={onKeyDown}
          className="bg-foreground/[0.04] dark:bg-foreground/[0.06] flex rounded-lg p-0.5 forced-colors:border"
        >
          {SKINS.map((s, i) => {
            const checked = s.id === skin;
            return (
              <button
                key={s.id}
                ref={(node) => {
                  refs.current[i] = node;
                }}
                type="button"
                role="radio"
                aria-checked={checked}
                tabIndex={checked ? 0 : -1}
                onClick={() => setSkin(s.id)}
                className={cn(
                  "focus-visible:ring-foreground/20 rounded-md px-2.5 py-1 text-xs outline-hidden transition-colors focus-visible:ring-1 motion-reduce:transition-none",
                  checked
                    ? "bg-background text-foreground dark:bg-foreground/[0.1] shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {s.label}
              </button>
            );
          })}
        </div>
        {[
          { label: "Rounded marks", on: rounded, set: setRounded },
          { label: "Mono type", on: monoType, set: setMonoType },
        ].map((t) => (
          <button
            key={t.label}
            type="button"
            aria-pressed={t.on}
            onClick={() => t.set((v) => !v)}
            className={cn(
              "focus-visible:ring-foreground/20 rounded-md px-2 py-1 text-xs outline-hidden transition-colors focus-visible:ring-1 motion-reduce:transition-none",
              t.on
                ? "bg-foreground/[0.08] text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div
        style={style}
        className={cn(
          "grid grid-cols-1 items-center gap-4 @md:grid-cols-[3fr_2fr]",
          rounded && "[&_rect[data-part=mark]]:[rx:3px]",
        )}
      >
        <Fit initial={360}>
          {({ width }) => (
            <StackedBar
              width={width}
              height={170}
              title="Tokens per week"
              summary="Input tokens grow fastest; cached tokens double over six weeks."
              groups={THEME_WEEKS}
              series={THEME_SERIES}
              yTicks={3}
              format={(v) => `${v}k`}
            />
          )}
        </Fit>
        <div className="hidden @md:block">
          <Fit initial={240}>
            {({ width }) => (
              <Pie
                width={width}
                height={150}
                title="Token share"
                items={THEME_TOTALS}
                inner={0.6}
                legend={false}
                format={(v) => `${v}k`}
              />
            )}
          </Fit>
        </div>
      </div>
      <ul
        style={style}
        aria-label="Resolved tokens"
        className="flex flex-wrap gap-x-4 gap-y-1"
      >
        {TOKENS.map((t) => (
          <li key={t} className="flex items-center gap-1.5">
            <span
              aria-hidden
              className="size-2.5 rounded-[3px] forced-colors:border"
              style={{ backgroundColor: `var(${t}, currentColor)` }}
            />
            <span className="text-muted-foreground font-mono text-[11px] tracking-tight">
              {t}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep"];

const grow = (start: number, rate: number) =>
  MONTHS.map((_, i) => Math.round(start * rate ** i));

const FIGURE_SERIES: Series[] = [
  { name: "React", data: grow(4200, 1.9) },
  { name: "React Native", data: grow(900, 1.75) },
  { name: "Terminal", data: grow(120, 2.1) },
];

const FIGURE_MAX = Math.max(...FIGURE_SERIES.flatMap((s) => s.data));

const LADDER: TickSpec = [
  { at: 0, label: "0" },
  { at: 250_000, label: "250k" },
  { at: 500_000, label: "500k" },
  { at: 750_000, label: "750k" },
];

const GUIDES: Guide[] = [
  { at: 100_000, label: "100k" },
  { at: 5, axis: "x", label: "v1.0" },
];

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
                "focus-visible:ring-foreground/20 rounded-md px-2 py-0.5 text-xs outline-hidden transition-colors focus-visible:ring-1 motion-reduce:transition-none",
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

type Axis = "none" | "count" | "ladder";
type Scale = "linear" | "log";
type LegendMode = "chart" | "dom" | "off";
type FigureSize = "fit" | "fixed" | "large";

const AXES: Option<Axis>[] = [
  { value: "none", label: "None" },
  { value: "count", label: "4 ticks" },
  { value: "ladder", label: "Ladder" },
];
const SCALES: Option<Scale>[] = [
  { value: "linear", label: "Linear" },
  { value: "log", label: "Log" },
];
const LEGENDS: Option<LegendMode>[] = [
  { value: "chart", label: "In chart" },
  { value: "dom", label: "DOM" },
  { value: "off", label: "Off" },
];
const FIGURE_SIZES: Option<FigureSize>[] = [
  { value: "fit", label: "Fit" },
  { value: "fixed", label: "320px" },
  { value: "large", label: "13px type" },
];

export function DiagrammaticFiguresDemo() {
  const [axis, setAxis] = useState<Axis>("count");
  const [scale, setScale] = useState<Scale>("linear");
  const [legend, setLegend] = useState<LegendMode>("chart");
  const [size, setSize] = useState<FigureSize>("fit");
  const [guides, setGuides] = useState(true);
  const [panels, setPanels] = useState(false);

  const yTicks: TickSpec | undefined =
    axis === "count"
      ? 4
      : axis === "ladder" && scale === "linear"
        ? LADDER
        : axis === "ladder"
          ? 3
          : undefined;
  const ticks = niceTicks(0, FIGURE_MAX, 4).map((t) => t.label);

  const lineProps = (width: number) => ({
    width: size === "fixed" ? 320 : width,
    height: panels ? 90 : 150,
    fontSize: size === "large" ? 13 : DEFAULT_FONT_SIZE,
    labels: MONTHS,
    yScale: scale,
    format: formatCompact,
    ...(yTicks !== undefined && { yTicks }),
    ...(guides && { guides: panels ? GUIDES.slice(0, 1) : GUIDES }),
  });

  return (
    <div className="text-foreground flex w-full max-w-2xl flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Segmented
          label="Axis"
          options={AXES}
          value={axis}
          onChange={setAxis}
        />
        <Segmented
          label="Scale"
          options={SCALES}
          value={scale}
          onChange={setScale}
        />
        <Segmented
          label="Legend"
          options={LEGENDS}
          value={legend}
          onChange={setLegend}
        />
        <Segmented
          label="Size"
          options={FIGURE_SIZES}
          value={size}
          onChange={setSize}
        />
        {[
          { label: "Guides", on: guides, set: setGuides },
          { label: "Small multiples", on: panels, set: setPanels },
        ].map((t) => (
          <button
            key={t.label}
            type="button"
            aria-pressed={t.on}
            onClick={() => t.set((v) => !v)}
            className={cn(
              "focus-visible:ring-foreground/20 rounded-md px-2 py-0.5 text-xs outline-hidden transition-colors focus-visible:ring-1 motion-reduce:transition-none",
              t.on
                ? "bg-foreground/[0.08] text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      {legend === "dom" && (
        <Legend
          names={FIGURE_SERIES.map((s) => s.name)}
          className="text-muted-foreground text-xs"
        />
      )}
      <Fit initial={560}>
        {({ width }) =>
          panels ? (
            <SmallMultiples
              columns={3}
              title="Installs per month by platform"
              gap="1rem"
            >
              {FIGURE_SERIES.map((s) => {
                const panel = Math.floor((width - 32) / 3);
                return (
                  <div key={s.name} className="flex min-w-0 flex-col gap-1">
                    <p className="text-muted-foreground text-xs">
                      {truncate(s.name, 12, panel)}
                    </p>
                    <Line
                      {...lineProps(panel)}
                      {...(size !== "fixed" && { width: panel })}
                      title={`${s.name} installs`}
                      data={s.data}
                      yMax={FIGURE_MAX}
                    />
                  </div>
                );
              })}
            </SmallMultiples>
          ) : (
            <Line
              {...lineProps(width)}
              title="Installs per month by platform"
              summary="All three platforms grow every month; React leads by an order of magnitude."
              series={FIGURE_SERIES}
              legend={legend === "chart"}
            />
          )
        }
      </Fit>
      <p className="text-muted-foreground text-xs tabular-nums">
        <span className="font-mono text-[11px] tracking-tight">niceTicks</span>{" "}
        for this range: {ticks.join(", ")}
      </p>
    </div>
  );
}

const PRESETS: { label: string; spec: object }[] = [
  {
    label: "Column",
    spec: {
      v: "dg/1",
      type: "column",
      title: "Weekly deploys",
      unit: "none",
      values: true,
      items: [
        { label: "W1", value: 14 },
        { label: "W2", value: 19 },
        { label: "W3", value: 11 },
        { label: "W4", value: 23 },
        { label: "W5", value: 27 },
      ],
    },
  },
  {
    label: "Sankey",
    spec: {
      type: "sankey",
      title: "Run outcomes",
      graph: {
        nodes: [
          { id: "Runs" },
          { id: "Tools" },
          { id: "Answered" },
          { id: "Failed" },
        ],
        links: [
          { source: "Runs", target: "Tools", value: 70 },
          { source: "Runs", target: "Answered", value: 22 },
          { source: "Tools", target: "Answered", value: 63 },
          { source: "Tools", target: "Failed", value: 7 },
        ],
      },
    },
  },
  {
    label: "Gauge",
    spec: {
      type: "gauge",
      title: "Context used",
      unit: "percent",
      value: 0.72,
    },
  },
  {
    label: "Missing field",
    spec: { type: "line", title: "Latency" },
  },
  {
    label: "Unknown type",
    spec: { type: "pie-3d", items: [] },
  },
];

const format = (spec: object) => JSON.stringify(spec, null, 2);

type Result =
  | { ok: true; spec: ChartSpec }
  | { ok: false; error: string; placeholder?: ChartSpec };

function check(text: string): Result {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: "Not valid JSON yet." };
  }
  try {
    return { ok: true, spec: validateSpec(parsed) };
  } catch (error) {
    const message = (error as Error).message;
    return message.startsWith("Unknown chart type")
      ? { ok: false, error: message, placeholder: parsed as ChartSpec }
      : { ok: false, error: message };
  }
}

class Boundary extends Component<
  { children: ReactNode; resetKey: string },
  { failed: boolean; key: string }
> {
  override state = { failed: false, key: this.props.resetKey };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  static getDerivedStateFromProps(
    props: { resetKey: string },
    state: { failed: boolean; key: string },
  ) {
    return props.resetKey === state.key
      ? null
      : { failed: false, key: props.resetKey };
  }
  override render() {
    return this.state.failed ? (
      <p className="text-muted-foreground text-xs">
        This spec passed validation but could not be drawn.
      </p>
    ) : (
      this.props.children
    );
  }
}

export function DiagrammaticSpecDemo() {
  const id = useId();
  const [text, setText] = useState(format(PRESETS[0]!.spec));
  const [lastGood, setLastGood] = useState<ChartSpec>(
    validateSpec(PRESETS[0]!.spec),
  );
  const result = check(text);
  const update = (next: string) => {
    setText(next);
    const checked = check(next);
    if (checked.ok) setLastGood(checked.spec);
  };
  const shown = result.ok ? result.spec : (result.placeholder ?? lastGood);

  return (
    <div className="text-foreground @container flex w-full max-w-2xl flex-col gap-3">
      <div className="flex flex-wrap items-center gap-1">
        {PRESETS.map((p) => {
          const active = text === format(p.spec);
          return (
            <button
              key={p.label}
              type="button"
              aria-pressed={active}
              onClick={() => update(format(p.spec))}
              className={cn(
                "focus-visible:ring-foreground/20 rounded-md px-2 py-0.5 text-xs outline-hidden transition-colors focus-visible:ring-1 motion-reduce:transition-none",
                active
                  ? "bg-foreground/[0.08] text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {p.label}
            </button>
          );
        })}
        <span className="text-muted-foreground ms-auto text-xs tabular-nums">
          {CHART_TYPES.length} types
        </span>
      </div>
      <div className="grid grid-cols-1 gap-3 @lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-1.5">
          <label htmlFor={id} className="sr-only">
            Chart spec JSON
          </label>
          <textarea
            id={id}
            value={text}
            onChange={(event) => update(event.target.value)}
            spellCheck={false}
            aria-describedby={`${id}-status`}
            className="bg-foreground/[0.04] dark:bg-foreground/[0.06] focus-visible:ring-foreground/20 h-44 w-full resize-none rounded-[6px] p-2.5 font-mono text-[11px] leading-relaxed tracking-tight outline-hidden focus-visible:ring-1 forced-colors:border"
          />
          <p
            id={`${id}-status`}
            aria-live="polite"
            className={cn(
              "text-xs",
              result.ok ? "text-muted-foreground" : "text-destructive",
            )}
          >
            {result.ok ? "validateSpec passed." : result.error}
          </p>
        </div>
        <div className="min-w-0 [--dg-surface:var(--background)]">
          <Fit initial={300}>
            {({ width }) => (
              <Boundary resetKey={JSON.stringify(shown)}>
                <Chart spec={{ width, height: 180, ...shown } as ChartSpec} />
              </Boundary>
            )}
          </Fit>
        </div>
      </div>
    </div>
  );
}
