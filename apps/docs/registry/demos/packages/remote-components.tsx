"use client";

import {
  useRef,
  useState,
  type CSSProperties,
  useEffect,
  useId,
  type ReactNode,
} from "react";
import { Minus, Plus, RotateCw } from "lucide-react";
import {
  RemoteComponent,
  type RemoteComponentHandle,
  type RemoteComponentError,
  type RemoteStatus,
  RemoteHostProvider,
  frameCsp,
  type NetworkPolicy,
} from "@assistant-ui/remote-components-host-react";
import { cn } from "@/lib/utils";

// Overview: booking widget

type Pick = { day: string; time: string };

/**
 * The booking page. It owns its availability, reads `guests` and `selected`
 * from `rc.props`, and reports a pick through `rc.props.onSelect`.
 */
const BOOKING_PAGE = `<style>
  *, *::before, *::after { box-sizing: border-box; }
  body { margin: 0; }
  button { font: inherit; color: inherit; cursor: pointer; border: 1px solid var(--color-border); border-radius: var(--radius-md); background: transparent; }
  button:hover:not(:disabled) { background: var(--color-surface-muted); }
  button:focus-visible { outline: 2px solid var(--focus-ring, var(--color-accent)); outline-offset: 2px; }
  @media (prefers-reduced-motion: no-preference) {
    button { transition: background-color 120ms, color 120ms, border-color 120ms; }
  }
  .days { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; }
  .day { display: grid; gap: 1px; padding: 6px 4px; text-align: center; line-height: 1.25; }
  .day[aria-pressed="true"] { border-color: var(--color-text); }
  .day small { font-size: 12px; color: var(--color-text-muted); }
  .slots { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; margin-top: 8px; }
  .slot { height: 30px; font-variant-numeric: tabular-nums; }
  .slot[aria-pressed="true"] { background: var(--color-accent); border-color: var(--color-accent); color: var(--color-accent-text); }
  .slot:disabled { cursor: default; color: var(--color-text-muted); text-decoration: line-through; opacity: 0.6; }
</style>

<div class="days" id="days" role="group" aria-label="Day"></div>
<div class="slots" id="slots" role="group" aria-label="Time"></div>

<script>
  const DAYS = [
    ["Thu", "12", "Thursday"],
    ["Fri", "13", "Friday"],
    ["Sat", "14", "Saturday"],
    ["Sun", "15", "Sunday"],
    ["Mon", "16", "Monday"],
  ];
  const TIMES = ["17:30", "18:00", "18:30", "19:00", "19:30", "20:00", "20:30", "21:00"];
  // The largest party each table still seats, per day and time.
  const SEATS = [
    [8, 6, 4, 2, 0, 4, 6, 8],
    [6, 4, 2, 2, 0, 0, 4, 6],
    [4, 2, 0, 0, 2, 2, 4, 6],
    [8, 8, 6, 4, 4, 6, 8, 8],
    [8, 8, 8, 6, 6, 8, 8, 8],
  ];
  const label = (d) => DAYS[d][0] + " " + DAYS[d][1];
  let day = 0;

  const daysEl = document.getElementById("days");
  const slotsEl = document.getElementById("slots");
  const dayButtons = DAYS.map((_, d) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "day";
    b.addEventListener("click", () => { day = d; render(); });
    daysEl.append(b);
    return b;
  });
  const slotButtons = TIMES.map((time, t) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "slot";
    b.textContent = time;
    b.addEventListener("click", () => {
      rc.props.onSelect?.({ day: label(day), time });
    });
    slotsEl.append(b);
    return b;
  });

  function render() {
    const guests = Number(rc.props.guests) || 2;
    const selected = rc.props.selected ?? null;
    dayButtons.forEach((b, d) => {
      const open = SEATS[d].filter((s) => s >= guests).length;
      b.setAttribute("aria-pressed", String(d === day));
      b.setAttribute("aria-label", DAYS[d][2] + " " + DAYS[d][1] + ", " + (open ? open + " times open" : "full"));
      b.innerHTML = "<span>" + label(d) + "</span><small>" + (open ? open + " open" : "Full") + "</small>";
    });
    slotButtons.forEach((b, t) => {
      b.disabled = SEATS[day][t] < guests;
      b.setAttribute("aria-pressed", String(!!selected && selected.day === label(day) && selected.time === TIMES[t]));
    });
    if (selected) {
      const d = DAYS.findIndex((_, i) => label(i) === selected.day);
      const t = TIMES.indexOf(selected.time);
      if (d < 0 || t < 0 || SEATS[d][t] < guests) rc.props.onSelect?.(null);
    }
  }

  rc.addEventListener("props-changed", render);
</script>`;

const MIN_GUESTS = 1;
const MAX_GUESTS = 8;

const control =
  "border-border/60 hover:bg-foreground/[0.04] focus-visible:ring-ring/50 inline-flex items-center justify-center rounded-md border outline-none focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-40";

export function RemoteComponentsDemo() {
  const frame = useRef<RemoteComponentHandle>(null);
  const [guests, setGuests] = useState(2);
  const [selected, setSelected] = useState<Pick | null>(null);
  const [lastCall, setLastCall] = useState<string | null>(null);
  const [showFrame, setShowFrame] = useState(false);
  const [sandbox, setSandbox] = useState<string | null>(null);

  return (
    <div className="flex w-full max-w-md flex-col gap-3 text-sm">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-medium">Book a table</h3>
        <div
          role="group"
          aria-label="Guests"
          className="flex items-center gap-2"
        >
          <span className="text-muted-foreground">Guests</span>
          <button
            type="button"
            aria-label="Fewer guests"
            disabled={guests <= MIN_GUESTS}
            onClick={() => setGuests((g) => Math.max(MIN_GUESTS, g - 1))}
            className={cn(control, "size-7")}
          >
            <Minus aria-hidden className="size-3.5" />
          </button>
          <output aria-live="polite" className="w-4 text-center tabular-nums">
            {guests}
          </output>
          <button
            type="button"
            aria-label="More guests"
            disabled={guests >= MAX_GUESTS}
            onClick={() => setGuests((g) => Math.min(MAX_GUESTS, g + 1))}
            className={cn(control, "size-7")}
          >
            <Plus aria-hidden className="size-3.5" />
          </button>
        </div>
      </div>

      <RemoteComponent
        ref={frame}
        html={BOOKING_PAGE}
        network="none"
        frameTitle="Booking times"
        className={cn(
          "rounded-md outline-offset-4 transition-[outline-color] motion-reduce:transition-none",
          showFrame
            ? "outline-foreground/40 outline-1 outline-dashed"
            : "outline-transparent",
        )}
        style={{ "--focus-ring": "var(--ring)" } as CSSProperties}
        fallback={
          <div aria-hidden className="flex flex-col gap-2">
            <div className="bg-foreground/[0.04] h-12 rounded-md" />
            <div className="bg-foreground/[0.04] h-[66px] rounded-md" />
          </div>
        }
        errorFallback={(_, retry) => (
          <div className="flex items-center justify-between gap-3 py-6">
            <span className="text-muted-foreground">
              The booking page did not load.
            </span>
            <button
              type="button"
              onClick={retry}
              className={cn(control, "h-7 px-2.5 text-xs")}
            >
              Retry
            </button>
          </div>
        )}
        onReady={() =>
          setSandbox(frame.current?.iframe?.getAttribute("sandbox") ?? null)
        }
        guests={guests}
        selected={selected}
        onSelect={async (pick: Pick | null) => {
          setSelected(pick);
          setLastCall(`onSelect(${JSON.stringify(pick)})`);
        }}
      />

      <div className="flex items-center justify-between gap-3">
        <p aria-live="polite" className="min-w-0 truncate">
          {selected ? (
            <>
              {selected.day} at {selected.time}
              <span className="text-muted-foreground">
                , {guests} {guests === 1 ? "guest" : "guests"}
              </span>
            </>
          ) : (
            <span className="text-muted-foreground">Pick a time</span>
          )}
        </p>
        <div className="flex shrink-0 items-center gap-2">
          {selected ? (
            <button
              type="button"
              onClick={() => setSelected(null)}
              className={cn(control, "h-7 px-2.5 text-xs")}
            >
              Clear
            </button>
          ) : null}
          <button
            type="button"
            aria-pressed={showFrame}
            onClick={() => setShowFrame((v) => !v)}
            className={cn(
              control,
              "h-7 px-2.5 text-xs",
              showFrame && "bg-foreground/[0.06]",
            )}
          >
            Show frame
          </button>
        </div>
      </div>

      <p className="text-muted-foreground flex min-w-0 gap-4 font-mono text-xs">
        {showFrame ? (
          <span className="truncate">
            {`<iframe sandbox="${sandbox ?? ""}">`}
          </span>
        ) : (
          <>
            <span className="shrink-0">
              <span className="sr-only">Sent to the page: </span>
              {`guests={${guests}}`}
            </span>
            {lastCall ? (
              <span className="truncate">
                <span className="sr-only">Last call from the page: </span>
                {lastCall}
              </span>
            ) : null}
          </>
        )}
      </p>
    </div>
  );
}

// Layout

/**
 * Written for a browser window: `min-height: 100vh` with the footer pushed to
 * the bottom, and a media query on the window width. In a remote, the window
 * is the slot.
 */
const ORDER_PAGE = `<style>
  *, *::before, *::after { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: flex; flex-direction: column; gap: 8px; }
  .title { font-weight: 600; }
  .tags { display: flex; flex-wrap: wrap; gap: 4px; }
  .tag { padding: 1px 8px; border-radius: 999px; background: var(--color-surface-muted); font-size: 12px; white-space: nowrap; }
  .foot { margin-top: auto; display: flex; justify-content: space-between; gap: 8px; color: var(--color-text-muted); font-variant-numeric: tabular-nums; }
  @media (max-width: 240px) { .foot { flex-direction: column; gap: 0; } }
</style>
<div class="title">Order 1042</div>
<div class="tags">
  <span class="tag">Linen shirt</span>
  <span class="tag">Canvas tote</span>
  <span class="tag">Wool socks</span>
</div>
<div class="foot"><span>3 items</span><span>Total 84.00</span></div>`;

type LayoutMode = "auto" | "fixed" | "fit";
const LAYOUT_MODES: { value: LayoutMode; label: string }[] = [
  { value: "auto", label: "Auto height" },
  { value: "fixed", label: "Fixed 150px" },
  { value: "fit", label: "Fit content" },
];

const SLOT_STYLE: Record<LayoutMode, CSSProperties> = {
  auto: {},
  fixed: { height: 150 },
  fit: { width: "fit-content", maxWidth: "100%" },
};

const CODE: Record<LayoutMode, string> = {
  auto: "style={{}}",
  fixed: "style={{ height: 150 }}",
  fit: 'style={{ width: "fit-content" }}',
};

export function RemoteComponentsLayoutDemo() {
  const [width, setWidth] = useState(100);
  const [mode, setMode] = useState<LayoutMode>("auto");
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const name = useId();
  const widthId = useId();

  useEffect(() => {
    const slot =
      wrapperRef.current?.querySelector<HTMLElement>("[data-rc-slot]");
    if (!slot) return;
    const ro = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const box = entry.borderBoxSize[0];
      if (box)
        setSize({
          w: Math.round(box.inlineSize),
          h: Math.round(box.blockSize),
        });
    });
    ro.observe(slot);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="flex w-full max-w-md flex-col gap-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <fieldset className="flex items-center gap-1">
          <legend className="sr-only">Slot sizing</legend>
          {LAYOUT_MODES.map((m) => (
            <label
              key={m.value}
              className={cn(
                "has-[:focus-visible]:ring-ring/50 inline-flex h-7 cursor-pointer items-center rounded-md px-2.5 text-xs has-[:focus-visible]:ring-2",
                mode === m.value
                  ? "bg-foreground/[0.07] text-foreground"
                  : "text-muted-foreground hover:bg-foreground/[0.04]",
              )}
            >
              <input
                type="radio"
                name={name}
                className="sr-only"
                checked={mode === m.value}
                onChange={() => setMode(m.value)}
              />
              {m.label}
            </label>
          ))}
        </fieldset>
        <label
          htmlFor={widthId}
          className="text-muted-foreground flex items-center gap-2 text-xs"
        >
          Width
          <input
            id={widthId}
            type="range"
            min={40}
            max={100}
            value={width}
            onChange={(e) => setWidth(Number(e.target.value))}
            className="accent-foreground w-24"
          />
          <span className="w-8 tabular-nums">{width}%</span>
        </label>
      </div>

      <div className="bg-foreground/[0.025] dark:bg-foreground/[0.04] rounded-md p-3">
        <div ref={wrapperRef} style={{ width: `${width}%` }}>
          <RemoteComponent
            html={ORDER_PAGE}
            network="none"
            frameTitle="Order summary"
            style={SLOT_STYLE[mode]}
            className="outline-foreground/30 outline-1 outline-offset-2 outline-dashed"
            fallback={
              <div
                aria-hidden
                className="bg-foreground/[0.04] h-24 rounded-md"
              />
            }
          />
        </div>
      </div>

      <p className="text-muted-foreground flex flex-wrap justify-between gap-x-4 font-mono text-xs">
        <span>{CODE[mode]}</span>
        <span>{size ? `slot ${size.w} × ${size.h} px` : "measuring"}</span>
      </p>
    </div>
  );
}

// Callbacks

const CITIES = [
  "Lisbon",
  "Lima",
  "Lille",
  "Linz",
  "London",
  "Lyon",
  "Madrid",
  "Milan",
  "Munich",
  "Oslo",
  "Osaka",
  "Porto",
];

const REMOTE_TIMEOUT = 1000;

/**
 * Every keystroke aborts the previous search. The page also gives up after
 * `rc.props.timeout` ms, a name that is a host prop, so the host sends it
 * through `remoteProps`.
 */
const SEARCH_PAGE = `<style>
  *, *::before, *::after { box-sizing: border-box; }
  body { margin: 0; }
  input, button { font: inherit; color: inherit; }
  input { width: 100%; height: 30px; padding: 0 8px; border: 1px solid var(--color-border); border-radius: var(--radius-md); background: transparent; }
  input:focus-visible, button:focus-visible { outline: 2px solid var(--focus-ring, var(--color-accent)); outline-offset: 2px; }
  ul { list-style: none; margin: 8px 0 0; padding: 0; display: flex; flex-wrap: wrap; gap: 4px; min-height: 28px; }
  button { height: 28px; padding: 0 10px; border: 1px solid var(--color-border); border-radius: var(--radius-md); background: transparent; cursor: pointer; }
  button:hover { background: var(--color-surface-muted); }
  .note { margin: 6px 0 0; font-size: 12px; color: var(--color-text-muted); min-height: 18px; }
  .note.error { color: var(--color-danger); }
</style>
<input id="q" type="search" placeholder="Search cities" aria-label="Search cities" value="Li" autocomplete="off" />
<ul id="results" aria-label="Results"></ul>
<p class="note" id="note" aria-live="polite"></p>
<script>
  const q = document.getElementById("q");
  const results = document.getElementById("results");
  const note = document.getElementById("note");
  let controller = null;

  function say(text, error) {
    note.textContent = text;
    note.classList.toggle("error", !!error);
  }

  async function search() {
    controller?.abort();
    const own = new AbortController();
    controller = own;
    const timer = setTimeout(() => own.abort(), Number(rc.props.timeout) || 1000);
    say("Searching");
    try {
      const found = await rc.props.onSearch(q.value, { signal: own.signal });
      results.replaceChildren(...found.map((city) => {
        const li = document.createElement("li");
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = city;
        b.onclick = async () => say("Host replied: " + (await rc.props.onPick(city)));
        li.append(b);
        return li;
      }));
      say(found.length + (found.length === 1 ? " match" : " matches"));
    } catch (e) {
      if (controller !== own) return;
      if (own.signal.aborted) say("Gave up after " + rc.props.timeout + " ms", true);
      else say("Host error: " + e.message, true);
    } finally {
      clearTimeout(timer);
    }
  }

  q.addEventListener("input", search);
  rc.addEventListener("props-changed", () => { if (!controller) search(); });
</script>`;

const LATENCIES = [150, 600, 1500];

type CallEntry = { id: number; text: string; tone?: "muted" | "error" };

function sleep(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new Error("aborted"));
      },
      { once: true },
    );
  });
}

export function RemoteComponentsCallbacksDemo() {
  const [latency, setLatency] = useState(150);
  const [failing, setFailing] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [log, setLog] = useState<CallEntry[]>([]);
  const nextId = useRef(0);
  const name = useId();
  const failId = useId();

  const add = (text: string, tone?: CallEntry["tone"]) =>
    setLog((prev) =>
      [
        { id: nextId.current++, text, ...(tone ? { tone } : {}) },
        ...prev,
      ].slice(0, 3),
    );

  return (
    <div className="flex w-full max-w-md flex-col gap-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <fieldset className="flex items-center gap-1">
          <legend className="text-muted-foreground float-left mr-1.5 text-xs leading-7">
            Host latency
          </legend>
          {LATENCIES.map((ms) => (
            <label
              key={ms}
              className={cn(
                "has-[:focus-visible]:ring-ring/50 inline-flex h-7 cursor-pointer items-center rounded-md px-2 text-xs tabular-nums has-[:focus-visible]:ring-2",
                latency === ms
                  ? "bg-foreground/[0.07] text-foreground"
                  : "text-muted-foreground hover:bg-foreground/[0.04]",
              )}
            >
              <input
                type="radio"
                name={name}
                className="sr-only"
                checked={latency === ms}
                onChange={() => setLatency(ms)}
              />
              {ms} ms
            </label>
          ))}
        </fieldset>
        <label
          htmlFor={failId}
          className="text-muted-foreground flex items-center gap-1.5 text-xs"
        >
          <input
            id={failId}
            type="checkbox"
            checked={failing}
            onChange={(e) => setFailing(e.target.checked)}
            className="accent-foreground"
          />
          Throw in onSearch
        </label>
      </div>

      <RemoteComponent
        html={SEARCH_PAGE}
        network="none"
        frameTitle="City search"
        style={{ "--focus-ring": "var(--ring)" } as CSSProperties}
        fallback={
          <div
            aria-hidden
            className="bg-foreground/[0.04] h-[94px] rounded-md"
          />
        }
        remoteProps={{ timeout: REMOTE_TIMEOUT }}
        onSearch={async (
          query: string,
          { signal }: { signal: AbortSignal },
        ) => {
          const label = `onSearch(${JSON.stringify(query)})`;
          try {
            await sleep(latency, signal);
          } catch {
            add(`${label} aborted by the page`, "muted");
            throw new Error("aborted");
          }
          if (failing) {
            add(`${label} threw`, "error");
            throw new Error("search is down");
          }
          const q = query.trim().toLowerCase();
          const found = CITIES.filter((c) =>
            c.toLowerCase().startsWith(q),
          ).slice(0, 5);
          add(`${label} returned ${found.length}`);
          return found;
        }}
        onPick={async (city: string) => {
          const next = picked.includes(city) ? picked : [...picked, city];
          setPicked(next);
          add(`onPick(${JSON.stringify(city)}) returned ${next.length}`);
          return `${city} saved, ${next.length} in your list`;
        }}
      />

      <div className="flex flex-col gap-1">
        <p className="text-muted-foreground truncate font-mono text-xs">
          remoteProps={`{{ timeout: ${REMOTE_TIMEOUT} }}`}
        </p>
        <ol
          aria-label="Calls from the page"
          aria-live="polite"
          className="flex flex-col font-mono text-xs"
        >
          {log.length === 0 ? (
            <li className="text-muted-foreground">No calls yet</li>
          ) : (
            log.map((entry) => (
              <li
                key={entry.id}
                className={cn(
                  "truncate",
                  entry.tone === "muted" && "text-muted-foreground",
                  entry.tone === "error" && "text-destructive",
                )}
              >
                {entry.text}
              </li>
            ))
          )}
        </ol>
      </div>
    </div>
  );
}

// Loading and errors

const BUTTON_CSS = `<style>
  *, *::before, *::after { box-sizing: border-box; }
  body { margin: 0; }
  .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
  .muted { color: var(--color-text-muted); }
  button { font: inherit; color: inherit; height: 28px; padding: 0 10px; border: 1px solid var(--color-border); border-radius: var(--radius-md); background: transparent; cursor: pointer; }
  button:hover { background: var(--color-surface-muted); }
  button:focus-visible { outline: 2px solid var(--focus-ring, var(--color-accent)); outline-offset: 2px; }
</style>`;

const READY_PAGE = `${BUTTON_CSS}
<div class="row">
  <div><div>Invoice 2291</div><div class="muted">Due in 14 days</div></div>
  <span class="muted">Rendered by the page</span>
</div>`;

const CRASH_PAGE = `${BUTTON_CSS}
<div class="row">
  <span class="muted">Errors in the page reach the host.</span>
  <span class="row">
    <button id="throw" type="button">Throw</button>
    <button id="reject" type="button">Reject</button>
  </span>
</div>
<script>
  document.getElementById("throw").onclick = () => { throw new Error("Chart data was empty"); };
  document.getElementById("reject").onclick = () => { Promise.reject(new Error("Quote request failed")); };
</script>`;

type Scenario = "ready" | "crash" | "url" | "load" | "timeout" | "lazy";

const SCENARIOS: { value: Scenario; label: string; code: string }[] = [
  {
    value: "ready",
    label: "Ready",
    code: "html={page} fallback={<Skeleton />}",
  },
  {
    value: "crash",
    label: "Page error",
    code: "onError={(error, { fatal }) => …}",
  },
  {
    value: "url",
    label: "From a URL",
    code: 'src="/rc/rating.html" sandbox="allow-scripts"',
  },
  {
    value: "load",
    label: "No runtime",
    code: 'src="/robots.txt" sandbox="allow-scripts"',
  },
  {
    value: "timeout",
    label: "Timeout",
    code: 'src="/robots.txt" timeout={1500}',
  },
  { value: "lazy", label: "Lazy", code: 'loading="lazy"' },
];

type LoadEntry = {
  id: number;
  at: number;
  text: string;
  tone?: "error" | "muted";
};

function Skeleton() {
  return (
    <div
      aria-hidden
      className="bg-foreground/[0.04] h-10 animate-pulse rounded-md motion-reduce:animate-none"
    />
  );
}

function loadingErrorFallback(
  error: RemoteComponentError,
  retry: () => void,
): ReactNode {
  return (
    <div role="alert" className="flex items-center justify-between gap-3">
      <span className="min-w-0 truncate">
        <span className="text-destructive font-mono text-xs">{error.code}</span>{" "}
        <span className="text-muted-foreground">{error.message}</span>
      </span>
      <button
        type="button"
        onClick={retry}
        className="border-border/60 hover:bg-foreground/[0.04] focus-visible:ring-ring/50 inline-flex h-7 shrink-0 items-center rounded-md border px-2.5 text-xs outline-none focus-visible:ring-2"
      >
        Retry
      </button>
    </div>
  );
}

const STATUS_TONE: Record<RemoteStatus, string> = {
  idle: "text-muted-foreground",
  loading: "text-blue-500",
  ready: "text-foreground",
  error: "text-destructive",
};

export function RemoteComponentsLoadingDemo() {
  const [scenario, setScenario] = useState<Scenario>("ready");
  const [status, setStatus] = useState<RemoteStatus>("loading");
  const [log, setLog] = useState<LoadEntry[]>([]);
  const [rating, setRating] = useState(3);
  const frame = useRef<RemoteComponentHandle>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const startRef = useRef(0);
  const nextId = useRef(0);
  const name = useId();

  const add = (text: string, tone?: LoadEntry["tone"]) => {
    const at = Math.round(performance.now() - startRef.current);
    setLog((prev) =>
      [
        { id: nextId.current++, at, text, ...(tone ? { tone } : {}) },
        ...prev,
      ].slice(0, 3),
    );
  };

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    startRef.current = performance.now();
    const read = () => {
      const value = wrapper
        .querySelector("[data-rc-slot]")
        ?.getAttribute("data-rc-status") as RemoteStatus | null;
      if (value) setStatus(value);
    };
    read();
    const mo = new MutationObserver(read);
    mo.observe(wrapper, {
      subtree: true,
      attributes: true,
      attributeFilter: ["data-rc-status"],
    });
    return () => mo.disconnect();
  }, [scenario]);

  const choose = (next: Scenario) => {
    setLog([]);
    setScenario(next);
  };

  const reload = () => {
    startRef.current = performance.now();
    setLog([]);
    frame.current?.reload();
  };

  const common = {
    ref: frame,
    fallback: <Skeleton />,
    errorFallback: loadingErrorFallback,
    onReady: () => add("onReady()"),
    onError: (error: RemoteComponentError, { fatal }: { fatal: boolean }) =>
      add(`onError(${error.code}, fatal: ${fatal})`, fatal ? "error" : "muted"),
  };

  const current = SCENARIOS.find((s) => s.value === scenario)!;

  let remote: ReactNode;
  if (scenario === "ready")
    remote = (
      <RemoteComponent
        key="ready"
        {...common}
        html={READY_PAGE}
        network="none"
        frameTitle="Invoice"
      />
    );
  else if (scenario === "crash")
    remote = (
      <RemoteComponent
        key="crash"
        {...common}
        html={CRASH_PAGE}
        network="none"
        frameTitle="Error buttons"
      />
    );
  else if (scenario === "url")
    remote = (
      <RemoteComponent
        key="url"
        {...common}
        src="/rc/rating.html"
        sandbox="allow-scripts"
        frameTitle="Rating"
        style={{ width: "fit-content" }}
        value={rating}
        onRate={async (n: number) => {
          setRating(n);
          add(`onRate(${n})`);
        }}
      />
    );
  else if (scenario === "load")
    remote = (
      <RemoteComponent
        key="load"
        {...common}
        src="/robots.txt"
        sandbox="allow-scripts"
        frameTitle="Plain text file"
      />
    );
  else if (scenario === "timeout")
    remote = (
      <RemoteComponent
        key="timeout"
        {...common}
        src="/robots.txt"
        sandbox="allow-scripts"
        timeout={1500}
        frameTitle="Plain text file"
      />
    );
  else
    remote = (
      <div
        tabIndex={0}
        role="region"
        aria-label="Scroll to load the remote"
        className="focus-visible:ring-ring/50 h-24 overflow-y-auto rounded-md outline-none focus-visible:ring-2"
      >
        <p className="text-muted-foreground h-72 text-xs">
          Scroll down. The frame loads when its slot comes near the viewport.
        </p>
        <RemoteComponent
          key="lazy"
          {...common}
          loading="lazy"
          html={READY_PAGE}
          network="none"
          frameTitle="Invoice"
        />
      </div>
    );

  return (
    <div className="flex w-full max-w-md flex-col gap-3 text-sm">
      <fieldset className="flex flex-wrap items-center gap-1">
        <legend className="sr-only">Scenario</legend>
        {SCENARIOS.map((s) => (
          <label
            key={s.value}
            className={cn(
              "has-[:focus-visible]:ring-ring/50 inline-flex h-7 cursor-pointer items-center rounded-md px-2.5 text-xs has-[:focus-visible]:ring-2",
              scenario === s.value
                ? "bg-foreground/[0.07] text-foreground"
                : "text-muted-foreground hover:bg-foreground/[0.04]",
            )}
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={scenario === s.value}
              onChange={() => choose(s.value)}
            />
            {s.label}
          </label>
        ))}
      </fieldset>

      <div ref={wrapperRef} className="min-h-10">
        {remote}
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="text-muted-foreground min-w-0 truncate font-mono text-xs">
          {current.code}
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <span
            aria-live="polite"
            className={cn("font-mono text-xs", STATUS_TONE[status])}
          >
            {status}
          </span>
          <button
            type="button"
            onClick={reload}
            className="border-border/60 hover:bg-foreground/[0.04] focus-visible:ring-ring/50 inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-xs outline-none focus-visible:ring-2"
          >
            <RotateCw aria-hidden className="size-3.5" />
            Reload
          </button>
        </div>
      </div>

      <ol
        aria-label="Host callbacks"
        className="flex min-h-12 flex-col font-mono text-xs"
      >
        {log.map((entry) => (
          <li
            key={entry.id}
            className={cn(
              "flex gap-3",
              entry.tone === "error" && "text-destructive",
              entry.tone === "muted" && "text-muted-foreground",
            )}
          >
            <span className="text-muted-foreground w-14 shrink-0 text-right tabular-nums">
              {entry.at} ms
            </span>
            <span className="truncate">{entry.text}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

// Keyboard and focus

/** Three tab stops: a radio group (one stop, arrow keys inside), a field and a button. */
const SHIPPING_PAGE = `<style>
  *, *::before, *::after { box-sizing: border-box; }
  body { margin: 0; }
  form { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; }
  fieldset { display: flex; gap: 12px; margin: 0; padding: 0; border: 0; }
  legend { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  label { display: inline-flex; align-items: center; gap: 6px; }
  input, button { font: inherit; color: inherit; }
  input[type="radio"] { margin: 0; accent-color: var(--color-accent); }
  input[type="text"] { width: 96px; height: 28px; padding: 0 8px; border: 1px solid var(--color-border); border-radius: var(--radius-md); background: transparent; }
  button { height: 28px; padding: 0 10px; border: 1px solid var(--color-border); border-radius: var(--radius-md); background: transparent; cursor: pointer; }
  button:hover { background: var(--color-surface-muted); }
  :focus-visible { outline: 2px solid var(--focus-ring, var(--color-accent)); outline-offset: 2px; }
  .code { display: inline-flex; gap: 6px; }
</style>
<form>
  <fieldset>
    <legend>Delivery</legend>
    <label><input type="radio" name="speed" value="Standard" checked /> Standard</label>
    <label><input type="radio" name="speed" value="Express" /> Express</label>
  </fieldset>
  <span class="code">
    <input type="text" name="code" aria-label="Promo code" placeholder="Promo code" />
    <button type="submit">Apply</button>
  </span>
</form>
<script>
  const form = document.querySelector("form");
  const describe = (el) =>
    el.type === "radio" ? el.value + " delivery" : el.getAttribute("aria-label") || el.textContent.trim();
  form.addEventListener("focusin", (e) => rc.props.onFocusChange?.(describe(e.target)));
  form.onsubmit = (e) => {
    e.preventDefault();
    rc.props.onApply?.({ speed: form.speed.value, code: form.code.value });
  };
</script>`;

type Where = { side: "host" | "remote"; label: string } | null;

const field =
  "border-border/60 bg-background h-8 rounded-md border px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50";
const button =
  "border-border/60 hover:bg-foreground/[0.04] focus-visible:ring-ring/50 inline-flex h-8 items-center rounded-md border px-3 text-xs outline-none focus-visible:ring-2";

export function RemoteComponentsFocusDemo() {
  const frame = useRef<RemoteComponentHandle>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const [where, setWhere] = useState<Where>(null);
  const [remoteStop, setRemoteStop] = useState("");
  const [applied, setApplied] = useState<string | null>(null);
  const [shortcuts, setShortcuts] = useState(0);

  useEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === "IFRAME") setWhere({ side: "remote", label: "" });
      else
        setWhere({
          side: "host",
          label: target.getAttribute("aria-label") ?? target.textContent ?? "",
        });
    };
    const onFocusOut = (e: FocusEvent) => {
      if (!area.contains(e.relatedTarget as Node | null)) setWhere(null);
    };
    // A host shortcut. Key presses inside the frame stay there, so it does not fire.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.target === nameRef.current) return;
      e.preventDefault();
      setShortcuts((n) => n + 1);
      nameRef.current?.focus();
    };
    area.addEventListener("focusin", onFocusIn);
    area.addEventListener("focusout", onFocusOut);
    area.addEventListener("keydown", onKey);
    return () => {
      area.removeEventListener("focusin", onFocusIn);
      area.removeEventListener("focusout", onFocusOut);
      area.removeEventListener("keydown", onKey);
    };
  }, []);

  const status =
    where === null
      ? "Focus is outside"
      : where.side === "remote"
        ? `In the remote: ${remoteStop || "frame"}`
        : `On the host: ${where.label}`;

  return (
    <div className="flex w-full max-w-md flex-col gap-3 text-sm">
      <div ref={areaRef} className="flex flex-col gap-3">
        <input
          ref={nameRef}
          aria-label="Name"
          placeholder="Name"
          className={field}
        />
        <RemoteComponent
          ref={frame}
          html={SHIPPING_PAGE}
          network="none"
          frameTitle="Shipping options"
          style={{ "--focus-ring": "var(--ring)" } as CSSProperties}
          fallback={
            <div aria-hidden className="bg-foreground/[0.04] h-7 rounded-md" />
          }
          onFocusChange={async (label: string) => setRemoteStop(label)}
          onApply={async ({ speed, code }: { speed: string; code: string }) =>
            setApplied(`${speed}${code ? `, code ${code}` : ""}`)
          }
        />
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            className={cn(
              button,
              "bg-foreground text-background hover:bg-foreground/90",
            )}
          >
            Pay
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Focus first stop in the remote"
              onClick={() =>
                frame.current?.focus("first", { focusVisible: true })
              }
              className={button}
            >
              Focus first
            </button>
            <button
              type="button"
              aria-label="Focus last stop in the remote"
              onClick={() =>
                frame.current?.focus("last", { focusVisible: true })
              }
              className={button}
            >
              Focus last
            </button>
          </div>
        </div>
      </div>

      <div className="text-muted-foreground flex flex-col gap-0.5 text-xs">
        <p
          aria-live="polite"
          className={cn(where?.side === "remote" && "text-blue-500")}
        >
          {status}
        </p>
        <p>
          Tab crosses the frame edge both ways. Press / to jump to Name: the
          host shortcut fires on host controls, not inside the remote
          {shortcuts > 0 ? ` (fired ${shortcuts}×)` : ""}.
          {applied ? ` Applied: ${applied}.` : ""}
        </p>
      </div>
    </div>
  );
}

// Overlays

/**
 * The page asks the host to draw a popover menu and a dialog with
 * `rc.overlay()`. The dialog opens a popover of its own. Overlay markup sits
 * in <template>s and goes over as an HTML string with the shared stylesheet.
 */
const FILES_PAGE = `<style id="ui">
  *, *::before, *::after { box-sizing: border-box; }
  body { margin: 0; }
  button, input { font: inherit; color: inherit; }
  button { height: 28px; padding: 0 10px; border: 1px solid var(--color-border); border-radius: var(--radius-md); background: transparent; cursor: pointer; white-space: nowrap; }
  button:hover { background: var(--color-surface-muted); }
  input { height: 28px; padding: 0 8px; border: 1px solid var(--color-border); border-radius: var(--radius-md); background: transparent; min-width: 0; }
  :focus-visible { outline: 2px solid var(--focus-ring, var(--color-accent)); outline-offset: 2px; }
  .row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .muted { color: var(--color-text-muted); }
  .surface { background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-lg, 12px); box-shadow: 0 8px 24px rgb(0 0 0 / 0.12); }
  .menu { display: grid; padding: 4px; }
  .menu button { border: 0; text-align: left; display: flex; justify-content: space-between; gap: 16px; }
  .menu button[aria-checked="true"]::after { content: "✓"; }
</style>

<div class="row">
  <button id="sort" aria-haspopup="menu" aria-expanded="false">Sort: Newest</button>
  <button id="rename" aria-haspopup="dialog">Rename list</button>
</div>
<ul id="files" style="list-style: none; margin: 8px 0 0; padding: 0; display: grid; gap: 2px"></ul>

<template id="menu">
  <div class="surface menu" role="menu" aria-label="Sort by"></div>
  <script>
    const menu = document.querySelector(".menu");
    function render() {
      menu.replaceChildren(...(rc.props.items || []).map((item) => {
        const b = document.createElement("button");
        b.setAttribute("role", "menuitemradio");
        b.setAttribute("aria-checked", String(item === rc.props.selected));
        b.textContent = item;
        b.onclick = () => rc.props.onSelect(item);
        return b;
      }));
    }
    menu.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const items = [...menu.querySelectorAll("button")];
      const i = items.indexOf(document.activeElement);
      items[(i + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length].focus();
    });
    rc.addEventListener("props-changed", render);
  </script>
</template>

<template id="dialog">
  <form class="surface" style="padding: 16px; width: 300px; max-width: 100%; display: grid; gap: 12px">
    <div style="font-weight: 600">Rename list</div>
    <input name="title" aria-label="List name" />
    <div class="row">
      <span class="muted">Color</span>
      <button type="button" id="color" aria-haspopup="menu" aria-expanded="false"></button>
    </div>
    <div class="row" style="justify-content: flex-end">
      <button type="button" id="cancel">Cancel</button>
      <button type="submit">Save</button>
    </div>
  </form>
  <template id="colors">
    <div class="surface menu" role="menu" aria-label="Color"></div>
    <script>
      const list = document.querySelector(".menu");
      rc.addEventListener("props-changed", () => {
        list.replaceChildren(...rc.props.colors.map((c) => {
          const b = document.createElement("button");
          b.setAttribute("role", "menuitemradio");
          b.setAttribute("aria-checked", String(c === rc.props.selected));
          b.textContent = c;
          b.onclick = () => rc.props.onPick(c);
          return b;
        }));
      });
    </script>
  </template>
  <script>
    const form = document.querySelector("form");
    const colorButton = document.getElementById("color");
    let color = "Sand";
    let picker = null;
    const showColor = () => { colorButton.textContent = color; };
    rc.addEventListener("props-changed", () => {
      form.title.value = rc.props.initial || "";
      color = rc.props.color || color;
      showColor();
    }, { once: true });
    colorButton.onclick = () => {
      if (picker) { picker.close(); picker = null; colorButton.ariaExpanded = "false"; return; }
      colorButton.ariaExpanded = "true";
      picker = rc.overlay({
        kind: "popover",
        html: document.getElementById("ui").outerHTML + document.getElementById("colors").innerHTML,
        anchor: colorButton,
        placement: { side: "bottom", align: "start" },
        matchAnchorWidth: true,
        props: {
          colors: ["Sand", "Moss", "Slate", "Rust"],
          selected: color,
          onPick: (c) => { color = c; showColor(); picker.close(); picker = null; colorButton.ariaExpanded = "false"; },
        },
        onDismiss: () => { picker = null; colorButton.ariaExpanded = "false"; },
      });
    };
    form.onsubmit = (e) => { e.preventDefault(); rc.props.onSave({ title: form.title.value, color }); };
    document.getElementById("cancel").onclick = () => rc.props.onCancel();
  </script>
</template>

<script>
  const FILES = [["Atlas brief", 1], ["Budget", 5], ["Roadmap", 3]];
  const SORTS = ["Newest", "Oldest", "Name"];
  const sortButton = document.getElementById("sort");
  const renameButton = document.getElementById("rename");
  const files = document.getElementById("files");
  let sort = "Newest";
  let menu = null;
  let title = "Shared files";
  let color = "Sand";

  function renderFiles() {
    const sorted = FILES.slice().sort((a, b) =>
      sort === "Name" ? a[0].localeCompare(b[0]) : sort === "Newest" ? a[1] - b[1] : b[1] - a[1]);
    files.replaceChildren(...sorted.map(([name, days]) => {
      const li = document.createElement("li");
      li.className = "row";
      li.style.justifyContent = "space-between";
      li.innerHTML = "<span></span><span class='muted'></span>";
      li.children[0].textContent = name;
      li.children[1].textContent = days + (days === 1 ? " day ago" : " days ago");
      return li;
    }));
    sortButton.textContent = "Sort: " + sort;
    renameButton.textContent = title + " (" + color + ")";
  }

  const report = (text) => rc.props.onEvent && rc.props.onEvent(text);
  const placement = () => ({ side: rc.props.side === "top" ? "top" : "bottom", align: "start" });

  function closeMenu() {
    menu && menu.close();
    menu = null;
    sortButton.ariaExpanded = "false";
  }

  function pick(item) {
    sort = item;
    renderFiles();
    menu.update({ items: SORTS, selected: sort, onSelect: pick });
    report("menu.update({ selected: '" + item + "' })");
  }

  sortButton.onclick = () => {
    if (menu) { closeMenu(); report("menu closed by its anchor"); return; }
    sortButton.ariaExpanded = "true";
    menu = rc.overlay({
      kind: "popover",
      html: document.getElementById("ui").outerHTML + document.getElementById("menu").innerHTML,
      anchor: sortButton,
      placement: placement(),
      offset: 4,
      props: { items: SORTS, selected: sort, onSelect: pick },
      onDismiss: (reason) => {
        menu = null;
        sortButton.ariaExpanded = "false";
        report("menu dismissed: " + reason);
      },
    });
    menu.ready.then(() => report("menu open"), (e) => report("menu refused: " + e.message));
  };

  renameButton.onclick = () => {
    const dialog = rc.overlay({
      kind: "dialog",
      label: "Rename list",
      html: document.getElementById("ui").outerHTML + document.getElementById("dialog").innerHTML,
      props: {
        initial: title,
        color,
        onSave: (next) => {
          title = next.title || title;
          color = next.color;
          renderFiles();
          dialog.close();
          report("dialog saved: " + title + ", " + color);
        },
        onCancel: () => { dialog.close(); report("dialog cancelled"); },
      },
      onDismiss: (reason) => report("dialog dismissed: " + reason),
    });
  };

  rc.addEventListener("props-changed", () => {
    if (menu) menu.setOptions({ placement: placement() });
  });
  renderFiles();
</script>`;

type Side = "bottom" | "top";

export function RemoteComponentsOverlaysDemo() {
  const [side, setSide] = useState<Side>("bottom");
  const [log, setLog] = useState<{ id: number; text: string }[]>([]);
  const nextId = useRef(0);
  const name = useId();

  return (
    <div className="flex w-full max-w-md flex-col gap-3 text-sm">
      <fieldset className="flex items-center gap-1">
        <legend className="text-muted-foreground float-left mr-1.5 text-xs leading-7">
          Menu opens
        </legend>
        {(["bottom", "top"] as const).map((value) => (
          <label
            key={value}
            className={cn(
              "has-[:focus-visible]:ring-ring/50 inline-flex h-7 cursor-pointer items-center rounded-md px-2.5 text-xs has-[:focus-visible]:ring-2",
              side === value
                ? "bg-foreground/[0.07] text-foreground"
                : "text-muted-foreground hover:bg-foreground/[0.04]",
            )}
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={side === value}
              onChange={() => setSide(value)}
            />
            {value === "bottom" ? "Below" : "Above"}
          </label>
        ))}
      </fieldset>

      <RemoteComponent
        html={FILES_PAGE}
        network="none"
        frameTitle="Shared files"
        style={{ "--focus-ring": "var(--ring)" } as CSSProperties}
        fallback={
          <div
            aria-hidden
            className="bg-foreground/[0.04] h-[100px] rounded-md"
          />
        }
        side={side}
        onEvent={async (text: string) =>
          setLog((prev) =>
            [{ id: nextId.current++, text }, ...prev].slice(0, 3),
          )
        }
      />

      <ol
        aria-label="Overlay events"
        aria-live="polite"
        className="flex min-h-12 flex-col font-mono text-xs"
      >
        {log.length === 0 ? (
          <li className="text-muted-foreground">
            Open the menu or the dialog. Escape and outside clicks dismiss them.
          </li>
        ) : (
          log.map((entry, i) => (
            <li
              key={entry.id}
              className={cn("truncate", i > 0 && "text-muted-foreground")}
            >
              {entry.text}
            </li>
          ))
        )}
      </ol>
    </div>
  );
}

// Theming

/**
 * No colors or fonts of its own: inherited properties and custom properties
 * cross from the slot. On `theme-changed` the page reads what arrived and
 * reports it.
 */
const INVOICE_PAGE = `<style>
  *, *::before, *::after { box-sizing: border-box; }
  body { margin: 0; }
  .card { display: grid; gap: 8px; }
  .head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
  .title { font-weight: 600; }
  .badge::before { content: var(--badge, ""); font-size: 12px; color: var(--color-text-muted); }
  .muted { color: var(--color-text-muted); }
  .row { display: flex; gap: 8px; flex-wrap: wrap; }
  button { font: inherit; height: 30px; padding: 0 12px; border-radius: var(--radius-md); border: 1px solid var(--color-border); background: transparent; color: inherit; cursor: pointer; }
  button.primary { background: var(--color-accent); border-color: var(--color-accent); color: var(--color-accent-text); }
  button:focus-visible { outline: 2px solid var(--focus-ring, var(--color-accent)); outline-offset: 2px; }
</style>
<div class="card">
  <div class="head"><span class="title">Invoice 1042</span><span class="badge"></span></div>
  <div class="muted">Due in 14 days, 1,280.00 total</div>
  <div class="row"><button class="primary" type="button">Pay now</button><button type="button">Download</button></div>
</div>
<script>
  let events = 0;
  rc.addEventListener("theme-changed", () => {
    events += 1;
    const style = getComputedStyle(document.documentElement);
    let vars = 0;
    for (let i = 0; i < style.length; i++) if (style[i].startsWith("--")) vars += 1;
    rc.props.onTheme && rc.props.onTheme({
      events,
      vars,
      scheme: style.colorScheme || "normal",
      font: style.fontFamily.split(",")[0].replace(/["']/g, ""),
      accent: style.getPropertyValue("--color-accent").trim() || "unset",
      radius: style.getPropertyValue("--radius-md").trim() || "unset",
    });
  });
</script>`;

const ACCENTS: { label: string; vars: Record<string, string> }[] = [
  { label: "Page", vars: {} },
  {
    label: "Blue",
    vars: {
      "--primary": "oklch(0.55 0.2 260)",
      "--primary-foreground": "oklch(0.98 0 0)",
    },
  },
  {
    label: "Moss",
    vars: {
      "--primary": "oklch(0.52 0.12 145)",
      "--primary-foreground": "oklch(0.98 0 0)",
    },
  },
  {
    label: "Rust",
    vars: {
      "--primary": "oklch(0.55 0.16 40)",
      "--primary-foreground": "oklch(0.98 0 0)",
    },
  },
];

const FONTS: { label: string; family: string | undefined }[] = [
  { label: "Page", family: undefined },
  { label: "Serif", family: 'Georgia, "Times New Roman", serif' },
  { label: "Mono", family: "var(--font-mono)" },
];

const RADII = ["2px", "8px", "16px"];

const LISTED = ["--primary", "--primary-foreground", "--radius-md", "--ring"];

type Report = {
  events: number;
  vars: number;
  scheme: string;
  font: string;
  accent: string;
  radius: string;
};

function Choice<T extends string>({
  legend,
  value,
  options,
  onChange,
}: {
  legend: string;
  value: T;
  options: readonly T[];
  onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className="flex items-center gap-1">
      <legend className="text-muted-foreground float-left mr-1.5 w-12 text-xs leading-7">
        {legend}
      </legend>
      {options.map((option) => (
        <label
          key={option}
          className={cn(
            "has-[:focus-visible]:ring-ring/50 inline-flex h-7 cursor-pointer items-center rounded-md px-2 text-xs has-[:focus-visible]:ring-2",
            value === option
              ? "bg-foreground/[0.07] text-foreground"
              : "text-muted-foreground hover:bg-foreground/[0.04]",
          )}
        >
          <input
            type="radio"
            name={name}
            className="sr-only"
            checked={value === option}
            onChange={() => onChange(option)}
          />
          {option}
        </label>
      ))}
    </fieldset>
  );
}

export function RemoteComponentsThemingDemo() {
  const [accent, setAccent] = useState("Page");
  const [font, setFont] = useState("Page");
  const [radius, setRadius] = useState("8px");
  const [tokens, setTokens] = useState(true);
  const [listed, setListed] = useState(false);
  const [report, setReport] = useState<Report | null>(null);
  const tokensId = useId();
  const listedId = useId();

  const family = FONTS.find((f) => f.label === font)!.family;
  const slotStyle = {
    ...ACCENTS.find((a) => a.label === accent)!.vars,
    "--radius-md": radius,
    "--focus-ring": "var(--ring)",
    // The host re-reads the theme when the slot style changes; provider options alone do not trigger it.
    "--theme-options": `${tokens ? 1 : 0}${listed ? 1 : 0}`,
    ...(family ? { fontFamily: family } : {}),
  } as CSSProperties;

  return (
    <div className="flex w-full max-w-md flex-col gap-3 text-sm">
      <div className="flex flex-col gap-1">
        <Choice
          legend="Accent"
          value={accent}
          options={ACCENTS.map((a) => a.label)}
          onChange={setAccent}
        />
        <Choice
          legend="Font"
          value={font}
          options={FONTS.map((f) => f.label)}
          onChange={setFont}
        />
        <Choice
          legend="Radius"
          value={radius}
          options={RADII}
          onChange={setRadius}
        />
      </div>

      <RemoteHostProvider
        theme={{
          tokens,
          extraVars: { "--badge": '"Paid by card"' },
          ...(listed ? { vars: LISTED } : {}),
        }}
      >
        <RemoteComponent
          html={INVOICE_PAGE}
          network="none"
          frameTitle="Invoice"
          style={slotStyle}
          fallback={
            <div
              aria-hidden
              className="bg-foreground/[0.04] h-[86px] rounded-md"
            />
          }
          onTheme={async (next: Report) => setReport(next)}
        />
      </RemoteHostProvider>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <label
          htmlFor={tokensId}
          className="text-muted-foreground flex items-center gap-1.5"
        >
          <input
            id={tokensId}
            type="checkbox"
            checked={tokens}
            onChange={(e) => setTokens(e.target.checked)}
            className="accent-foreground"
          />
          Canonical tokens
        </label>
        <label
          htmlFor={listedId}
          className="text-muted-foreground flex items-center gap-1.5"
        >
          <input
            id={listedId}
            type="checkbox"
            checked={listed}
            onChange={(e) => setListed(e.target.checked)}
            className="accent-foreground"
          />
          Only listed variables
        </label>
      </div>

      <dl
        aria-label="What the page received"
        className="text-muted-foreground grid grid-cols-2 gap-x-4 font-mono text-xs"
      >
        {(
          [
            ["--color-accent", report?.accent],
            ["--radius-md", report?.radius],
            ["font-family", report?.font],
            ["color-scheme", report?.scheme],
            ["custom properties", report?.vars],
            ["theme-changed", report?.events],
          ] as const
        ).map(([key, value]) => (
          <div key={key} className="flex min-w-0 justify-between gap-2">
            <dt className="truncate">{key}</dt>
            <dd className="text-foreground truncate">{value ?? "…"}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

// Isolation

const FORECAST =
  "https://api.open-meteo.com/v1/forecast?latitude=38.72&longitude=-9.14&current=temperature_2m";

/** Tries to reach the host page, cookies, storage and the network, and prints what happened. */
const PROBE_PAGE = `<style>
  *, *::before, *::after { box-sizing: border-box; }
  body { margin: 0; }
  dl { display: grid; grid-template-columns: auto 1fr; gap: 2px 16px; margin: 0; }
  dt { color: var(--color-text-muted); }
  dd { margin: 0; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: var(--font-mono); font-size: 12px; line-height: 1.6; }
  dd[data-ok="0"] { color: var(--color-text-muted); }
  button { font: inherit; color: inherit; height: 24px; padding: 0 8px; border: 1px solid var(--color-border); border-radius: var(--radius-md); background: transparent; cursor: pointer; font-size: 12px; }
  button:hover { background: var(--color-surface-muted); }
  button:focus-visible { outline: 2px solid var(--focus-ring, var(--color-accent)); outline-offset: 2px; }
</style>
<dl>
  <dt>Origin</dt><dd id="origin"></dd>
  <dt>Host page</dt><dd id="host"></dd>
  <dt>Cookies</dt><dd id="cookies"></dd>
  <dt>Storage</dt><dd id="storage"></dd>
  <dt>Network</dt><dd><button id="fetch" type="button">Try fetch</button> <span id="net" aria-live="polite"></span></dd>
</dl>
<script>
  const out = (id, text, ok) => {
    const el = document.getElementById(id);
    el.textContent = text;
    el.dataset.ok = ok ? "1" : "0";
  };
  out("origin", location.origin === "null" ? "null (opaque)" : location.host, location.origin !== "null");
  try { out("host", "read: " + parent.document.title, true); } catch { out("host", "blocked", false); }
  try { out("cookies", document.cookie ? "readable" : "none of the host's", true); } catch { out("cookies", "blocked", false); }
  try {
    const visits = Number(localStorage.getItem("visits") || 0) + 1;
    localStorage.setItem("visits", String(visits));
    out("storage", visits + (visits === 1 ? " load" : " loads") + " on this origin", true);
  } catch { out("storage", "blocked", false); }
  document.getElementById("fetch").onclick = async () => {
    out("net", "…", false);
    try {
      const res = await fetch(${JSON.stringify(FORECAST)});
      out("net", "Open-Meteo answered " + res.status, true);
    } catch { out("net", "blocked", false); }
  };
</script>`;

type IsolationMode = "opaque" | "scf" | "url";
type Network = "none" | "public" | "list";

const ISOLATION_MODES: { value: IsolationMode; label: string }[] = [
  { value: "opaque", label: "Opaque" },
  { value: "scf", label: "Safe Content Frame" },
  { value: "url", label: "Own-origin URL" },
];

const NETWORKS: { value: Network; label: string; policy: NetworkPolicy }[] = [
  { value: "none", label: "None", policy: "none" },
  { value: "public", label: "Public", policy: "public" },
  {
    value: "list",
    label: "Open-Meteo only",
    policy: ["https://api.open-meteo.com"],
  },
];

function Segmented<T extends string>({
  legend,
  value,
  options,
  onChange,
}: {
  legend: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className="flex flex-wrap items-center gap-1">
      <legend className="text-muted-foreground float-left mr-1.5 w-16 text-xs leading-7">
        {legend}
      </legend>
      {options.map((o) => (
        <label
          key={o.value}
          className={cn(
            "has-[:focus-visible]:ring-ring/50 inline-flex h-7 cursor-pointer items-center rounded-md px-2 text-xs has-[:focus-visible]:ring-2",
            value === o.value
              ? "bg-foreground/[0.07] text-foreground"
              : "text-muted-foreground hover:bg-foreground/[0.04]",
          )}
        >
          <input
            type="radio"
            name={name}
            className="sr-only"
            checked={value === o.value}
            onChange={() => onChange(o.value)}
          />
          {o.label}
        </label>
      ))}
    </fieldset>
  );
}

function isolationErrorFallback(error: RemoteComponentError) {
  return (
    <p role="alert" className="text-xs">
      <span className="text-destructive font-mono">{error.code}</span>{" "}
      <span className="text-muted-foreground">{error.message}</span>
    </p>
  );
}

export function RemoteComponentsIsolationDemo() {
  const [mode, setMode] = useState<IsolationMode>("opaque");
  const [network, setNetwork] = useState<Network>("none");
  const [sandbox, setSandbox] = useState<string | null>(null);
  const frame = useRef<RemoteComponentHandle>(null);
  const policy = NETWORKS.find((n) => n.value === network)!.policy;
  const csp = frameCsp(policy) ?? "connect-src https: wss:";

  const common = {
    ref: frame,
    network: policy,
    style: { "--focus-ring": "var(--ring)" } as CSSProperties,
    fallback: (
      <div aria-hidden className="bg-foreground/[0.04] h-[104px] rounded-md" />
    ),
    errorFallback: isolationErrorFallback,
    onReady: () =>
      setSandbox(frame.current?.iframe?.getAttribute("sandbox") ?? ""),
  };

  return (
    <div className="flex w-full max-w-md flex-col gap-3 text-sm">
      <div className="flex flex-col gap-1">
        <Segmented
          legend="Isolation"
          value={mode}
          options={ISOLATION_MODES}
          onChange={(m) => {
            setSandbox(null);
            setMode(m);
          }}
        />
        <Segmented
          legend="Network"
          value={network}
          options={NETWORKS}
          onChange={(n) => {
            setSandbox(null);
            setNetwork(n);
          }}
        />
      </div>

      <div className="min-h-[104px]">
        {mode === "opaque" ? (
          <RemoteComponent
            key={`opaque-${network}`}
            {...common}
            html={PROBE_PAGE}
            frameTitle="Probe"
          />
        ) : mode === "scf" ? (
          <RemoteHostProvider scf={{ salt: "instance" }}>
            <RemoteComponent
              key={`scf-${network}`}
              {...common}
              html={PROBE_PAGE}
              isolation="scf"
              instanceId="library-probe"
              frameTitle="Probe"
            />
          </RemoteHostProvider>
        ) : (
          <RemoteComponent
            key={`url-${network}`}
            {...common}
            src="/rc/rating.html"
            frameTitle="Rating"
          />
        )}
      </div>

      <div className="flex items-end justify-between gap-3">
        <div className="text-muted-foreground flex min-w-0 flex-col font-mono text-xs">
          <span className="truncate">{`sandbox="${sandbox ?? "…"}"`}</span>
          <span className="truncate">{csp}</span>
        </div>
        <button
          type="button"
          onClick={() => frame.current?.reload()}
          className="border-border/60 hover:bg-foreground/[0.04] focus-visible:ring-ring/50 inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md border px-2.5 text-xs outline-none focus-visible:ring-2"
        >
          <RotateCw aria-hidden className="size-3.5" />
          Reload
        </button>
      </div>
    </div>
  );
}
