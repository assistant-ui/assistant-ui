"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  useId,
} from "react";
import {
  ChevronDown,
  Pause,
  Play,
  RotateCcw,
  ChevronsDownUp,
  ChevronsUpDown,
} from "lucide-react";
import {
  AuiConfig,
  AuiProvider,
  useAuiState,
  useAui,
} from "@assistant-ui/store";
import {
  SpanPrimitive,
  SpanResource,
  type SpanData,
  SpanByIndexProvider,
  type SpanItemState,
  type SpanState,
} from "@assistant-ui/react-o11y";
import { cn } from "@/lib/utils";

// Overview: agent run waterfall with replay

type FinalSpan = {
  id: string;
  parentSpanId: string | null;
  name: string;
  type: "agent" | "llm" | "tool" | "cache";
  status: "completed" | "failed" | "skipped";
  startedAt: number;
  endedAt: number;
};

const RUN_MS = 4200;

const TRACE: FinalSpan[] = [
  {
    id: "run",
    parentSpanId: null,
    name: "support_agent",
    type: "agent",
    status: "completed",
    startedAt: 0,
    endedAt: 4200,
  },
  {
    id: "plan",
    parentSpanId: "run",
    name: "plan",
    type: "llm",
    status: "completed",
    startedAt: 0,
    endedAt: 610,
  },
  {
    id: "cache",
    parentSpanId: "run",
    name: "cache_lookup",
    type: "cache",
    status: "skipped",
    startedAt: 620,
    endedAt: 650,
  },
  {
    id: "search",
    parentSpanId: "run",
    name: "search_docs",
    type: "tool",
    status: "completed",
    startedAt: 660,
    endedAt: 1340,
  },
  {
    id: "fetch",
    parentSpanId: "run",
    name: "fetch_page",
    type: "tool",
    status: "failed",
    startedAt: 1360,
    endedAt: 1900,
  },
  {
    id: "fetch-retry",
    parentSpanId: "run",
    name: "fetch_page",
    type: "tool",
    status: "completed",
    startedAt: 1920,
    endedAt: 2480,
  },
  {
    id: "researcher",
    parentSpanId: "run",
    name: "researcher",
    type: "agent",
    status: "completed",
    startedAt: 1380,
    endedAt: 3260,
  },
  {
    id: "r-plan",
    parentSpanId: "researcher",
    name: "plan",
    type: "llm",
    status: "completed",
    startedAt: 1400,
    endedAt: 1780,
  },
  {
    id: "r-query",
    parentSpanId: "researcher",
    name: "query_index",
    type: "tool",
    status: "completed",
    startedAt: 1800,
    endedAt: 2560,
  },
  {
    id: "r-summarize",
    parentSpanId: "researcher",
    name: "summarize",
    type: "llm",
    status: "completed",
    startedAt: 2580,
    endedAt: 3240,
  },
  {
    id: "answer",
    parentSpanId: "run",
    name: "write_answer",
    type: "llm",
    status: "completed",
    startedAt: 3280,
    endedAt: 4180,
  },
];

const TICKS = [0, 1000, 2000, 3000, 4000];
const TIME_RANGE = { min: 0, max: RUN_MS };
const FAILED = TRACE.filter((s) => s.status === "failed").length;
const SKIPPED = TRACE.filter((s) => s.status === "skipped").length;

const LABEL = "38%";
const DURATION = "3.5rem";

/** The trace as it stood `now` ms into the run. */
function spansAt(now: number): SpanData[] {
  const spans: SpanData[] = [];
  for (const span of TRACE) {
    if (span.startedAt > now) continue;
    const done = span.endedAt <= now;
    spans.push({
      ...span,
      status: done ? span.status : "running",
      endedAt: done ? span.endedAt : null,
      latencyMs: done ? span.endedAt - span.startedAt : null,
    });
  }
  return spans;
}

function formatMs(ms: number) {
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(2)} s`;
}

const STATUS_TEXT = {
  running: "running",
  completed: "completed",
  failed: "failed",
  skipped: "skipped",
} as const;

const NowContext = createContext(RUN_MS);

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );
}

function SpanRow() {
  const now = useContext(NowContext);
  const name = useAuiState((s) => s.span.name);
  const status = useAuiState((s) => s.span.status);
  const startedAt = useAuiState((s) => s.span.startedAt);
  const latencyMs = useAuiState((s) => s.span.latencyMs);
  const hasChildren = useAuiState((s) => s.span.hasChildren);
  const isCollapsed = useAuiState((s) => s.span.isCollapsed);
  const duration = latencyMs ?? Math.max(0, now - startedAt);

  return (
    <SpanPrimitive.Root
      asChild
      className="group/span hover:bg-foreground/[0.025] flex h-5 items-center rounded-sm"
    >
      <li>
        <div className="shrink-0 pr-2" style={{ width: LABEL }}>
          <SpanPrimitive.Indent
            baseIndent={0}
            indentPerLevel={12}
            className="flex min-w-0 items-center gap-1"
          >
            {hasChildren ? (
              <SpanPrimitive.CollapseToggle
                aria-expanded={!isCollapsed}
                aria-label={`${isCollapsed ? "Expand" : "Collapse"} ${name}`}
                className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 flex size-4 shrink-0 items-center justify-center rounded-sm outline-none focus-visible:ring-2"
              >
                <ChevronDown
                  aria-hidden
                  className="size-3 transition-transform group-data-[collapsed=true]/span:-rotate-90 motion-reduce:transition-none"
                />
              </SpanPrimitive.CollapseToggle>
            ) : (
              <span aria-hidden className="size-4 shrink-0" />
            )}
            <SpanPrimitive.StatusIndicator
              aria-hidden
              className="data-[span-status=completed]:bg-foreground/40 data-[span-status=failed]:bg-destructive data-[span-status=skipped]:border-foreground/40 size-1.5 shrink-0 rounded-full data-[span-status=running]:bg-blue-500 data-[span-status=skipped]:border"
            />
            <SpanPrimitive.Name
              className={cn(
                "truncate font-mono text-xs",
                status === "failed" && "text-destructive",
                status === "skipped" && "text-muted-foreground",
              )}
            />
            <SpanPrimitive.TypeBadge className="text-muted-foreground hidden shrink-0 text-xs @md/trace:inline" />
            <span className="sr-only">, {STATUS_TEXT[status]}</span>
          </SpanPrimitive.Indent>
        </div>
        <div aria-hidden className="relative h-full flex-1">
          <SpanPrimitive.TimelineBar
            now={now}
            timeRange={TIME_RANGE}
            style={{ "--span-timeline-min-width": "2px" } as CSSProperties}
            className="data-[span-status=completed]:bg-foreground/30 data-[span-status=failed]:bg-destructive/80 data-[span-status=skipped]:border-foreground/40 top-1.5 h-2 rounded-[2px] data-[span-status=running]:bg-blue-500 data-[span-status=skipped]:border data-[span-status=skipped]:border-dashed"
          />
        </div>
        <span
          className={cn(
            "shrink-0 text-right text-xs tabular-nums",
            status === "running" ? "text-foreground" : "text-muted-foreground",
          )}
          style={{ width: DURATION }}
        >
          {formatMs(duration)}
        </span>
      </li>
    </SpanPrimitive.Root>
  );
}

const ROW_COMPONENTS = { Span: SpanRow };

export function ReactO11yDemo() {
  const [now, setNow] = useState(RUN_MS);
  const [playing, setPlaying] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const originRef = useRef(0);

  useEffect(() => {
    if (!playing) return;
    const tick = () => {
      const next = Math.min(RUN_MS, performance.now() - originRef.current);
      setNow(next);
      if (next >= RUN_MS) setPlaying(false);
    };
    if (reducedMotion) {
      const interval = window.setInterval(tick, 400);
      return () => window.clearInterval(interval);
    }
    let frame = 0;
    const loop = () => {
      tick();
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [playing, reducedMotion]);

  const spans = useMemo(() => spansAt(now), [now]);
  const config = AuiConfig({ span: SpanResource({ spans }) });
  const finished = now >= RUN_MS;
  const running = spans.filter((s) => s.status === "running").length;

  const toggle = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    const from = finished ? 0 : now;
    originRef.current = performance.now() - from;
    setNow(from);
    setPlaying(true);
  };

  const cursorLeft = `calc(${LABEL} + (100% - ${LABEL} - ${DURATION}) * ${now / RUN_MS})`;

  return (
    <section
      aria-label="Agent run trace"
      className="@container/trace flex w-full max-w-2xl flex-col gap-3"
    >
      <header className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-medium">
            <span className="font-mono">support_agent</span>{" "}
            <span className="text-muted-foreground font-normal tabular-nums">
              {formatMs(now)}
            </span>
          </span>
          <span className="text-muted-foreground flex flex-wrap items-center gap-x-3 text-xs">
            <span>{spans.length} spans</span>
            {running > 0 ? (
              <span className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden
                  className="size-1.5 rounded-full bg-blue-500"
                />
                {running} running
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className="bg-destructive size-1.5 rounded-full"
              />
              {FAILED} failed, retried
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className="border-foreground/40 size-1.5 rounded-full border"
              />
              {SKIPPED} skipped
            </span>
          </span>
        </div>
        <button
          type="button"
          onClick={toggle}
          className="border-border/60 hover:bg-foreground/[0.04] focus-visible:ring-ring/50 inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border px-3 text-xs font-medium outline-none focus-visible:ring-2"
        >
          {playing ? (
            <Pause aria-hidden className="size-3.5" />
          ) : finished ? (
            <RotateCcw aria-hidden className="size-3.5" />
          ) : (
            <Play aria-hidden className="size-3.5" />
          )}
          {playing ? "Pause" : finished ? "Replay" : "Resume"}
        </button>
      </header>

      <div className="relative">
        <div
          aria-hidden
          className="text-muted-foreground flex h-4 text-xs tabular-nums"
        >
          <span className="shrink-0" style={{ width: LABEL }} />
          <span className="relative flex-1">
            {TICKS.map((tick) => (
              <span
                key={tick}
                className={cn("absolute top-0", tick > 0 && "-translate-x-1/2")}
                style={{ left: `${(tick / RUN_MS) * 100}%` }}
              >
                {tick / 1000}s
              </span>
            ))}
          </span>
          <span className="shrink-0" style={{ width: DURATION }} />
        </div>

        <AuiProvider extends={null} config={config}>
          <NowContext.Provider value={now}>
            <SpanPrimitive.Timeline asChild timeRange={TIME_RANGE}>
              <ul aria-label="Spans" className="relative mt-1 flex flex-col">
                <SpanPrimitive.Children components={ROW_COMPONENTS} />
              </ul>
            </SpanPrimitive.Timeline>
          </NowContext.Provider>
        </AuiProvider>

        {!finished ? (
          <span
            aria-hidden
            className="pointer-events-none absolute top-0 bottom-0 w-px bg-blue-500"
            style={{ left: cursorLeft }}
          />
        ) : null}
      </div>

      <p aria-live="polite" className="sr-only">
        {playing ? "Replaying the run" : finished ? "Run finished" : "Paused"}
      </p>
    </section>
  );
}

// Span states

type Status = SpanData["status"];

type Seed = Omit<SpanData, "status" | "endedAt" | "latencyMs"> & {
  status: Status;
  end: number;
};

const NOW = 900;
const STATE_TIME_RANGE = { min: 0, max: 1000 };

const SEEDS: Seed[] = [
  {
    id: "ingest",
    parentSpanId: null,
    name: "ingest_docs",
    type: "agent",
    status: "running",
    startedAt: 0,
    end: 960,
  },
  {
    id: "parse",
    parentSpanId: "ingest",
    name: "parse_pdf",
    type: "tool",
    status: "completed",
    startedAt: 20,
    end: 230,
  },
  {
    id: "embed",
    parentSpanId: "ingest",
    name: "embed_chunks",
    type: "llm",
    status: "running",
    startedAt: 250,
    end: 940,
  },
  {
    id: "upsert",
    parentSpanId: "ingest",
    name: "upsert_index",
    type: "tool",
    status: "failed",
    startedAt: 300,
    end: 610,
  },
  {
    id: "notify",
    parentSpanId: "ingest",
    name: "notify_owner",
    type: "tool",
    status: "skipped",
    startedAt: 640,
    end: 660,
  },
];

const STATUSES: Status[] = ["running", "completed", "failed", "skipped"];

const STATUS_LABEL: Record<Status, string> = {
  running: "Running",
  completed: "Completed",
  failed: "Failed",
  skipped: "Skipped",
};

function toSpan(seed: Seed, status: Status): SpanData {
  const { end, ...rest } = seed;
  const running = status === "running";
  return {
    ...rest,
    status,
    endedAt: running ? null : end,
    latencyMs: running ? null : end - seed.startedAt,
  };
}

function formatStateMs(ms: number | null) {
  return ms === null ? "null" : `${Math.round(ms)}`;
}

const SelectContext = createContext<{
  selected: string;
  onSelect: (id: string) => void;
}>({ selected: "", onSelect: () => {} });

function StateSpanRow() {
  const id = useAuiState((s) => s.span.id);
  const name = useAuiState((s) => s.span.name);
  const status = useAuiState((s) => s.span.status);
  const startedAt = useAuiState((s) => s.span.startedAt);
  const latencyMs = useAuiState((s) => s.span.latencyMs);
  const hasChildren = useAuiState((s) => s.span.hasChildren);
  const isCollapsed = useAuiState((s) => s.span.isCollapsed);
  const select = useContext(SelectContext);
  const selected = select.selected === id;
  const duration = latencyMs ?? NOW - startedAt;

  return (
    <SpanPrimitive.Root
      asChild
      className={cn(
        "group/span flex h-6 items-center rounded-sm",
        selected ? "bg-foreground/[0.05]" : "hover:bg-foreground/[0.025]",
      )}
    >
      <li>
        <SpanPrimitive.Indent
          baseIndent={4}
          indentPerLevel={14}
          className="flex w-[42%] min-w-0 shrink-0 items-center gap-1 pr-2"
        >
          {hasChildren ? (
            <SpanPrimitive.CollapseToggle
              aria-expanded={!isCollapsed}
              aria-label={`${isCollapsed ? "Expand" : "Collapse"} ${name}`}
              className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 flex size-4 shrink-0 items-center justify-center rounded-sm outline-none focus-visible:ring-2"
            >
              <ChevronDown
                aria-hidden
                className="size-3 transition-transform group-data-[collapsed=true]/span:-rotate-90 motion-reduce:transition-none"
              />
            </SpanPrimitive.CollapseToggle>
          ) : (
            <span aria-hidden className="size-4 shrink-0" />
          )}
          <button
            type="button"
            aria-pressed={selected}
            onClick={() => select.onSelect(id)}
            className="focus-visible:ring-ring/50 flex min-w-0 items-center gap-1.5 rounded-sm text-left outline-none focus-visible:ring-2"
          >
            <SpanPrimitive.StatusIndicator
              aria-hidden
              className="data-[span-status=completed]:bg-foreground/40 data-[span-status=failed]:bg-destructive data-[span-status=skipped]:border-foreground/40 size-1.5 shrink-0 rounded-full data-[span-status=running]:bg-blue-500 data-[span-status=skipped]:border"
            />
            <SpanPrimitive.Name className="truncate font-mono text-xs" />
            <span className="sr-only">, {status}</span>
          </button>
        </SpanPrimitive.Indent>
        <div aria-hidden className="relative h-full flex-1">
          <SpanPrimitive.TimelineBar
            now={NOW}
            style={{ "--span-timeline-min-width": "2px" } as CSSProperties}
            className="data-[span-status=completed]:bg-foreground/30 data-[span-status=failed]:bg-destructive/80 data-[span-status=skipped]:border-foreground/40 top-2 h-2 rounded-[2px] data-[span-running]:bg-blue-500 data-[span-status=skipped]:border data-[span-status=skipped]:border-dashed"
          />
        </div>
        <span className="text-muted-foreground w-14 shrink-0 text-right text-xs tabular-nums">
          {Math.round(duration)} ms
        </span>
      </li>
    </SpanPrimitive.Root>
  );
}

const STATE_ROWS = { Span: StateSpanRow };

function Inspector() {
  const span = useAuiState((s) => s.span);
  const fields: [string, string][] = [
    ["id", span.id],
    ["type", span.type],
    ["status", span.status],
    ["depth", String(span.depth)],
    ["startedAt", String(span.startedAt)],
    ["endedAt", span.endedAt === null ? "null" : String(span.endedAt)],
    ["latencyMs", formatStateMs(span.latencyMs)],
    ["hasChildren", String(span.hasChildren)],
    ["isCollapsed", String(span.isCollapsed)],
    ["parentSpanId", span.parentSpanId ?? "null"],
  ];
  return (
    <dl
      aria-label={`State of ${span.name}`}
      className="bg-foreground/[0.025] dark:bg-foreground/[0.04] grid grid-cols-2 gap-x-4 gap-y-0.5 rounded-md p-2.5 font-mono text-xs @md/states:grid-cols-3"
    >
      {fields.map(([key, value]) => (
        <div key={key} className="flex min-w-0 justify-between gap-2">
          <dt className="text-muted-foreground truncate">{key}</dt>
          <dd className="truncate">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function SelectedInspector({ selected }: { selected: string }) {
  const visible = useAuiState((s) => s.span.children);
  const index = visible.findIndex(
    (span: SpanItemState) => span.id === selected,
  );
  if (index < 0) {
    return (
      <p className="text-muted-foreground text-xs">
        The selected span is inside a collapsed parent.
      </p>
    );
  }
  return (
    <SpanByIndexProvider index={index}>
      <Inspector />
    </SpanByIndexProvider>
  );
}

export function ReactO11yStatesDemo() {
  const [statuses, setStatuses] = useState<Record<string, Status>>(() =>
    Object.fromEntries(SEEDS.map((s) => [s.id, s.status])),
  );
  const [selected, setSelected] = useState("embed");
  const radioName = useId();

  const spans = SEEDS.map((seed) => toSpan(seed, statuses[seed.id]!));
  const config = AuiConfig({ span: SpanResource({ spans }) });
  const selectedName = SEEDS.find((s) => s.id === selected)!.name;

  return (
    <section
      aria-label="Span states"
      className="@container/states flex w-full max-w-2xl flex-col gap-3"
    >
      <AuiProvider extends={null} config={config}>
        <SelectContext.Provider value={{ selected, onSelect: setSelected }}>
          <SpanPrimitive.Timeline asChild timeRange={STATE_TIME_RANGE}>
            <ul aria-label="Spans" className="flex flex-col">
              <SpanPrimitive.Children components={STATE_ROWS} />
            </ul>
          </SpanPrimitive.Timeline>

          <fieldset className="flex flex-wrap items-center gap-1.5">
            <legend className="text-muted-foreground float-left mr-2 text-xs">
              Status of{" "}
              <span className="text-foreground font-mono">{selectedName}</span>
            </legend>
            {STATUSES.map((status) => {
              const checked = statuses[selected] === status;
              return (
                <label
                  key={status}
                  className={cn(
                    "has-[:focus-visible]:ring-ring/50 inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs has-[:focus-visible]:ring-2",
                    checked
                      ? "bg-foreground/[0.07] text-foreground"
                      : "text-muted-foreground hover:bg-foreground/[0.04]",
                  )}
                >
                  <input
                    type="radio"
                    name={radioName}
                    className="sr-only"
                    checked={checked}
                    onChange={() =>
                      setStatuses((prev) => ({ ...prev, [selected]: status }))
                    }
                  />
                  <span
                    aria-hidden
                    className={cn(
                      "size-1.5 rounded-full",
                      status === "running" && "bg-blue-500",
                      status === "completed" && "bg-foreground/40",
                      status === "failed" && "bg-destructive",
                      status === "skipped" && "border-foreground/40 border",
                    )}
                  />
                  {STATUS_LABEL[status]}
                </label>
              );
            })}
          </fieldset>

          <SelectedInspector selected={selected} />
        </SelectContext.Provider>
      </AuiProvider>
    </section>
  );
}

// Time range

type SpanTimelineRange = SpanPrimitive.SpanTimelineRange;

const RANGE_SPANS: SpanData[] = [
  {
    id: "run",
    parentSpanId: null,
    name: "trip_planner",
    type: "agent",
    status: "completed",
    startedAt: 0,
    endedAt: 6000,
    latencyMs: 6000,
  },
  {
    id: "plan",
    parentSpanId: "run",
    name: "plan",
    type: "llm",
    status: "completed",
    startedAt: 0,
    endedAt: 480,
    latencyMs: 480,
  },
  {
    id: "flights",
    parentSpanId: "run",
    name: "search_flights",
    type: "tool",
    status: "completed",
    startedAt: 500,
    endedAt: 1900,
    latencyMs: 1400,
  },
  {
    id: "hotels",
    parentSpanId: "run",
    name: "search_hotels",
    type: "tool",
    status: "completed",
    startedAt: 520,
    endedAt: 1300,
    latencyMs: 780,
  },
  {
    id: "budget",
    parentSpanId: "run",
    name: "budget_agent",
    type: "agent",
    status: "completed",
    startedAt: 1950,
    endedAt: 4300,
    latencyMs: 2350,
  },
  {
    id: "rates",
    parentSpanId: "budget",
    name: "fx_rates",
    type: "tool",
    status: "completed",
    startedAt: 2000,
    endedAt: 2240,
    latencyMs: 240,
  },
  {
    id: "sum",
    parentSpanId: "budget",
    name: "total_cost",
    type: "llm",
    status: "completed",
    startedAt: 2260,
    endedAt: 4250,
    latencyMs: 1990,
  },
  {
    id: "itinerary",
    parentSpanId: "run",
    name: "write_itinerary",
    type: "llm",
    status: "completed",
    startedAt: 4350,
    endedAt: 5980,
    latencyMs: 1630,
  },
];

const RUN_MAX = 6000;

const PRESETS: { label: string; range: SpanTimelineRange | null }[] = [
  { label: "Whole trace", range: null },
  { label: "First 2 s", range: { min: 0, max: 2000 } },
  { label: "budget_agent", range: { min: 1950, max: 4300 } },
];

const PADDINGS = [0, 0.1, 0.25];

function normalize(range: SpanTimelineRange, paddingEnd: number) {
  const duration = Math.max(1, range.max - range.min);
  return { min: range.min, max: range.max + duration * paddingEnd };
}

function tickStep(rangeMs: number) {
  if (rangeMs <= 1500) return 250;
  if (rangeMs <= 3500) return 500;
  return 1000;
}

function formatTick(ms: number) {
  return ms % 1000 === 0 ? `${ms / 1000}s` : `${(ms / 1000).toFixed(2)}s`;
}

const RangeContext = createContext<SpanTimelineRange>({ min: 0, max: RUN_MAX });

function RangeSpanRow() {
  const range = useContext(RangeContext);
  const startedAt = useAuiState((s) => s.span.startedAt);
  const endedAt = useAuiState((s) => s.span.endedAt) ?? range.max;
  const latencyMs = useAuiState((s) => s.span.latencyMs) ?? 0;
  const outside = endedAt < range.min || startedAt > range.max;
  const clipped = !outside && (startedAt < range.min || endedAt > range.max);

  return (
    <SpanPrimitive.Root
      asChild
      className="hover:bg-foreground/[0.025] flex h-5 items-center rounded-sm"
    >
      <li>
        <SpanPrimitive.Indent
          baseIndent={0}
          indentPerLevel={12}
          className="flex w-[36%] min-w-0 shrink-0 items-center pr-2"
        >
          <SpanPrimitive.Name
            className={cn(
              "truncate font-mono text-xs",
              outside && "text-muted-foreground/70",
            )}
          />
          <span className="sr-only">
            {outside ? ", outside the window" : clipped ? ", clipped" : ""}
          </span>
        </SpanPrimitive.Indent>
        <div aria-hidden className="relative h-full flex-1">
          <SpanPrimitive.TimelineBar
            style={{ "--span-timeline-min-width": "2px" } as CSSProperties}
            className={cn(
              "bg-foreground/30 top-1.5 h-2 rounded-[2px]",
              outside && "opacity-0",
              clipped && "bg-foreground/20",
            )}
          />
        </div>
        <span className="text-muted-foreground w-14 shrink-0 text-right text-xs tabular-nums">
          {latencyMs < 1000
            ? `${latencyMs} ms`
            : `${(latencyMs / 1000).toFixed(2)} s`}
        </span>
      </li>
    </SpanPrimitive.Root>
  );
}

const RANGE_ROWS = { Span: RangeSpanRow };

function Waterfall({
  range,
  paddingEnd,
}: {
  range: SpanTimelineRange | null;
  paddingEnd: number;
}) {
  const ownRange = useAuiState((s) => s.span.timeRange);
  const effective = normalize(range ?? ownRange, paddingEnd);
  const step = tickStep(effective.max - effective.min);
  const ticks: number[] = [];
  for (
    let t = Math.ceil(effective.min / step) * step;
    t <= effective.max;
    t += step
  )
    ticks.push(t);

  const vars = `--span-timeline-min-ms: ${effective.min}; --span-timeline-max-ms: ${effective.max}; --span-timeline-range-ms: ${effective.max - effective.min}`;

  return (
    <div className="flex flex-col gap-1">
      <div
        aria-hidden
        className="text-muted-foreground flex h-4 text-xs tabular-nums"
      >
        <span className="w-[36%] shrink-0" />
        <span className="relative flex-1">
          {ticks.map((tick) => {
            const left =
              ((tick - effective.min) / (effective.max - effective.min)) * 100;
            return (
              <span
                key={tick}
                className={cn("absolute top-0", left > 2 && "-translate-x-1/2")}
                style={{ left: `${left}%` }}
              >
                {formatTick(tick)}
              </span>
            );
          })}
        </span>
        <span className="w-14 shrink-0" />
      </div>
      <RangeContext.Provider value={effective}>
        <SpanPrimitive.Timeline
          asChild
          timeRange={range ?? undefined}
          paddingEnd={paddingEnd}
        >
          <ul aria-label="Spans" className="flex flex-col">
            <SpanPrimitive.Children components={RANGE_ROWS} />
          </ul>
        </SpanPrimitive.Timeline>
      </RangeContext.Provider>
      <p className="text-muted-foreground truncate font-mono text-xs">{vars}</p>
    </div>
  );
}

const chip =
  "has-[:focus-visible]:ring-ring/50 inline-flex h-7 cursor-pointer items-center rounded-md px-2.5 text-xs has-[:focus-visible]:ring-2";

export function ReactO11yRangeDemo() {
  const [preset, setPreset] = useState(0);
  const [paddingEnd, setPaddingEnd] = useState(0);
  const id = useId();
  const config = AuiConfig({ span: SpanResource({ spans: RANGE_SPANS }) });
  const range = PRESETS[preset]!.range;

  return (
    <section
      aria-label="Timeline range"
      className="flex w-full max-w-2xl flex-col gap-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <fieldset className="flex flex-wrap items-center gap-1">
          <legend className="sr-only">Window</legend>
          {PRESETS.map((p, i) => (
            <label
              key={p.label}
              className={cn(
                chip,
                preset === i
                  ? "bg-foreground/[0.07] text-foreground"
                  : "text-muted-foreground hover:bg-foreground/[0.04]",
                i === 2 && "font-mono",
              )}
            >
              <input
                type="radio"
                name={`${id}-window`}
                className="sr-only"
                checked={preset === i}
                onChange={() => setPreset(i)}
              />
              {p.label}
            </label>
          ))}
        </fieldset>
        <fieldset className="flex items-center gap-1">
          <legend className="text-muted-foreground float-left mr-1.5 text-xs leading-7">
            Padding end
          </legend>
          {PADDINGS.map((p) => (
            <label
              key={p}
              className={cn(
                chip,
                "tabular-nums",
                paddingEnd === p
                  ? "bg-foreground/[0.07] text-foreground"
                  : "text-muted-foreground hover:bg-foreground/[0.04]",
              )}
            >
              <input
                type="radio"
                name={`${id}-padding`}
                className="sr-only"
                checked={paddingEnd === p}
                onChange={() => setPaddingEnd(p)}
              />
              {p * 100}%
            </label>
          ))}
        </fieldset>
      </div>

      <AuiProvider extends={null} config={config}>
        <Waterfall range={range} paddingEnd={paddingEnd} />
      </AuiProvider>
    </section>
  );
}

// Sub-agent tree

function span(
  id: string,
  parentSpanId: string | null,
  name: string,
  type: string,
  startedAt: number,
  endedAt: number,
  status: SpanData["status"] = "completed",
): SpanData {
  return {
    id,
    parentSpanId,
    name,
    type,
    status,
    startedAt,
    endedAt,
    latencyMs: endedAt - startedAt,
  };
}

const TREE_SPANS: SpanData[] = [
  span("root", null, "orchestrator", "agent", 0, 5200),
  span("plan", "root", "plan", "llm", 0, 400),
  span("research", "root", "researcher", "agent", 420, 2900),
  span("search", "research", "web_search", "tool", 440, 1100),
  span("reader", "research", "reader", "agent", 1120, 2880),
  span("fetch", "reader", "fetch_page", "tool", 1140, 1700),
  span("extract", "reader", "extract_facts", "llm", 1720, 2860),
  span("coder", "root", "coder", "agent", 2920, 5000),
  span("tests1", "coder", "run_tests", "tool", 2940, 3600, "failed"),
  span("tests2", "coder", "run_tests", "tool", 3620, 4980),
  span("orphan", "gone", "late_webhook", "tool", 4600, 4900),
];

const IndentContext = createContext(14);

const AGENTS = TREE_SPANS.filter((s) => s.type === "agent").length;
const INDENTS = [8, 14, 22];

function TreeRow() {
  const id = useAuiState((s) => s.span.id);
  const name = useAuiState((s) => s.span.name);
  const type = useAuiState((s) => s.span.type);
  const status = useAuiState((s) => s.span.status);
  const depth = useAuiState((s) => s.span.depth);
  const parentSpanId = useAuiState((s) => s.span.parentSpanId);
  const hasChildren = useAuiState((s) => s.span.hasChildren);
  const isCollapsed = useAuiState((s) => s.span.isCollapsed);
  const indent = useContext(IndentContext);
  const orphan =
    parentSpanId === null && TREE_SPANS.find((s) => s.id === id)?.parentSpanId;

  return (
    <SpanPrimitive.Root
      asChild
      className="group/span hover:bg-foreground/[0.025] flex h-5 items-center rounded-sm"
    >
      <li>
        <SpanPrimitive.Indent
          baseIndent={0}
          indentPerLevel={indent}
          className="flex w-[46%] min-w-0 shrink-0 items-center gap-1 pr-2"
        >
          {hasChildren ? (
            <SpanPrimitive.CollapseToggle
              aria-expanded={!isCollapsed}
              aria-label={`${isCollapsed ? "Expand" : "Collapse"} ${name}`}
              className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 flex size-4 shrink-0 items-center justify-center rounded-sm outline-none focus-visible:ring-2"
            >
              <ChevronDown
                aria-hidden
                className="size-3 transition-transform group-data-[collapsed=true]/span:-rotate-90 motion-reduce:transition-none"
              />
            </SpanPrimitive.CollapseToggle>
          ) : (
            <span aria-hidden className="size-4 shrink-0" />
          )}
          <SpanPrimitive.Name
            className={cn(
              "truncate font-mono text-xs",
              type === "agent" && "font-medium",
              status === "failed" && "text-destructive",
            )}
          />
          {orphan ? (
            <span className="text-muted-foreground shrink-0 text-xs">
              no parent
            </span>
          ) : null}
          <span className="sr-only">
            , {type}, {status}, level {depth + 1}
          </span>
        </SpanPrimitive.Indent>
        <div aria-hidden className="relative h-full flex-1">
          <SpanPrimitive.TimelineBar
            style={{ "--span-timeline-min-width": "2px" } as CSSProperties}
            className={cn(
              "top-1.5 h-2 rounded-[2px]",
              status === "failed" ? "bg-destructive/80" : "bg-foreground/30",
              type === "agent" && status !== "failed" && "bg-foreground/50",
            )}
          />
        </div>
      </li>
    </SpanPrimitive.Root>
  );
}

function Toolbar() {
  const aui = useAui();
  const subAgents = useAuiState((s) => s.span.children).filter(
    (s) => s.depth === 1 && s.hasChildren,
  );
  const open = subAgents.some((s) => !s.isCollapsed);

  const toggleAll = () => {
    for (const s of subAgents)
      if (s.isCollapsed === !open)
        aui.span.child({ key: s.id }).toggleCollapse();
  };

  return (
    <button
      type="button"
      onClick={toggleAll}
      className="border-border/60 hover:bg-foreground/[0.04] focus-visible:ring-ring/50 inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-xs outline-none focus-visible:ring-2"
    >
      {open ? (
        <ChevronsDownUp aria-hidden className="size-3.5" />
      ) : (
        <ChevronsUpDown aria-hidden className="size-3.5" />
      )}
      {open ? "Collapse sub-agents" : "Expand sub-agents"}
    </button>
  );
}

function VisibleCount() {
  const count = useAuiState((s) => s.span.children.length);
  return (
    <span aria-live="polite">
      {count} of {TREE_SPANS.length} shown
    </span>
  );
}

const TREE_ROWS = { Span: TreeRow };

export function ReactO11yTreeDemo() {
  const [indent, setIndent] = useState(14);
  const name = useId();
  const config = AuiConfig({ span: SpanResource({ spans: TREE_SPANS }) });

  return (
    <section
      aria-label="Sub-agent tree"
      className="flex w-full max-w-2xl flex-col gap-3"
    >
      <AuiProvider extends={null} config={config}>
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <p className="text-muted-foreground flex flex-wrap gap-x-3 text-xs">
            <span>{AGENTS} agents</span>
            <VisibleCount />
          </p>
          <div className="flex items-center gap-3">
            <fieldset className="flex items-center gap-1">
              <legend className="text-muted-foreground float-left mr-1.5 text-xs leading-7">
                Indent
              </legend>
              {INDENTS.map((value) => (
                <label
                  key={value}
                  className={cn(
                    "has-[:focus-visible]:ring-ring/50 inline-flex h-7 cursor-pointer items-center rounded-md px-2 text-xs tabular-nums has-[:focus-visible]:ring-2",
                    indent === value
                      ? "bg-foreground/[0.07] text-foreground"
                      : "text-muted-foreground hover:bg-foreground/[0.04]",
                  )}
                >
                  <input
                    type="radio"
                    name={name}
                    className="sr-only"
                    checked={indent === value}
                    onChange={() => setIndent(value)}
                  />
                  {value}px
                </label>
              ))}
            </fieldset>
            <Toolbar />
          </div>
        </div>
        <IndentContext.Provider value={indent}>
          <SpanPrimitive.Timeline asChild>
            <ul aria-label="Spans" className="flex flex-col">
              <SpanPrimitive.Children components={TREE_ROWS} />
            </ul>
          </SpanPrimitive.Timeline>
        </IndentContext.Provider>
      </AuiProvider>
    </section>
  );
}

// Custom rendering

const RENDER_SPANS: SpanData[] = [
  {
    id: "run",
    parentSpanId: null,
    name: "email_triage",
    type: "agent",
    status: "completed",
    startedAt: 0,
    endedAt: 3600,
    latencyMs: 3600,
  },
  {
    id: "read",
    parentSpanId: "run",
    name: "read_inbox",
    type: "tool",
    status: "completed",
    startedAt: 0,
    endedAt: 520,
    latencyMs: 520,
  },
  {
    id: "classify",
    parentSpanId: "run",
    name: "classify",
    type: "llm",
    status: "completed",
    startedAt: 540,
    endedAt: 1480,
    latencyMs: 940,
  },
  {
    id: "lookup",
    parentSpanId: "run",
    name: "crm_lookup",
    type: "tool",
    status: "failed",
    startedAt: 560,
    endedAt: 900,
    latencyMs: 340,
  },
  {
    id: "drafts",
    parentSpanId: "run",
    name: "draft_replies",
    type: "llm",
    status: "completed",
    startedAt: 1500,
    endedAt: 3200,
    latencyMs: 1700,
  },
  {
    id: "label",
    parentSpanId: "run",
    name: "apply_labels",
    type: "tool",
    status: "completed",
    startedAt: 1520,
    endedAt: 1900,
    latencyMs: 380,
  },
  {
    id: "send",
    parentSpanId: "run",
    name: "send_summary",
    type: "tool",
    status: "completed",
    startedAt: 3220,
    endedAt: 3580,
    latencyMs: 360,
  },
];

const LANES = ["agent", "llm", "tool"] as const;
const LANE_LABEL: Record<string, string> = {
  agent: "Agent",
  llm: "Model",
  tool: "Tools",
};

const TYPE_SHORT: Record<string, string> = {
  agent: "AG",
  llm: "LM",
  tool: "TL",
};

function formatRenderMs(ms: number) {
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(2)} s`;
}

const barColor =
  "data-[span-status=completed]:bg-foreground/30 data-[span-status=failed]:bg-destructive/80";

/** `components` form: one component per row, reading its span from the store. */
function WaterfallRow() {
  const latencyMs = useAuiState((s) => s.span.latencyMs) ?? 0;
  return (
    <SpanPrimitive.Root asChild className="flex h-5 items-center">
      <li>
        <SpanPrimitive.Indent
          baseIndent={0}
          indentPerLevel={12}
          className="flex w-[38%] min-w-0 shrink-0 items-center gap-1.5 pr-2"
        >
          <SpanPrimitive.TypeBadge className="text-muted-foreground w-5 shrink-0 text-xs">
            <TypeShort />
          </SpanPrimitive.TypeBadge>
          <SpanPrimitive.Name className="truncate font-mono text-xs" />
        </SpanPrimitive.Indent>
        <div aria-hidden className="relative h-full flex-1">
          <SpanPrimitive.TimelineBar
            className={cn("top-1.5 h-2 rounded-[2px]", barColor)}
          />
        </div>
        <span className="text-muted-foreground w-14 shrink-0 text-right text-xs tabular-nums">
          {formatRenderMs(latencyMs)}
        </span>
      </li>
    </SpanPrimitive.Root>
  );
}

function TypeShort() {
  const type = useAuiState((s) => s.span.type);
  return (
    <>
      <span aria-hidden>{TYPE_SHORT[type] ?? type}</span>
      <span className="sr-only">{type}</span>
    </>
  );
}

const WATERFALL = { Span: WaterfallRow };

/** Render-function form: the function gets each span and returns any element. */
const renderLaneBar = ({ span }: { span: SpanState }) => {
  const lane = Math.max(0, LANES.indexOf(span.type as (typeof LANES)[number]));
  return (
    <SpanPrimitive.TimelineBar
      title={`${span.name}, ${formatRenderMs(span.latencyMs ?? 0)}`}
      style={{ top: lane * 24 + 6 } as CSSProperties}
      className={cn(
        "border-background h-3 rounded-[2px] border",
        barColor,
        span.type === "agent" &&
          "data-[span-status=completed]:bg-foreground/15",
      )}
    />
  );
};

/** Text form: no timeline at all, Name with its own children. */
const renderListItem = ({ span }: { span: SpanState }) => (
  <li className="flex items-baseline gap-2 text-xs">
    <SpanPrimitive.StatusIndicator
      aria-hidden
      className="data-[span-status=completed]:bg-foreground/40 data-[span-status=failed]:bg-destructive size-1.5 shrink-0 translate-y-[-1px] rounded-full"
    />
    <SpanPrimitive.Name className="min-w-0 truncate">
      {span.name.replace(/_/g, " ")}
    </SpanPrimitive.Name>
    <span className="text-muted-foreground ml-auto shrink-0 tabular-nums">
      {span.status === "failed" ? "failed after " : ""}
      {formatRenderMs(span.latencyMs ?? 0)}
    </span>
  </li>
);

function SlowestCallout() {
  const name = useAuiState((s) => s.span.name);
  const latencyMs = useAuiState((s) => s.span.latencyMs) ?? 0;
  const startedAt = useAuiState((s) => s.span.startedAt);
  return (
    <p className="text-muted-foreground text-xs">
      Slowest step: <span className="text-foreground font-mono">{name}</span>,{" "}
      {formatRenderMs(latencyMs)} from {formatRenderMs(startedAt)}
    </p>
  );
}

const SLOWEST = { Span: SlowestCallout };

function Slowest() {
  const visible = useAuiState((s) => s.span.children);
  let index = -1;
  let most = -1;
  visible.forEach((s, i) => {
    if (s.depth > 0 && (s.latencyMs ?? 0) > most) {
      most = s.latencyMs ?? 0;
      index = i;
    }
  });
  if (index < 0) return null;
  return <SpanPrimitive.ChildByIndex index={index} components={SLOWEST} />;
}

type View = "waterfall" | "lanes" | "list";
const VIEWS: { value: View; label: string }[] = [
  { value: "waterfall", label: "Waterfall" },
  { value: "lanes", label: "Lanes" },
  { value: "list", label: "List" },
];

export function ReactO11yRenderingDemo() {
  const [view, setView] = useState<View>("waterfall");
  const name = useId();
  const config = AuiConfig({ span: SpanResource({ spans: RENDER_SPANS }) });

  return (
    <section
      aria-label="Custom rendering"
      className="flex w-full max-w-2xl flex-col gap-3"
    >
      <fieldset className="flex items-center gap-1">
        <legend className="sr-only">View</legend>
        {VIEWS.map((v) => (
          <label
            key={v.value}
            className={cn(
              "has-[:focus-visible]:ring-ring/50 inline-flex h-7 cursor-pointer items-center rounded-md px-2.5 text-xs has-[:focus-visible]:ring-2",
              view === v.value
                ? "bg-foreground/[0.07] text-foreground"
                : "text-muted-foreground hover:bg-foreground/[0.04]",
            )}
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={view === v.value}
              onChange={() => setView(v.value)}
            />
            {v.label}
          </label>
        ))}
      </fieldset>

      <AuiProvider extends={null} config={config}>
        {view === "waterfall" ? (
          <SpanPrimitive.Timeline asChild>
            <ul aria-label="Spans" className="flex flex-col">
              <SpanPrimitive.Children components={WATERFALL} />
            </ul>
          </SpanPrimitive.Timeline>
        ) : view === "lanes" ? (
          <div className="flex">
            <p className="sr-only">
              One row per span type. The list view has the same spans as text.
            </p>
            <ul
              aria-hidden
              className="text-muted-foreground w-14 shrink-0 text-xs"
            >
              {LANES.map((lane) => (
                <li key={lane} className="flex h-6 items-center">
                  {LANE_LABEL[lane]}
                </li>
              ))}
            </ul>
            <SpanPrimitive.Timeline
              aria-hidden
              className="bg-foreground/[0.025] dark:bg-foreground/[0.04] relative h-[72px] flex-1 rounded-md"
            >
              <SpanPrimitive.Children>{renderLaneBar}</SpanPrimitive.Children>
            </SpanPrimitive.Timeline>
          </div>
        ) : (
          <ol aria-label="Spans" className="flex flex-col gap-1">
            <SpanPrimitive.Children>{renderListItem}</SpanPrimitive.Children>
          </ol>
        )}
        <Slowest />
      </AuiProvider>
    </section>
  );
}
