"use client";

import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { SearchIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { field, mono } from "@/components/assistant-ui/elements/surfaces";

// Overview

const PHASES = [
  { id: "skeleton", ms: 1400 },
  { id: "searching", ms: 2000, status: "Searching 4 sources" },
  { id: "reading", ms: 1800, status: "Reading pricing.md" },
  { id: "answer", ms: 3800 },
] as const;

const QUESTION = "Which plans include SSO?";

const ANSWER =
  "SSO is on the Team and Enterprise plans. Team supports Google and Microsoft sign-in; Enterprise adds SAML and SCIM provisioning.";

const HIGHLIGHTS = [
  { id: "default", label: "Default", className: "" },
  { id: "invert", label: "Invert", className: "shimmer-invert" },
  { id: "blue", label: "Blue", className: "shimmer-color-blue-500" },
] as const;

type Highlight = (typeof HIGHLIGHTS)[number]["id"];

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

const subscribeReducedMotion = (onChange: () => void) => {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );
}

function usePhase(reduced: boolean) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const timer = window.setTimeout(
      () => setIndex((current) => (current + 1) % PHASES.length),
      PHASES[index]?.ms,
    );
    return () => window.clearTimeout(timer);
  }, [index, reduced]);
  return reduced ? PHASES[1] : (PHASES[index] ?? PHASES[0]);
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  unit,
  spoken,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  spoken: string;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <label htmlFor={id} className="text-foreground/80">
          {label}
        </label>
        <span className="text-muted-foreground tabular-nums">
          {value}
          {unit}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={`${value} ${spoken}`}
        onChange={(event) => onChange(Number(event.target.value))}
        className="accent-foreground h-4 w-full cursor-pointer"
      />
    </div>
  );
}

function HighlightPicker({
  value,
  onChange,
}: {
  value: Highlight;
  onChange: (value: Highlight) => void;
}) {
  const labelId = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const current = HIGHLIGHTS.findIndex((option) => option.id === value);
    const last = HIGHLIGHTS.length - 1;
    let next: number | undefined;
    if (event.key === "ArrowRight" || event.key === "ArrowDown")
      next = current === last ? 0 : current + 1;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp")
      next = current === 0 ? last : current - 1;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = last;
    const option = next === undefined ? undefined : HIGHLIGHTS[next];
    if (next === undefined || !option) return;
    event.preventDefault();
    onChange(option.id);
    refs.current[next]?.focus();
  };

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span id={labelId} className="text-foreground/80 text-xs">
        Highlight
      </span>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        onKeyDown={onKeyDown}
        className={cn(field, "flex rounded-md p-0.5")}
      >
        {HIGHLIGHTS.map((option, index) => {
          const checked = option.id === value;
          return (
            <button
              key={option.id}
              ref={(node) => {
                refs.current[index] = node;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              onClick={() => onChange(option.id)}
              className={cn(
                "focus-visible:ring-foreground/20 h-6 min-w-0 flex-1 rounded-[6px] px-2 text-xs outline-hidden transition-colors focus-visible:ring-1 motion-reduce:transition-none",
                checked
                  ? "bg-background text-foreground dark:bg-foreground/[0.1]"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function TwShimmerDemo() {
  const reduced = usePrefersReducedMotion();
  const phase = usePhase(reduced);
  const [speed, setSpeed] = useState(200);
  const [angle, setAngle] = useState(15);
  const [spread, setSpread] = useState(120);
  const [highlight, setHighlight] = useState<Highlight>("default");

  const loading = phase.id !== "answer";
  const status = "status" in phase ? phase.status : undefined;
  const highlightClass =
    HIGHLIGHTS.find((option) => option.id === highlight)?.className ?? "";

  const textVars = {
    "--shimmer-speed": speed,
    "--shimmer-spread": `${spread}px`,
  } as CSSProperties;
  const replyVars = { "--shimmer-angle": `${angle}deg` } as CSSProperties;

  const utilities = [
    "shimmer",
    `shimmer-speed-${speed}`,
    `shimmer-angle-${angle}`,
    `shimmer-spread-${spread}`,
    highlightClass,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="flex w-full max-w-xl flex-col gap-4">
      <div className="flex flex-col gap-3">
        <p className="bg-foreground/[0.05] dark:bg-foreground/[0.08] max-w-[80%] self-end rounded-[16px] px-3.5 py-2 text-sm">
          {QUESTION}
        </p>
        <div
          aria-busy={loading}
          style={replyVars}
          className="shimmer-container flex min-h-[84px] flex-col gap-2.5"
        >
          {status && (
            <p
              key={status}
              style={textVars}
              className={cn(
                "shimmer text-foreground/45 w-fit text-sm",
                highlightClass,
              )}
            >
              {status}
            </p>
          )}
          {loading ? (
            <div aria-hidden className="flex flex-col gap-2">
              <div className="shimmer shimmer-bg bg-muted h-3 w-full rounded motion-reduce:animate-none" />
              <div className="shimmer shimmer-bg bg-muted h-3 w-11/12 rounded motion-reduce:animate-none" />
              <div className="shimmer shimmer-bg bg-muted h-3 w-3/5 rounded motion-reduce:animate-none" />
            </div>
          ) : (
            <>
              <p className="text-muted-foreground text-xs">
                Searched 4 sources
              </p>
              <p className="text-foreground text-sm leading-relaxed">
                {ANSWER}
              </p>
            </>
          )}
        </div>
      </div>

      <div className={cn(field, "rounded-document flex flex-col gap-3 p-3")}>
        <div className="grid grid-cols-2 gap-x-4 gap-y-3">
          <Slider
            label="Speed"
            value={speed}
            min={50}
            max={600}
            step={10}
            unit=" px/s"
            spoken="pixels per second"
            onChange={setSpeed}
          />
          <Slider
            label="Angle"
            value={angle}
            min={0}
            max={45}
            step={1}
            unit="°"
            spoken="degrees"
            onChange={setAngle}
          />
          <Slider
            label="Spread"
            value={spread}
            min={40}
            max={300}
            step={10}
            unit=" px"
            spoken="pixels"
            onChange={setSpread}
          />
          <HighlightPicker value={highlight} onChange={setHighlight} />
        </div>
        <pre className="text-muted-foreground overflow-x-auto">
          <code className={mono}>{utilities}</code>
        </pre>
      </div>
    </div>
  );
}

// Text

const ROWS = [
  {
    classes: "shimmer text-foreground/40 text-sm",
    label: "Thinking",
    text: "shimmer text-foreground/40",
  },
  {
    classes: "shimmer text-foreground/70 text-lg font-medium",
    label: "Drafting a reply",
    text: "shimmer text-foreground/70 text-lg",
  },
  {
    classes: "shimmer shimmer-invert text-foreground/60 text-sm",
    label: "Reading 3 files",
    text: "shimmer shimmer-invert",
  },
  {
    classes: "shimmer shimmer-color-blue-500 text-blue-500/40 text-sm",
    label: "Connected to the workspace",
    text: "shimmer shimmer-color-blue-500",
  },
  {
    classes: "shimmer shimmer-color-blue-500/50 text-foreground/40 text-sm",
    label: "Running the tool",
    text: "shimmer-color-blue-500/50",
  },
  {
    classes:
      "shimmer [--shimmer-color:var(--color-amber-500)] text-foreground/40 text-sm",
    label: "Waiting for approval",
    text: "[--shimmer-color:var(--color-amber-500)]",
  },
] as const;

export function TwShimmerTextDemo() {
  return (
    <div className="flex w-full max-w-xl flex-col gap-3">
      {ROWS.map((row) => (
        <div
          key={row.text}
          className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5"
        >
          <span className={row.classes}>{row.label}</span>
          <span className={cn(mono, "text-muted-foreground")}>{row.text}</span>
        </div>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-0.5">
        <span className="flex items-center gap-1.5 text-sm">
          <SearchIcon aria-hidden className="text-foreground/40 size-3.5" />
          <span className="shimmer text-foreground/40">Searching the web</span>
        </span>
        <span className="text-muted-foreground text-xs">
          Icons sit beside the host, which clips everything to the text
        </span>
      </div>
    </div>
  );
}

// Skeletons

function Switch({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="focus-visible:ring-foreground/20 flex items-center gap-2 rounded-md text-xs outline-hidden focus-visible:ring-1"
    >
      <span
        aria-hidden
        className={cn(
          "relative h-4 w-7 shrink-0 rounded-full transition-colors motion-reduce:transition-none",
          checked ? "bg-foreground" : "bg-foreground/15",
        )}
      >
        <span
          className={cn(
            "bg-background absolute top-0.5 size-3 rounded-full transition-[left] motion-reduce:transition-none",
            checked ? "left-3.5" : "left-0.5",
          )}
        />
      </span>
      <span className="text-foreground/80">{label}</span>
    </button>
  );
}

const bar = "shimmer shimmer-bg bg-muted rounded motion-reduce:animate-none";

export function TwShimmerSkeletonDemo() {
  const [container, setContainer] = useState(true);
  const [hints, setHints] = useState(true);
  const [tinted, setTinted] = useState(false);
  const [width, setWidth] = useState(100);
  const widthId = useId();

  const root = cn(
    "flex flex-col gap-3",
    container && "shimmer-container",
    tinted && "shimmer-color-blue-300/30",
  );

  const used = [
    container && "shimmer-container",
    "shimmer shimmer-bg bg-muted",
    hints && "[--shimmer-x:…] [--shimmer-y:…]",
    tinted && "shimmer-color-blue-300/30",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="flex w-full max-w-xl flex-col gap-4">
      <div
        aria-hidden
        className="mx-auto w-full"
        style={{ width: `${width}%` }}
      >
        <div className={root}>
          <div className="flex gap-3">
            <div
              className={cn(
                bar,
                "size-10 shrink-0 rounded-full",
                hints && "[--shimmer-x:20] [--shimmer-y:20]",
              )}
            />
            <div className="flex flex-1 flex-col gap-2 pt-0.5">
              <div
                className={cn(
                  bar,
                  "h-3 w-1/3",
                  hints && "[--shimmer-x:52] [--shimmer-y:0]",
                )}
              />
              <div
                className={cn(
                  bar,
                  "h-3 w-full",
                  hints && "[--shimmer-x:52] [--shimmer-y:20]",
                )}
              />
              <div
                className={cn(
                  bar,
                  "h-3 w-4/5",
                  hints && "[--shimmer-x:52] [--shimmer-y:40]",
                )}
              />
            </div>
          </div>
          <div
            className={cn(
              bar,
              "rounded-document h-16 w-full",
              hints && "[--shimmer-x:0] [--shimmer-y:60]",
            )}
          />
        </div>
      </div>

      <div className={cn(field, "rounded-document flex flex-col gap-3 p-3")}>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          <Switch
            label="Shared container"
            checked={container}
            onChange={setContainer}
          />
          <Switch label="Position hints" checked={hints} onChange={setHints} />
          <Switch label="Tinted" checked={tinted} onChange={setTinted} />
        </div>
        <div className="flex items-center gap-3 text-xs">
          <label htmlFor={widthId} className="text-foreground/80 shrink-0">
            Width
          </label>
          <input
            id={widthId}
            type="range"
            min={50}
            max={100}
            step={5}
            value={width}
            aria-valuetext={`${width} percent`}
            onChange={(event) => setWidth(Number(event.target.value))}
            className="accent-foreground h-4 min-w-0 flex-1 cursor-pointer"
          />
          <span className="text-muted-foreground w-9 text-right tabular-nums">
            {width}%
          </span>
        </div>
        <p className="text-muted-foreground text-xs leading-relaxed">
          {container
            ? "The container sets the track from its width, so one sweep crosses every bar at any width."
            : "Without a container each bar sweeps its own width in the same time, so the sweeps drift apart."}
        </p>
        <pre className="overflow-x-auto">
          <code className={cn(mono, "text-muted-foreground")}>{used}</code>
        </pre>
      </div>
    </div>
  );
}

// Timing

const TEXT_ROWS = [
  { classes: "", code: "shimmer", note: "200 px/s, 100 ms pause" },
  { classes: "shimmer-speed-80", code: "shimmer-speed-80", note: "slower" },
  { classes: "shimmer-speed-500", code: "shimmer-speed-500", note: "faster" },
  {
    classes: "shimmer-duration-3000",
    code: "shimmer-duration-3000",
    note: "fixed 3 s sweep",
  },
  {
    classes: "shimmer-repeat-delay-0",
    code: "shimmer-repeat-delay-0",
    note: "no pause",
  },
  {
    classes: "shimmer-repeat-delay-1500",
    code: "shimmer-repeat-delay-1500",
    note: "1.5 s pause",
  },
  {
    classes: "[--shimmer-track-width:400px]",
    code: "[--shimmer-track-width:400px]",
    note: "timed for a 400px track",
  },
] as const;

const BAR_ROWS = [
  { classes: "", code: "shimmer shimmer-bg", note: "1000 px/s" },
  { classes: "shimmer-speed-300", code: "shimmer-speed-300", note: "300 px/s" },
] as const;

function Row({
  code,
  note,
  children,
}: {
  code: string;
  note: string;
  children: ReactNode;
}) {
  return (
    <li className="grid min-h-6 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 sm:grid-cols-[minmax(0,1fr)_auto_9rem]">
      {children}
      <span className={cn(mono, "text-foreground/80 text-right")}>{code}</span>
      <span className="text-muted-foreground hidden text-xs sm:block">
        {note}
      </span>
    </li>
  );
}

export function TwShimmerTimingDemo() {
  return (
    <ul className="flex w-full max-w-xl flex-col gap-2">
      {TEXT_ROWS.map((row) => (
        <Row key={row.code} code={row.code} note={row.note}>
          <span
            className={cn("shimmer text-foreground/40 text-sm", row.classes)}
          >
            Generating a summary
          </span>
        </Row>
      ))}
      {BAR_ROWS.map((row) => (
        <Row key={row.code} code={row.code} note={row.note}>
          <span
            aria-hidden
            className={cn(
              "shimmer shimmer-bg bg-muted block h-3 w-full rounded motion-reduce:animate-none",
              row.classes,
            )}
          />
        </Row>
      ))}
    </ul>
  );
}

// Angle and spread

const HEIGHTS = [200, 400] as const;

function HeightPicker({
  value,
  onChange,
}: {
  value: number;
  onChange: (value: (typeof HEIGHTS)[number]) => void;
}) {
  const labelId = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKeyDown = (event: KeyboardEvent) => {
    if (
      !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)
    )
      return;
    event.preventDefault();
    const next = HEIGHTS.findIndex((height) => height !== value);
    const height = HEIGHTS[next];
    if (height === undefined) return;
    onChange(height);
    refs.current[next]?.focus();
  };
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span id={labelId} className="text-foreground/80 text-xs">
        Track height
      </span>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        onKeyDown={onKeyDown}
        className={cn(field, "flex rounded-md p-0.5")}
      >
        {HEIGHTS.map((height, index) => {
          const checked = height === value;
          return (
            <button
              key={height}
              ref={(node) => {
                refs.current[index] = node;
              }}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              onClick={() => onChange(height)}
              className={cn(
                "focus-visible:ring-foreground/20 h-6 flex-1 rounded-[6px] px-2 text-xs tabular-nums outline-hidden focus-visible:ring-1",
                checked
                  ? "bg-background text-foreground dark:bg-foreground/[0.1]"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {height}px
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function TwShimmerShapeDemo() {
  const [angle, setAngle] = useState(15);
  const [spread, setSpread] = useState(240);
  const [height, setHeight] = useState<(typeof HEIGHTS)[number]>(200);

  const vars = {
    "--shimmer-angle": `${angle}deg`,
    "--shimmer-spread": `${spread}px`,
    "--shimmer-track-height": `${height}px`,
  } as CSSProperties;

  const code = [
    angle >= 0 ? `shimmer-angle-${angle}` : `[--shimmer-angle:${angle}deg]`,
    `shimmer-spread-${spread}`,
    `[--shimmer-track-height:${height}px]`,
  ].join(" ");

  return (
    <div className="flex w-full max-w-xl flex-col gap-4">
      <div style={vars} className="flex flex-col gap-3">
        <div
          aria-hidden
          className="shimmer shimmer-bg bg-muted rounded-document h-20 w-full motion-reduce:animate-none"
        />
        <p className="shimmer text-foreground/40 text-lg font-medium">
          Comparing three quotes
        </p>
      </div>

      <div className={cn(field, "rounded-document flex flex-col gap-3 p-3")}>
        <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          <Slider
            label="Angle"
            value={angle}
            min={-25}
            max={75}
            step={1}
            unit="°"
            spoken="degrees"
            onChange={setAngle}
          />
          <Slider
            label="Spread"
            value={spread}
            min={40}
            max={800}
            step={20}
            unit=" px"
            spoken="pixels"
            onChange={setSpread}
          />
          <HeightPicker value={height} onChange={setHeight} />
        </div>
        <p className="text-muted-foreground text-xs leading-relaxed">
          Set on the parent, so the block and the text both inherit them. A
          negative angle stops the sweep once track height times tan(angle)
          outweighs the spread.
        </p>
        <pre className="overflow-x-auto">
          <code className={cn(mono, "text-muted-foreground")}>{code}</code>
        </pre>
      </div>
    </div>
  );
}

// Reduced motion

const noop = () => () => {};

const renderPath = () => {
  if (CSS.supports("-webkit-mask-clip", "text")) return "compositor";
  if (
    CSS.supports("background-clip", "text") &&
    CSS.supports("color", "oklch(from red l c h)")
  )
    return "gradient";
  return "static";
};

const PATHS = {
  compositor:
    "This browser masks the text and moves the highlight on the compositor.",
  gradient: "This browser animates a text-clipped gradient.",
  static: "This browser is below the support floor, so the text stays plain.",
  unknown: "Checking how this browser draws the text shimmer.",
} as const;

export function TwShimmerMotionDemo() {
  const reduced = usePrefersReducedMotion();
  const path = useSyncExternalStore(noop, renderPath, () => "unknown" as const);

  const rows = [
    {
      code: "shimmer",
      state: reduced ? "Paused by the plugin" : "Moving",
      sample: (
        <span className="shimmer text-foreground/40 text-sm">
          Select this text
        </span>
      ),
    },
    {
      code: "shimmer shimmer-bg",
      state: reduced ? "Still moving" : "Moving",
      sample: (
        <span className="shimmer shimmer-bg bg-muted block h-3 w-full rounded" />
      ),
    },
    {
      code: "shimmer-bg motion-reduce:animate-none",
      state: reduced ? "Stopped" : "Moving",
      sample: (
        <span className="shimmer shimmer-bg bg-muted block h-3 w-full rounded motion-reduce:animate-none" />
      ),
    },
  ];

  return (
    <div className="flex w-full max-w-xl flex-col gap-4">
      <p role="status" className="text-sm">
        Reduced motion is {reduced ? "on" : "off"} for this page.
      </p>
      <ul className="flex flex-col gap-3">
        {rows.map((row) => (
          <li
            key={row.code}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-0.5"
          >
            {row.sample}
            <span className="text-muted-foreground text-right text-xs">
              {row.state}
            </span>
            <span className={cn(mono, "text-foreground/80 col-span-2")}>
              {row.code}
            </span>
          </li>
        ))}
      </ul>
      <p
        className={cn(
          field,
          "rounded-document text-muted-foreground p-3 text-xs leading-relaxed",
        )}
      >
        {PATHS[path]} Turn on reduced motion in your system settings to see the
        text pause while plain skeletons keep moving.
      </p>
    </div>
  );
}
