"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  Camera,
  Copy,
  Eraser,
  Minus,
  Play,
  Plus,
  RotateCcw,
  ScanSearch,
  StepForward,
  X,
} from "lucide-react";
import {
  buildCsp,
  clearWidgetStorage,
  DEFAULT_CDN_ORIGINS,
  DEFAULT_LIGHT_TOKENS,
  defaultThemeTokens,
  previewWidget,
  readThemeTokens,
  widgetStorageSalt,
  type ColorScheme,
  type ConsoleEntry,
  type CspOptions,
  type EndResult,
  type McpAppInitializeParams,
  type ThemeTokens,
  type ToolCallRequest,
  type UiMessageParams,
  type WidgetError,
  type WidgetInspection,
  type WidgetSize,
} from "generative-frame";
import {
  createWidgetToolkit,
  useAssistantUiThemeTokens,
} from "generative-frame/assistant-ui";
import {
  buildWidgetGuidance,
  WIDGET_MODULES,
  type WidgetModule,
} from "generative-frame/prompts";
import {
  useThemeTokens,
  useWidget,
  Widget,
  type WidgetProps,
} from "generative-frame/react";
import {
  buildRepairFeedback,
  repairLoop,
  type RepairLoopResult,
} from "generative-frame/repair";
import {
  applyPatch,
  createStateStore,
  defineCatalog,
  emptySpec,
  formatSpecIssues,
  parseSpecStream,
  resolveSpec,
  validateSpec,
  type PatchOperation,
} from "generative-frame/spec";
import {
  SpecPlaceholder,
  SpecRenderer,
  useSpecStream,
  type SpecComponentProps,
  type SpecComponents,
  type SpecPlaceholderProps,
} from "generative-frame/spec/react";
import {
  createSpecTools,
  specGuidanceModule,
} from "generative-frame/spec/tools";
import {
  applyWidgetEdits,
  buildWidgetInstructions,
  createWidgetRegistry,
  createWidgetTools,
  getToolDeclarations,
  toAISDKTools,
  type JsonSchema,
  type WidgetRecord,
} from "generative-frame/tools";
import { SafeContentFrame } from "safe-content-frame";
import {
  field,
  ghostButton,
  inkButton,
  mono,
} from "@/components/assistant-ui/elements/surfaces";
import { cn } from "@/lib/utils";

// Overview: a streamed widget

const PROMPT = "Show how long it takes to reach other planets at a few speeds";

/** What the fake model writes: an HTML fragment styled only with the frame's theme variables. */
const WIDGET_CODE = `<style>
  .w { padding: 14px 16px; font: 13px/1.4 var(--font-sans); color: var(--color-text); }
  .top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; margin-bottom: 10px; }
  .top h3 { margin: 0; font-size: 13px; font-weight: 600; }
  .seg { display: flex; gap: 2px; padding: 2px; border-radius: 999px; background: var(--color-surface-muted); }
  .seg button { font: inherit; font-size: 12px; padding: 3px 10px; border: 0; border-radius: 999px; background: transparent; color: var(--color-text-muted); cursor: pointer; }
  .seg button[aria-pressed="true"] { background: var(--color-surface); color: var(--color-text); box-shadow: 0 0 0 1px var(--color-border); }
  .seg button:focus-visible { outline: 2px solid var(--color-accent); outline-offset: 1px; }
  .row { display: grid; grid-template-columns: 10px 60px 1fr 78px; align-items: center; gap: 10px; height: 26px; }
  .dot { width: 10px; height: 10px; border-radius: 50%; background: var(--c); }
  .track { height: 6px; border-radius: 999px; background: var(--color-surface-muted); overflow: hidden; }
  .bar { display: block; height: 100%; border-radius: inherit; background: var(--c); transition: width .5s cubic-bezier(.2, 0, 0, 1); }
  .t { text-align: right; font-variant-numeric: tabular-nums; color: var(--color-text-muted); }
  .note { margin: 8px 0 0; font-size: 11px; color: var(--color-text-subtle); }
  @media (prefers-reduced-motion: reduce) { .bar { transition: none; } }
</style>
<div class="w">
  <div class="top">
    <h3>Travel time from Earth</h3>
    <div class="seg" role="group" aria-label="Speed">
      <button type="button" data-v="900" aria-pressed="false">Jet</button>
      <button type="button" data-v="61000" aria-pressed="true">Probe</button>
      <button type="button" data-v="1079252849" aria-pressed="false">Light</button>
    </div>
  </div>
  <div class="row" style="--c: var(--chart-1)" data-km="384400">
    <span class="dot"></span><span>Moon</span>
    <span class="track"><span class="bar" style="width: 43.6%"></span></span>
    <span class="t">6.3 hours</span>
  </div>
  <div class="row" style="--c: var(--chart-2)" data-km="225000000">
    <span class="dot"></span><span>Mars</span>
    <span class="track"><span class="bar" style="width: 68.8%"></span></span>
    <span class="t">154 days</span>
  </div>
  <div class="row" style="--c: var(--chart-3)" data-km="715000000">
    <span class="dot"></span><span>Jupiter</span>
    <span class="track"><span class="bar" style="width: 73.4%"></span></span>
    <span class="t">1.3 years</span>
  </div>
  <div class="row" style="--c: var(--chart-4)" data-km="4350000000">
    <span class="dot"></span><span>Neptune</span>
    <span class="track"><span class="bar" style="width: 80.5%"></span></span>
    <span class="t">8.1 years</span>
  </div>
  <p class="note" id="note" aria-live="polite">A probe at 61,000 km/h, about Voyager 1's speed. Average distances, log scale.</p>
</div>
<script>
  var notes = {
    "900": "A jet at 900 km/h, if it could fly through space.",
    "61000": "A probe at 61,000 km/h, about Voyager 1's speed.",
    "1079252849": "Light, at 1.08 billion km/h."
  };
  var rows = document.querySelectorAll(".row");
  var buttons = document.querySelectorAll(".seg button");
  var note = document.getElementById("note");
  function format(hours) {
    var seconds = hours * 3600;
    if (seconds < 60) return seconds.toFixed(1) + " seconds";
    if (hours < 1) return Math.round(seconds / 60) + " minutes";
    if (hours < 48) return (hours < 10 ? hours.toFixed(1) : Math.round(hours)) + " hours";
    var days = hours / 24;
    if (days < 365) return Math.round(days) + " days";
    var years = days / 365.25;
    return (years < 10 ? years.toFixed(1) : Math.round(years).toLocaleString("en-US")) + " years";
  }
  function width(hours) {
    return Math.max(2, Math.min(100, ((Math.log10(hours) + 4) / 11) * 100)).toFixed(1) + "%";
  }
  function select(speed) {
    buttons.forEach(function (button) {
      button.setAttribute("aria-pressed", String(button.dataset.v === speed));
    });
    rows.forEach(function (row) {
      var hours = Number(row.dataset.km) / Number(speed);
      row.querySelector(".bar").style.width = width(hours);
      row.querySelector(".t").textContent = format(hours);
    });
    note.textContent = notes[speed] + " Average distances, log scale.";
  }
  buttons.forEach(function (button) {
    button.addEventListener("click", function () { select(button.dataset.v); });
  });
</script>`;

const CHUNK_DELAY_MS = 24;

/** Chunk sizes from a fixed seed, so every replay streams the same way a model's tokens arrive: uneven. */
function chunkCode(code: string): string[] {
  const chunks: string[] = [];
  let seed = 7;
  let index = 0;
  while (index < code.length) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    const size = 6 + (seed % 22);
    chunks.push(code.slice(index, index + size));
    index += size;
  }
  return chunks;
}

const CHUNKS = chunkCode(WIDGET_CODE);

type Phase =
  | { kind: "streaming"; streamed: number }
  | { kind: "done"; result: EndResult }
  | { kind: "failed" };

type StreamedWidgetProps = {
  instant: boolean;
  onPhase: (phase: Phase) => void;
};

function StreamedWidget({ instant, onPhase }: StreamedWidgetProps) {
  const tokens = useThemeTokens();
  const { ref, widget } = useWidget({
    tokens,
    animate: !instant,
    maxHeight: 220,
  });

  useEffect(() => {
    if (!widget) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = () => {
      widget.end().then(
        (result) => {
          if (!cancelled) onPhase({ kind: "done", result });
        },
        () => {
          if (!cancelled) onPhase({ kind: "failed" });
        },
      );
    };

    widget.ready.catch(() => {
      if (cancelled) return;
      cancelled = true;
      clearTimeout(timer);
      onPhase({ kind: "failed" });
    });

    if (instant) {
      widget.write(WIDGET_CODE);
      onPhase({ kind: "streaming", streamed: WIDGET_CODE.length });
      finish();
    } else {
      let next = 0;
      let streamed = 0;
      const step = () => {
        if (cancelled) return;
        const chunk = CHUNKS[next++];
        if (chunk === undefined) {
          finish();
          return;
        }
        widget.write(chunk);
        streamed += chunk.length;
        onPhase({ kind: "streaming", streamed });
        timer = setTimeout(step, CHUNK_DELAY_MS);
      };
      onPhase({ kind: "streaming", streamed: 0 });
      timer = setTimeout(step, CHUNK_DELAY_MS);
    }

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [widget, instant, onPhase]);

  return <div ref={ref} className="min-h-[196px] w-full" />;
}

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** `null` during server render, so the frame mounts only once the preference is known. */
function usePrefersReducedMotion() {
  return useSyncExternalStore<boolean | null>(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => null,
  );
}

const count = (value: number) => value.toLocaleString("en-US");

function statusText(phase: Phase) {
  if (phase.kind === "failed") return "The frame could not load";
  if (phase.kind === "streaming") {
    return `Streaming ${count(phase.streamed)} of ${count(WIDGET_CODE.length)} characters · scripts held`;
  }
  const { errorCount } = phase.result;
  return errorCount === 0
    ? `${count(WIDGET_CODE.length)} characters · scripts ran`
    : `${count(WIDGET_CODE.length)} characters · scripts ran with ${errorCount} ${errorCount === 1 ? "error" : "errors"}`;
}

export function GenerativeFrameDemo() {
  const reducedMotion = usePrefersReducedMotion();
  const [run, setRun] = useState(0);
  const [phase, setPhase] = useState<Phase>({ kind: "streaming", streamed: 0 });

  const progress =
    phase.kind === "streaming" ? phase.streamed / WIDGET_CODE.length : 1;
  const announcement =
    phase.kind === "done"
      ? "Widget ready"
      : phase.kind === "failed"
        ? "The frame could not load"
        : "Streaming the widget";

  return (
    <div className="text-foreground flex w-full max-w-xl flex-col gap-2.5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-muted-foreground min-w-0 truncate text-[13px]">
          {PROMPT}
        </p>
        <button
          type="button"
          onClick={() => setRun((value) => value + 1)}
          className={cn(ghostButton, "h-7 shrink-0 gap-1.5 px-2.5 text-xs")}
        >
          <RotateCcw aria-hidden className="size-3.5" />
          Replay
        </button>
      </div>

      <div className="bg-background border-border/60 overflow-hidden rounded-xl border">
        {reducedMotion !== null && (
          <StreamedWidget
            key={`${run}:${reducedMotion}`}
            instant={reducedMotion}
            onPhase={setPhase}
          />
        )}
        <div className="bg-foreground/[0.06] h-px" aria-hidden>
          <div
            className={cn(
              "bg-foreground/40 h-full transition-[width,opacity] duration-150 motion-reduce:transition-none",
              phase.kind !== "streaming" && "opacity-0",
            )}
            style={{ width: `${progress * 100}%` }}
          />
        </div>
      </div>

      <p className={cn(mono, "text-muted-foreground truncate")} aria-hidden>
        {statusText(phase)}
      </p>
      <span className="sr-only" role="status">
        {announcement}
      </span>
    </div>
  );
}

// Bridge: widget and host calls

/** Widget code that calls every host function the frame runtime exposes. */
const ASK_CODE = `<style>
  .w { padding: 12px 14px; font: 13px/1.4 var(--font-sans); color: var(--color-text); }
  .w h3 { margin: 0 0 8px; font-size: 13px; font-weight: 600; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); gap: 6px; }
  .grid button, .grid a { font: inherit; font-size: 12px; padding: 5px 8px; border-radius: var(--radius-md); border: 1px solid var(--color-border); background: var(--color-surface); color: var(--color-text); cursor: pointer; text-align: left; text-decoration: none; }
  .grid :is(button, a):focus-visible { outline: 2px solid var(--color-accent); outline-offset: 1px; }
  #out { margin: 8px 0 0; min-height: 17px; font-size: 12px; color: var(--color-text-muted); }
</style>
<div class="w">
  <h3>Lisbon, three days</h3>
  <div class="grid">
    <button type="button" id="prompt">Ask a follow-up</button>
    <a href="https://example.com/lisbon-guide">Open the guide</a>
    <button type="button" id="tool">Check the weather</button>
    <button type="button" id="copy">Copy the address</button>
    <button type="button" id="context">Share with model</button>
    <button type="button" id="mode">Go fullscreen</button>
  </div>
  <p id="out" aria-live="polite"></p>
</div>
<script>
  var out = document.getElementById("out");
  var show = function (text) { out.textContent = text; };
  var fail = function (error) { show("Host said no: " + error.message); };
  document.getElementById("prompt").onclick = function () {
    sendPrompt("What else should I see in Lisbon on day two?").then(function () { show("Prompt handed to the host"); }, fail);
  };
  document.getElementById("tool").onclick = function () {
    genframe.callTool("get_weather", { city: "Lisbon" }).then(function (result) {
      show("Tool result: " + result.structuredContent.summary);
    }, fail);
  };
  document.getElementById("copy").onclick = function () {
    navigator.clipboard.writeText("Praça do Comércio, 1100-148 Lisboa").then(function () { show("Copy request sent"); }, fail);
  };
  document.getElementById("context").onclick = function () {
    genframe.updateModelContext({ text: "The user is planning three days in Lisbon." }).then(function () { show("Context shared"); }, fail);
  };
  document.getElementById("mode").onclick = function () {
    genframe.requestDisplayMode("fullscreen").then(function (result) { show("Host kept the widget " + result.mode); }, fail);
  };
  // An MCP Apps widget announces itself over window.parent with ui/initialize.
  window.addEventListener("message", function (event) {
    if (event.data && event.data.id === "init") {
      window.parent.postMessage({ jsonrpc: "2.0", method: "ui/notifications/initialized" }, "*");
    }
  });
  window.parent.postMessage({
    jsonrpc: "2.0",
    id: "init",
    method: "ui/initialize",
    params: {
      appInfo: { name: "trip-planner", version: "1.2.0" },
      appCapabilities: { availableDisplayModes: ["inline", "fullscreen"] },
      protocolVersion: "2025-06-18"
    }
  }, "*");
</script>`;

/** Widget code that reads what the host sends: tool input and result, host context, and saved state. */
const RECEIVE_CODE = `<style>
  .w { padding: 12px 14px; font: 13px/1.45 var(--font-sans); color: var(--color-text); }
  .row { display: grid; grid-template-columns: 76px 1fr; gap: 8px; padding: 3px 0; border-bottom: 1px solid var(--color-border); }
  .row:last-of-type { border-bottom: 0; }
  .k { color: var(--color-text-subtle); font-size: 12px; }
  .v { font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
  .partial { color: var(--color-warning); }
  button { margin-top: 8px; font: inherit; font-size: 12px; padding: 4px 10px; border-radius: 999px; border: 1px solid var(--color-border); background: var(--color-surface); color: var(--color-text); cursor: pointer; }
  button:focus-visible { outline: 2px solid var(--color-accent); outline-offset: 1px; }
</style>
<div class="w">
  <div class="row"><span class="k">Tool input</span><span class="v" id="input">Waiting</span></div>
  <div class="row"><span class="k">Tool result</span><span class="v" id="result">Waiting</span></div>
  <div class="row"><span class="k">Locale</span><span class="v" id="locale"></span></div>
  <button type="button" id="star" aria-pressed="false">Starred 0 times</button>
</div>
<script>
  var input = document.getElementById("input");
  var result = document.getElementById("result");
  var locale = document.getElementById("locale");
  var star = document.getElementById("star");
  var count = (genframe.state && genframe.state.stars) || 0;
  var paint = function () { star.textContent = "Starred " + count + (count === 1 ? " time" : " times"); };
  paint();
  star.onclick = function () { count += 1; paint(); genframe.setState({ stars: count }); };
  genframe.on("toolinput", function (event) {
    input.textContent = JSON.stringify(event.detail.arguments) + (event.detail.partial ? " (partial)" : "");
    input.className = event.detail.partial ? "v partial" : "v";
  });
  genframe.on("toolresult", function () {
    var data = genframe.toolOutput;
    result.textContent = data.high + "° high, " + data.low + "° low";
  });
  // Host context changes arrive without an event, so the widget re-reads it.
  var date = new Date(Date.UTC(2026, 4, 14, 12));
  var readLocale = function () {
    var tag = genframe.context.locale || "en-US";
    locale.textContent = date.toLocaleDateString(tag, { dateStyle: "full", timeZone: "UTC" });
  };
  readLocale();
  setInterval(readLocale, 250);
</script>`;

type BridgeEntry = { id: number; label: string; detail: string; copy?: string };

const LOCALES = [
  { tag: "en-US", label: "English" },
  { tag: "de-DE", label: "German" },
  { tag: "ja-JP", label: "Japanese" },
] as const;

function Log({ entries, empty }: { entries: BridgeEntry[]; empty: string }) {
  return (
    <ol
      role="log"
      aria-label="Host log"
      className="border-border/60 flex h-full min-h-0 flex-col gap-1 overflow-y-auto rounded-xl border p-2"
    >
      {entries.length === 0 && (
        <li className="text-muted-foreground p-1 text-xs">{empty}</li>
      )}
      {entries.map((entry) => (
        <li key={entry.id} className={cn(field, "rounded-lg px-2 py-1.5")}>
          <div className="flex items-center justify-between gap-2">
            <span className={cn(mono, "text-foreground")}>{entry.label}</span>
            {entry.copy !== undefined && (
              <button
                type="button"
                onClick={() => void navigator.clipboard.writeText(entry.copy!)}
                className={cn(ghostButton, "h-6 gap-1 px-2 text-[11px]")}
              >
                <Copy aria-hidden className="size-3" />
                Copy
              </button>
            )}
          </div>
          <p className="text-muted-foreground mt-0.5 text-xs break-words">
            {entry.detail}
          </p>
        </li>
      ))}
    </ol>
  );
}

function AskPanel({ raw }: { raw: boolean }) {
  const tokens = useThemeTokens();
  const [entries, setEntries] = useState<BridgeEntry[]>([]);
  const nextId = useRef(0);
  const add = useCallback((entry: Omit<BridgeEntry, "id">) => {
    setEntries((list) => [{ ...entry, id: nextId.current++ }, ...list]);
  }, []);

  const handlers = raw
    ? {
        onMessage: (params: UiMessageParams) => {
          add({ label: "ui/message", detail: JSON.stringify(params) });
          return {};
        },
      }
    : {
        onPrompt: (text: string) => {
          add({ label: "onPrompt", detail: `Draft for the composer: ${text}` });
        },
      };

  return (
    <div className="grid min-h-0 flex-1 gap-2 @lg:grid-cols-[1fr_minmax(0,0.8fr)]">
      <div className="border-border/60 bg-background overflow-hidden rounded-xl border">
        <Widget
          code={ASK_CODE}
          tokens={tokens}
          maxHeight={176}
          {...handlers}
          onOpenLink={(url) => {
            add({ label: "onOpenLink", detail: `${url} (not opened)` });
          }}
          onCallTool={({ name, arguments: args }: ToolCallRequest) => {
            add({
              label: "onCallTool",
              detail: `${name} ${JSON.stringify(args)}`,
            });
            if (name !== "get_weather")
              throw new Error(`No tool named ${name}`);
            return {
              content: [{ type: "text", text: "21° and sunny" }],
              structuredContent: { summary: "21° and sunny" },
            };
          }}
          onCopyText={(text) => {
            add({ label: "onCopyText", detail: text, copy: text });
          }}
          onUpdateModelContext={(params) => {
            add({
              label: "onUpdateModelContext",
              detail: JSON.stringify(params),
            });
            return {};
          }}
          onRequestDisplayMode={({ mode }) => {
            add({
              label: "onRequestDisplayMode",
              detail: `Asked for ${mode}, kept inline`,
            });
            return { mode: "inline" };
          }}
          onInitialized={(params: McpAppInitializeParams) => {
            add({
              label: "onInitialized",
              detail: `${params.appInfo?.name ?? "app"} ${params.appInfo?.version ?? ""}, modes: ${params.appCapabilities?.availableDisplayModes?.join(", ") ?? "none"}`,
            });
          }}
        />
      </div>
      <Log entries={entries} empty="Press a button in the widget" />
    </div>
  );
}

function ReceivePanel() {
  const tokens = useThemeTokens();
  const [mount, setMount] = useState(0);
  const [saved, setSaved] = useState<unknown>(null);
  const [locale, setLocale] =
    useState<(typeof LOCALES)[number]["tag"]>("en-US");
  const { ref, widget } = useWidget({
    tokens,
    maxHeight: 150,
    initialState: saved,
    context: { locale },
    onWidgetState: setSaved,
  });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    if (!widget) return;
    void widget.replace(RECEIVE_CODE).catch(() => {});
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, [widget]);

  const streamInput = () => {
    if (!widget) return;
    const steps = [
      { city: "Lis" },
      { city: "Lisbon" },
      { city: "Lisbon", days: 3 },
    ];
    steps.forEach((args, index) => {
      timers.current.push(
        setTimeout(
          () =>
            widget.notifyToolInput(args, { partial: index < steps.length - 1 }),
          index * 350,
        ),
      );
    });
  };

  return (
    <div className="grid min-h-0 flex-1 gap-2 @lg:grid-cols-[1fr_minmax(0,0.8fr)]">
      <div className="border-border/60 bg-background overflow-hidden rounded-xl border">
        <div key={mount} ref={ref} />
      </div>
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={streamInput}
            className={cn(field, "rounded-full px-2.5 py-1 text-xs")}
          >
            Stream tool input
          </button>
          <button
            type="button"
            onClick={() =>
              widget?.notifyToolResult({
                content: [{ type: "text", text: "21° high, 14° low" }],
                structuredContent: { high: 21, low: 14 },
              })
            }
            className={cn(field, "rounded-full px-2.5 py-1 text-xs")}
          >
            Send tool result
          </button>
        </div>
        <Segmented
          label="Host locale"
          value={locale}
          options={LOCALES.map((item) => ({
            value: item.tag,
            label: item.label,
          }))}
          onChange={(tag) => {
            setLocale(tag);
            widget?.setContext({ locale: tag });
          }}
        />
        <div className="flex items-center justify-between gap-2">
          <p className={cn(mono, "text-muted-foreground truncate")}>
            State {JSON.stringify(saved)}
          </p>
          <button
            type="button"
            onClick={() => setMount((value) => value + 1)}
            className={cn(ghostButton, "h-6 shrink-0 gap-1 px-2 text-[11px]")}
          >
            <RotateCcw aria-hidden className="size-3" />
            Remount
          </button>
        </div>
      </div>
    </div>
  );
}

type Direction = "ask" | "receive";

export function GenerativeFrameBridgeDemo() {
  const [direction, setDirection] = useState<Direction>("ask");
  const [raw, setRaw] = useState(false);

  return (
    <div className="text-foreground @container flex h-[300px] w-full max-w-2xl flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmented
          label="Direction"
          value={direction}
          options={[
            { value: "ask", label: "Widget asks" },
            { value: "receive", label: "Host sends" },
          ]}
          onChange={setDirection}
        />
        {direction === "ask" ? (
          <label className="text-muted-foreground flex items-center gap-1.5 text-xs">
            <input
              type="checkbox"
              checked={raw}
              onChange={(event) => setRaw(event.target.checked)}
              className="accent-foreground size-3.5"
            />
            Raw ui/message
          </label>
        ) : (
          <p className="text-muted-foreground text-xs">
            State survives a remount through initialState
          </p>
        )}
      </div>
      {direction === "ask" ? (
        <AskPanel key={String(raw)} raw={raw} />
      ) : (
        <ReceivePanel />
      )}
    </div>
  );
}

// Theme tokens

/**
 * A widget that uses canonical tokens in CSS, an MCP Apps alias, and a canvas
 * that resolves `--chart-*` itself and redraws on `themechange`.
 */
const THEME_CODE = `<style>
  .w { padding: 12px 14px; font: 13px/1.4 var(--font-sans); color: var(--color-text); display: grid; grid-template-columns: 1fr 120px; gap: 12px; align-items: center; }
  .card { padding: 10px 12px; border-radius: var(--radius-lg); background: var(--color-surface); border: 1px solid var(--color-border); }
  .card h3 { margin: 0; font-size: 13px; font-weight: 600; }
  .card p { margin: 2px 0 8px; color: var(--color-text-muted); font-size: 12px; }
  .chips { display: flex; flex-wrap: wrap; gap: 4px; }
  .chip { font-size: 11px; padding: 2px 8px; border-radius: 999px; }
  .ok { background: color-mix(in srgb, var(--color-success) 16%, transparent); color: var(--color-success); }
  .warn { background: color-mix(in srgb, var(--color-warning) 16%, transparent); color: var(--color-warning); }
  .mcp { background: var(--color-background-secondary); color: var(--color-text-secondary); border: 1px solid var(--color-border-primary); }
  button { margin-top: 8px; font: inherit; font-size: 12px; padding: 4px 12px; border: 0; border-radius: var(--radius-md); background: var(--color-accent); color: var(--color-accent-text); }
  canvas { width: 120px; height: 96px; }
</style>
<div class="w">
  <div class="card">
    <h3>Weekly sign-ups</h3>
    <p>Up 12% on last week</p>
    <div class="chips">
      <span class="chip ok">On track</span>
      <span class="chip warn">2 pending</span>
      <span class="chip mcp">MCP alias</span>
    </div>
    <button type="button">Accent button</button>
  </div>
  <canvas id="chart" width="240" height="192" role="img" aria-label="Bar chart of sign-ups by day"></canvas>
</div>
<script>
  var canvas = document.getElementById("chart");
  var context = canvas.getContext("2d");
  var values = [12, 18, 9, 22, 16, 27];
  var read = function (name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); };
  var draw = function () {
    context.clearRect(0, 0, 240, 192);
    var width = 240 / values.length;
    values.forEach(function (value, index) {
      var height = (value / 30) * 176;
      context.fillStyle = read("--chart-" + ((index % 6) + 1));
      context.fillRect(index * width + 6, 184 - height, width - 12, height);
    });
    context.fillStyle = read("--color-border");
    context.fillRect(0, 186, 240, 2);
  };
  draw();
  genframe.on("themechange", draw);
</script>`;

/** A scoped panel with its own shadcn-style variables, read with `readThemeTokens(element, sources)`. */
const SEPIA_STYLE = {
  "--background": "#f6efe3",
  "--card": "#fbf6ec",
  "--foreground": "#3b2f22",
  "--muted-foreground": "#7a6650",
  "--border": "#e2d4bd",
  "--muted": "#efe4d2",
  "--brand": "#b4532a",
  "--primary-foreground": "#fff8ef",
} as Record<string, string>;

type Source = "page" | "assistant-ui" | "light" | "dark" | "element";

const SOURCES: { value: Source; label: string; code: string }[] = [
  { value: "page", label: "Page", code: "useThemeTokens()" },
  {
    value: "assistant-ui",
    label: "assistant-ui",
    code: "useAssistantUiThemeTokens()",
  },
  { value: "light", label: "Light", code: "DEFAULT_LIGHT_TOKENS" },
  {
    value: "dark",
    label: "Dark",
    code: 'defaultThemeTokens("dark"), same as DEFAULT_DARK_TOKENS',
  },
  {
    value: "element",
    label: "Panel",
    code: 'readThemeTokens(el, { "--color-accent": "--brand" })',
  },
];

export function GenerativeFrameThemeDemo() {
  const page = useThemeTokens();
  const assistantUi = useAssistantUiThemeTokens();
  const panelRef = useRef<HTMLDivElement>(null);
  const [panel, setPanel] = useState<ThemeTokens>(DEFAULT_LIGHT_TOKENS);
  const [source, setSource] = useState<Source>("page");

  const tokens = useMemo(() => {
    switch (source) {
      case "page":
        return page;
      case "assistant-ui":
        return assistantUi;
      case "light":
        return DEFAULT_LIGHT_TOKENS;
      case "dark":
        return defaultThemeTokens("dark");
      case "element":
        return panel;
    }
  }, [source, page, assistantUi, panel]);

  const current = SOURCES.find((item) => item.value === source) ?? SOURCES[0]!;
  const swatches = [
    "--color-surface",
    "--color-text",
    "--color-accent",
    "--chart-1",
    "--chart-2",
    "--chart-3",
  ];

  return (
    <div className="text-foreground relative flex w-full max-w-2xl flex-col gap-2">
      <div
        role="group"
        aria-label="Theme source"
        className={cn(
          field,
          "flex w-fit max-w-full flex-wrap gap-0.5 rounded-2xl p-0.5",
        )}
      >
        {SOURCES.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={source === item.value}
            onClick={() => {
              if (item.value === "element" && panelRef.current) {
                setPanel(
                  readThemeTokens(panelRef.current, {
                    "--color-accent": "--brand",
                  }),
                );
              }
              setSource(item.value);
            }}
            className={cn(
              "text-muted-foreground focus-visible:ring-foreground/20 rounded-full px-2.5 py-1 text-xs outline-hidden transition-colors focus-visible:ring-1 motion-reduce:transition-none",
              source === item.value &&
                "bg-background text-foreground dark:bg-foreground/10 shadow-xs",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div
        className="border-border/60 overflow-hidden rounded-xl border transition-colors duration-200 motion-reduce:transition-none"
        style={{ backgroundColor: tokens.variables["--color-background"] }}
      >
        <Widget
          code={THEME_CODE}
          tokens={tokens}
          maxHeight={170}
          css=".chip { letter-spacing: 0.01em; }"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className={cn(mono, "text-muted-foreground min-w-0 truncate")}>
          {current.code} · {tokens.colorScheme}
        </p>
        <div className="flex gap-1" aria-label="Sent tokens" role="list">
          {swatches.map((name) => (
            <span
              key={name}
              role="listitem"
              title={`${name}: ${tokens.variables[name] ?? ""}`}
              aria-label={`${name} ${tokens.variables[name] ?? ""}`}
              className="border-border/60 size-4 rounded-full border"
              style={{ backgroundColor: tokens.variables[name] }}
            />
          ))}
        </div>
      </div>

      <div
        ref={panelRef}
        aria-hidden
        data-theme="light"
        className="pointer-events-none absolute size-0 overflow-hidden"
        style={{ ...SEPIA_STYLE, backgroundColor: "#f6efe3" }}
      />
    </div>
  );
}

// Diagnostics: errors, logs, inspect, screenshot

const SAMPLES = {
  svg: {
    label: "SVG",
    code: `<svg viewBox="0 0 320 96" role="img" aria-label="Three connected steps">
  <style>text { font: 12px var(--font-sans); fill: var(--color-text); } rect { fill: var(--color-surface); stroke: var(--color-border-strong); } path { stroke: var(--color-text-subtle); fill: none; }</style>
  <rect x="8" y="28" width="84" height="40" rx="8"/><text x="50" y="52" text-anchor="middle">Write</text>
  <path d="M92 48 H118"/>
  <rect x="118" y="28" width="84" height="40" rx="8"/><text x="160" y="52" text-anchor="middle">End</text>
  <path d="M202 48 H228"/>
  <rect x="228" y="28" width="84" height="40" rx="8"/><text x="270" y="52" text-anchor="middle">Scripts run</text>
</svg>`,
  },
  throws: {
    label: "Throws",
    code: `<p style="padding:12px 14px;margin:0;font:13px var(--font-sans);color:var(--color-text)">A chart should render here.</p>
<script>
  console.info("Drawing the chart");
  console.warn("Using the fallback palette");
  new Chart(document.body, { type: "bar" });
</script>`,
  },
  policy: {
    label: "Blocked",
    code: `<p style="padding:12px 14px;margin:0;font:13px var(--font-sans);color:var(--color-text)">Loads a library and calls an API.</p>
<script src="https://example.com/chart.js"></script>
<script>
  fetch("https://api.example.com/data").catch(function (error) { console.error("fetch failed: " + error.message); });
  Promise.reject(new Error("Nobody handled this"));
</script>`,
  },
  blank: {
    label: "Blank",
    code: `<div id="root"></div>
<script>console.log("Mounted into #root, but drew nothing");</script>`,
  },
  tall: {
    label: "Tall",
    code: `<ol style="margin:0;padding:12px 14px 12px 32px;font:13px/1.9 var(--font-sans);color:var(--color-text)">${Array.from(
      { length: 14 },
      (_, index) => `<li>Row ${index + 1}</li>`,
    ).join("")}</ol>`,
  },
} as const;

type SampleKey = keyof typeof SAMPLES;

type DiagnosticEvent = { id: number; kind: string; text: string };

export function GenerativeFrameDiagnosticsDemo() {
  const tokens = useThemeTokens();
  const [sample, setSample] = useState<SampleKey>("throws");
  const [events, setEvents] = useState<DiagnosticEvent[]>([]);
  const [inspection, setInspection] = useState<WidgetInspection | null>(null);
  const [shot, setShot] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const nextId = useRef(0);

  const push = (kind: string, text: string) =>
    setEvents((list) =>
      [{ id: nextId.current++, kind, text }, ...list].slice(0, 30),
    );

  const { ref, widget } = useWidget({
    tokens,
    minHeight: 48,
    maxHeight: 132,
    readyTimeoutMs: 10000,
    onError: (error: WidgetError) =>
      push(
        `error:${error.kind}`,
        `${error.message}${error.line ? ` (line ${error.line})` : ""}`,
      ),
    onLog: (entry: ConsoleEntry) =>
      push(`console.${entry.level}`, entry.message),
    onResize: (size: WidgetSize) =>
      push("resize", `${Math.round(size.width)}×${Math.round(size.height)}`),
  });

  useEffect(() => {
    if (!widget) return;
    const offReady = widget.on("ready", () =>
      push("ready", "Runtime connected"),
    );
    const offEnd = widget.on("end", (result) =>
      push(
        "end",
        `${result.blank ? "blank" : "drawn"}, ${result.errorCount} ${result.errorCount === 1 ? "error" : "errors"}`,
      ),
    );
    return () => {
      offReady();
      offEnd();
    };
  }, [widget]);

  useEffect(() => {
    if (!widget) return;
    void widget.replace(SAMPLES[sample].code).catch(() => {});
  }, [widget, sample]);

  const choose = (key: SampleKey) => {
    setEvents([]);
    setInspection(null);
    setShot(null);
    setSample(key);
  };

  const inspect = async () => {
    if (!widget) return;
    setInspection(await widget.inspect());
  };

  const capture = async () => {
    if (!widget) return;
    setBusy(true);
    try {
      const result = await widget.screenshot({ scale: 2 });
      setShot(result.dataUrl);
    } catch (error) {
      push("screenshot", error instanceof Error ? error.message : "Failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="text-foreground @container flex w-full max-w-2xl flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Widget code"
          className={cn(field, "flex flex-wrap gap-0.5 rounded-full p-0.5")}
        >
          {(Object.keys(SAMPLES) as SampleKey[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={sample === key}
              onClick={() => choose(key)}
              className={cn(
                "text-muted-foreground focus-visible:ring-foreground/20 rounded-full px-2.5 py-1 text-xs outline-hidden transition-colors focus-visible:ring-1 motion-reduce:transition-none",
                sample === key &&
                  "bg-background text-foreground dark:bg-foreground/10 shadow-xs",
              )}
            >
              {SAMPLES[key].label}
            </button>
          ))}
        </div>
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => void inspect()}
            className={cn(ghostButton, "h-7 gap-1.5 px-2.5 text-xs")}
          >
            <ScanSearch aria-hidden className="size-3.5" />
            Inspect
          </button>
          <button
            type="button"
            onClick={() => void capture()}
            disabled={busy}
            className={cn(ghostButton, "h-7 gap-1.5 px-2.5 text-xs")}
          >
            <Camera aria-hidden className="size-3.5" />
            Screenshot
          </button>
        </div>
      </div>

      <div className="grid gap-2 @lg:grid-cols-2">
        <div className="border-border/60 bg-background relative overflow-hidden rounded-xl border">
          <div ref={ref} />
          {shot && (
            <figure className="bg-background/95 border-border/60 absolute inset-x-2 bottom-2 flex items-center gap-2 rounded-lg border p-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={shot}
                alt="Screenshot taken inside the frame"
                className="border-border/60 h-12 w-auto rounded border"
              />
              <figcaption className="text-muted-foreground text-[11px]">
                Captured inside the frame as a PNG
              </figcaption>
            </figure>
          )}
        </div>
        <ol
          role="log"
          aria-label="Widget events"
          className="border-border/60 flex h-[132px] flex-col gap-0.5 overflow-y-auto rounded-xl border p-2"
        >
          {inspection && (
            <li className={cn(field, mono, "rounded-md px-2 py-1")}>
              inspect: {inspection.kind}, {Math.round(inspection.size.width)}×
              {Math.round(inspection.size.height)}, blank{" "}
              {String(inspection.blank)}, {inspection.errors.length} errors,{" "}
              {inspection.console.length} logs, {inspection.code.length} chars
            </li>
          )}
          {events.map((event) => (
            <li key={event.id} className={cn(mono, "flex gap-2 px-1 py-0.5")}>
              <span
                className={cn(
                  "shrink-0",
                  event.kind.startsWith("error")
                    ? "text-red-600 dark:text-red-400"
                    : "text-muted-foreground",
                )}
              >
                {event.kind}
              </span>
              <span className="min-w-0 break-words">{event.text}</span>
            </li>
          ))}
        </ol>
      </div>
      <p className="text-muted-foreground text-xs">
        Frame height stays between minHeight 48 and maxHeight 132; taller
        content scrolls inside it.
      </p>
    </div>
  );
}

// Repair loop

/** The fake model's first attempt calls a charting library that is not loaded. */
const FIRST_ATTEMPT = `<style>
  .w { padding: 12px 14px; font: 13px/1.4 var(--font-sans); color: var(--color-text); }
  .w h3 { margin: 0 0 8px; font-size: 13px; font-weight: 600; }
  #bars { display: flex; align-items: flex-end; gap: 6px; height: 64px; }
  #bars span { flex: 1; border-radius: var(--radius-sm) var(--radius-sm) 0 0; background: var(--chart-1); }
</style>
<div class="w">
  <h3>Rainfall by month, mm</h3>
  <div id="bars"></div>
</div>
<script>
  var data = [78, 64, 52, 41, 23, 9];
  new Chart(document.getElementById("bars"), { data: data });
</script>`;

const BROKEN_LINE = `new Chart(document.getElementById("bars"), { data: data });`;
const FIXED_LINE = `data.forEach(function (mm) { var bar = document.createElement("span"); bar.style.height = (mm / 80 * 100) + "%"; bar.title = mm + " mm"; document.getElementById("bars").appendChild(bar); });`;

type RepairPhase = "idle" | "running" | "done" | "failed";

export function GenerativeFrameRepairDemo() {
  const tokens = useThemeTokens();
  const [appearance, setAppearance] = useState<ColorScheme>("light");
  const [phase, setPhase] = useState<RepairPhase>("idle");
  const [result, setResult] = useState<RepairLoopResult | null>(null);
  const [selected, setSelected] = useState(0);

  const run = async () => {
    setPhase("running");
    setResult(null);
    try {
      const outcome = await repairLoop({
        maxRounds: 3,
        includeScreenshot: true,
        accept: (report) =>
          report.errors.length === 0 &&
          !report.blank &&
          (report.height ?? 0) > 40,
        generate: async ({ round, feedback }) => {
          if (round === 1 || !feedback) return FIRST_ATTEMPT;
          // A real model reads feedback.text; this one answers with exact replacements.
          return {
            edits: [{ old_string: BROKEN_LINE, new_string: FIXED_LINE }],
          };
        },
        render: (code) =>
          previewWidget(code, { width: 420, appearance, settleMs: 300 }),
      });
      setResult(outcome);
      setSelected(0);
      setPhase("done");
    } catch {
      setPhase("failed");
    }
  };

  const round = result?.rounds[selected];
  const feedback = round
    ? buildRepairFeedback(round.report, { round: round.round, consoleLimit: 5 })
    : null;

  return (
    <div className="text-foreground @container flex w-full max-w-2xl flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void run()}
            disabled={phase === "running"}
            className={cn(
              inkButton,
              "flex h-7 items-center gap-1.5 rounded-full px-3 text-xs disabled:opacity-60",
            )}
          >
            <Play aria-hidden className="size-3" />
            {phase === "running" ? "Repairing" : "Run repair loop"}
          </button>
          <div
            role="group"
            aria-label="Preview appearance"
            className={cn(field, "flex gap-0.5 rounded-full p-0.5")}
          >
            {(["light", "dark"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={appearance === value}
                onClick={() => setAppearance(value)}
                className={cn(
                  "text-muted-foreground focus-visible:ring-foreground/20 rounded-full px-2.5 py-1 text-xs capitalize outline-hidden focus-visible:ring-1",
                  appearance === value &&
                    "bg-background text-foreground dark:bg-foreground/10 shadow-xs",
                )}
              >
                {value}
              </button>
            ))}
          </div>
        </div>
        <p className="text-muted-foreground text-xs" role="status">
          {phase === "idle" &&
            "Each round renders offscreen with previewWidget"}
          {phase === "running" && "Rendering offscreen"}
          {phase === "failed" && "The preview frame could not load"}
          {phase === "done" &&
            result &&
            `${result.ok ? "Accepted" : "Best attempt"} after ${result.rounds.length} ${result.rounds.length === 1 ? "round" : "rounds"}`}
        </p>
      </div>

      <div className="grid gap-2 @lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div role="tablist" aria-label="Rounds" className="flex gap-1">
            {(result?.rounds ?? []).map((item, index) => (
              <button
                key={item.round}
                type="button"
                role="tab"
                aria-selected={selected === index}
                onClick={() => setSelected(index)}
                className={cn(
                  field,
                  "rounded-full px-2.5 py-1 text-xs",
                  selected === index && "ring-foreground/30 ring-1",
                )}
              >
                Round {item.round} ·{" "}
                {item.report.errors.length === 0
                  ? "clean"
                  : `${item.report.errors.length} error`}
              </button>
            ))}
          </div>
          <pre
            className={cn(
              field,
              mono,
              "h-[120px] overflow-auto rounded-xl p-2.5 whitespace-pre-wrap @lg:h-[150px]",
            )}
          >
            {feedback ? feedback.text : "Feedback for the model appears here."}
          </pre>
        </div>
        <div className="flex min-w-0 flex-col gap-1.5">
          {round?.report.screenshot ? (
            <figure className="flex flex-col gap-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={round.report.screenshot}
                alt={`Offscreen render of round ${round.round}`}
                className="border-border/60 max-h-[96px] w-full rounded-xl border object-contain object-left-top"
              />
              <figcaption className="text-muted-foreground text-[11px]">
                Screenshot from previewWidget, {appearance}
              </figcaption>
            </figure>
          ) : (
            <div className="border-border/60 text-muted-foreground flex h-[96px] items-center justify-center rounded-xl border text-xs">
              No render yet
            </div>
          )}
          {result?.ok && (
            <div className="border-border/60 bg-background hidden overflow-hidden rounded-xl border @lg:block">
              <Widget code={result.code} tokens={tokens} maxHeight={110} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Security: content policy and origins

const STYLE = `<style>
  .w { padding: 10px 14px; font: 12px/1.5 var(--font-sans); color: var(--color-text); }
  .row { display: flex; justify-content: space-between; gap: 12px; padding: 3px 0; border-bottom: 1px solid var(--color-border); }
  .row:last-child { border-bottom: 0; }
  .k { color: var(--color-text-muted); }
  .v { font-family: var(--font-mono); font-size: 11px; text-align: right; overflow-wrap: anywhere; }
  .yes { color: var(--color-success); } .no { color: var(--color-danger); }
</style>`;

/** Tries what the policy governs and reports each outcome from inside the frame. */
const POLICY_CODE = `${STYLE}
<div class="w">
  <div class="row"><span class="k">Script from cdnjs</span><span class="v" id="cdn">Checking</span></div>
  <div class="row"><span class="k">fetch to cdn.jsdelivr.net</span><span class="v" id="fetch">Checking</span></div>
  <div class="row"><span class="k">eval("6 * 7")</span><span class="v" id="eval">Checking</span></div>
  <div class="row"><span class="k">Inline script</span><span class="v yes">Ran</span></div>
</div>
<script src="https://cdnjs.cloudflare.com/ajax/libs/dayjs/1.11.13/dayjs.min.js"></script>
<script>
  var set = function (id, ok, text) { var el = document.getElementById(id); el.textContent = text; el.className = "v " + (ok ? "yes" : "no"); };
  set("cdn", typeof dayjs === "function", typeof dayjs === "function" ? "Loaded" : "Blocked");
  try { set("eval", true, "Allowed, " + eval("6 * 7")); } catch (error) { set("eval", false, "Blocked"); }
  var blocked = false;
  document.addEventListener("securitypolicyviolation", function (event) {
    if (event.violatedDirective.indexOf("connect-src") === 0) { blocked = true; set("fetch", false, "Blocked by connect-src"); }
  });
  fetch("https://cdn.jsdelivr.net/npm/generative-frame@0.0.12/package.json")
    .then(function (response) { set("fetch", true, "Allowed, " + response.status); })
    .catch(function () { if (!blocked) set("fetch", false, "Failed"); });
</script>`;

/** Shows the frame's origin and whether its storage persists. */
const ORIGIN_CODE = `${STYLE}
<div class="w">
  <div class="row"><span class="k">Origin</span><span class="v" id="origin"></span></div>
  <div class="row"><span class="k">localStorage</span><span class="v" id="storage"></span></div>
  <div class="row"><span class="k">Reach the host page</span><span class="v" id="parent"></span></div>
</div>
<script>
  document.getElementById("origin").textContent = location.origin;
  var storage = document.getElementById("storage");
  try {
    var visits = Number(localStorage.getItem("visits") || 0) + 1;
    localStorage.setItem("visits", String(visits));
    storage.textContent = visits === 1 ? "Empty, first visit saved" : "Visit " + visits + ", kept";
    storage.className = "v yes";
  } catch (error) {
    storage.textContent = "Unavailable";
    storage.className = "v no";
  }
  var parent = document.getElementById("parent");
  try { parent.textContent = window.parent.document.title; parent.className = "v no"; }
  catch (error) { parent.textContent = "Blocked"; parent.className = "v yes"; }
</script>`;

const STORAGE_ID = "library-demo:notes";

type Mode = "fresh" | "id" | "frame" | "opaque";

const MODES: { value: Mode; label: string; note: string }[] = [
  {
    value: "fresh",
    label: "Fresh origin",
    note: "Default: a new hashed origin on every mount, empty storage.",
  },
  {
    value: "id",
    label: "Stable id",
    note: `id "${STORAGE_ID}": the same origin each mount, so storage persists.`,
  },
  {
    value: "frame",
    label: "Own frame",
    note: 'frame: a SafeContentFrame with useShadowDom and product "docs-library".',
  },
  {
    value: "opaque",
    label: "Opaque",
    note: "opaqueOrigin: a srcdoc frame with a null origin, no shim and no storage.",
  },
];

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        field,
        "flex w-fit max-w-full flex-wrap gap-0.5 rounded-2xl p-0.5",
      )}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "text-muted-foreground focus-visible:ring-foreground/20 rounded-full px-2.5 py-1 text-xs outline-hidden transition-colors focus-visible:ring-1 motion-reduce:transition-none",
            value === option.value &&
              "bg-background text-foreground dark:bg-foreground/10 shadow-xs",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: string;
}) {
  return (
    <label className="text-muted-foreground flex items-center gap-1.5 text-xs">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="accent-foreground size-3.5"
      />
      {children}
    </label>
  );
}

function PolicyPanel() {
  const tokens = useThemeTokens();
  const [cdn, setCdn] = useState(true);
  const [connect, setConnect] = useState(false);
  const [allowEval, setAllowEval] = useState(false);
  const csp = useMemo<CspOptions>(
    () => ({
      cdnOrigins: cdn ? DEFAULT_CDN_ORIGINS : [],
      connectOrigins: connect ? ["https://cdn.jsdelivr.net"] : [],
      allowEval,
    }),
    [cdn, connect, allowEval],
  );
  const policy = buildCsp(csp);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        <Toggle checked={cdn} onChange={setCdn}>
          CDN origins
        </Toggle>
        <Toggle checked={connect} onChange={setConnect}>
          connectOrigins
        </Toggle>
        <Toggle checked={allowEval} onChange={setAllowEval}>
          allowEval
        </Toggle>
      </div>
      <div className="border-border/60 bg-background overflow-hidden rounded-xl border">
        <Widget
          key={policy}
          code={POLICY_CODE}
          tokens={tokens}
          csp={csp}
          maxHeight={120}
        />
      </div>
      <p
        className={cn(mono, "text-muted-foreground line-clamp-3 break-all")}
        title={policy}
      >
        {policy}
      </p>
    </div>
  );
}

function OriginPanel() {
  const tokens = useThemeTokens();
  const [mode, setMode] = useState<Mode>("fresh");
  const [mount, setMount] = useState(0);
  const [cleared, setCleared] = useState<string | null>(null);
  const [frame] = useState(
    () => new SafeContentFrame("docs-library", { useShadowDom: true }),
  );

  const options: Partial<
    Pick<WidgetProps, "id" | "frame" | "opaqueOrigin" | "product">
  > =
    mode === "id"
      ? { id: STORAGE_ID }
      : mode === "frame"
        ? { frame }
        : mode === "opaque"
          ? { opaqueOrigin: true }
          : { product: "generative-frame" };

  const clear = async () => {
    setCleared("Clearing");
    try {
      const result = await clearWidgetStorage(STORAGE_ID);
      setCleared(`Cleared ${result.cleared.join(", ") || "nothing"}`);
      setMount((value) => value + 1);
    } catch {
      setCleared("Could not reach the storage frame");
    }
  };

  const note = MODES.find((item) => item.value === mode)?.note ?? "";

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Segmented
          label="Frame mode"
          value={mode}
          options={MODES}
          onChange={(next) => {
            setCleared(null);
            setMode(next);
          }}
        />
        <div className="flex gap-1">
          <button
            type="button"
            onClick={() => setMount((value) => value + 1)}
            className={cn(ghostButton, "h-7 gap-1.5 px-2.5 text-xs")}
          >
            <RotateCcw aria-hidden className="size-3.5" />
            Remount
          </button>
          {mode === "id" && (
            <button
              type="button"
              onClick={() => void clear()}
              className={cn(ghostButton, "h-7 gap-1.5 px-2.5 text-xs")}
            >
              <Eraser aria-hidden className="size-3.5" />
              Clear storage
            </button>
          )}
        </div>
      </div>
      <div className="border-border/60 bg-background overflow-hidden rounded-xl border">
        <Widget
          key={`${mode}:${mount}`}
          code={ORIGIN_CODE}
          tokens={tokens}
          maxHeight={110}
          {...options}
        />
      </div>
      <p className="text-muted-foreground text-xs" role="status">
        {cleared ?? note}
      </p>
      {mode === "id" && (
        <p className={cn(mono, "text-muted-foreground truncate")}>
          widgetStorageSalt: {widgetStorageSalt(STORAGE_ID)}
        </p>
      )}
    </div>
  );
}

export function GenerativeFrameSecurityDemo() {
  const [tab, setTab] = useState<"policy" | "origin">("policy");
  return (
    <div className="text-foreground flex w-full max-w-2xl flex-col gap-2">
      <Segmented
        label="Topic"
        value={tab}
        options={[
          { value: "policy", label: "Content policy" },
          { value: "origin", label: "Origins and storage" },
        ]}
        onChange={setTab}
      />
      {tab === "policy" ? <PolicyPanel /> : <OriginPanel />}
    </div>
  );
}

// Tools and registry

const TIP_CODE = `<style>
  .w { padding: 12px 14px; font: 13px/1.4 var(--font-sans); color: var(--color-text); }
  .top { display: flex; justify-content: space-between; align-items: baseline; }
  .top h3 { margin: 0; font-size: 13px; font-weight: 600; }
  .total { font-size: 20px; font-weight: 600; font-variant-numeric: tabular-nums; }
  label { display: block; margin: 6px 0 2px; color: var(--color-text-muted); font-size: 12px; }
  input { width: 100%; accent-color: var(--color-accent); }
  .tips { display: flex; gap: 4px; margin-top: 6px; }
  .tips button { flex: 1; font: inherit; font-size: 12px; padding: 4px; border-radius: var(--radius-md); border: 1px solid var(--color-border); background: var(--color-surface); color: var(--color-text); cursor: pointer; }
  .tips button[aria-pressed="true"] { background: var(--color-accent); color: var(--color-accent-text); border-color: transparent; }
</style>
<div class="w">
  <div class="top"><h3>Split the bill</h3><span class="total" id="each">$27.60</span></div>
  <label for="bill">Bill: <span id="billv">$96</span>, 4 people</label>
  <input id="bill" type="range" min="20" max="300" value="96">
  <div class="tips" role="group" aria-label="Tip">
    <button type="button" data-tip="10" aria-pressed="false">10%</button>
    <button type="button" data-tip="15" aria-pressed="true">15%</button>
    <button type="button" data-tip="20" aria-pressed="false">20%</button>
  </div>
</div>
<script>
  var tip = 15;
  var bill = document.getElementById("bill");
  var tips = document.querySelectorAll(".tips button");
  var paint = function () {
    document.getElementById("billv").textContent = "$" + bill.value;
    document.getElementById("each").textContent = "$" + (bill.value * (1 + tip / 100) / 4).toFixed(2);
    tips.forEach(function (b) { b.setAttribute("aria-pressed", String(Number(b.dataset.tip) === tip)); });
  };
  bill.oninput = paint;
  tips.forEach(function (b) { b.onclick = function () { tip = Number(b.dataset.tip); paint(); }; });
  paint();
</script>`;

type Call = {
  tool: "read_me" | "show_widget" | "edit_widget" | "preview_widget";
  label: string;
  input: Record<string, unknown>;
};

const TITLE = "bill_split";

/** What a model would call, in order. The third edit is ambiguous on purpose. */
const SCRIPT: Call[] = [
  {
    tool: "read_me",
    label: "Load the interactive guidance",
    input: { modules: ["interactive"], platform: "desktop" },
  },
  {
    tool: "show_widget",
    label: "Show the widget",
    input: {
      title: TITLE,
      loading_messages: ["Splitting hairs and bills"],
      widget_code: TIP_CODE,
    },
  },
  {
    tool: "edit_widget",
    label: "Default to a 20% tip",
    input: {
      title: TITLE,
      edits: [
        { old_string: "var tip = 15;", new_string: "var tip = 20;" },
        {
          old_string: "<h3>Split the bill</h3>",
          new_string: "<h3>Split the bill, 20% tip</h3>",
        },
      ],
    },
  },
  {
    tool: "edit_widget",
    label: "An edit that matches twice",
    input: {
      title: TITLE,
      edits: [{ old_string: 'aria-pressed="false"', new_string: "" }],
    },
  },
  {
    tool: "preview_widget",
    label: "Check it offscreen, dark",
    input: { widget_code: "", width: 360, appearance: "dark" },
  },
];

type Done = { call: Call; result: unknown };

function summarize(result: unknown): string {
  if (typeof result === "string") {
    return `"${result.slice(0, 60).replace(/\s+/g, " ")}…" (${result.length.toLocaleString("en-US")} chars)`;
  }
  const {
    screenshot: _shot,
    console: _console,
    ...rest
  } = result as Record<string, unknown>;
  return JSON.stringify(rest);
}

export function GenerativeFrameToolsDemo() {
  const tokens = useThemeTokens();
  const [setup, setSetup] = useState(() => {
    const registry = createWidgetRegistry();
    return {
      registry,
      tools: createWidgetTools({
        registry,
        preview: previewWidget,
        guidance: { hostApi: { prompt: true } },
      }),
    };
  });
  const [record, setRecord] = useState<WidgetRecord | undefined>();
  const [done, setDone] = useState<Done[]>([]);
  const [running, setRunning] = useState(false);

  useEffect(() => setup.registry.subscribe(setRecord), [setup]);

  const next = SCRIPT[done.length];

  const step = async () => {
    if (!next) return;
    setRunning(true);
    const { tools, registry } = setup;
    let result: unknown;
    try {
      switch (next.tool) {
        case "read_me":
          result = await tools.read_me.execute(next.input);
          break;
        case "show_widget":
          result = await tools.show_widget.execute(
            next.input as Parameters<typeof tools.show_widget.execute>[0],
          );
          break;
        case "edit_widget":
          result = await tools.edit_widget.execute(
            next.input as Parameters<typeof tools.edit_widget.execute>[0],
          );
          break;
        case "preview_widget":
          result = await tools.preview_widget.execute({
            widget_code: registry.get(TITLE)?.code ?? "",
            width: 360,
            appearance: "dark",
          });
          break;
      }
    } catch (error) {
      result = {
        ok: false,
        error: error instanceof Error ? error.message : "Failed",
      };
    }
    setDone((list) => [...list, { call: next, result }]);
    setRunning(false);
  };

  const reset = () => {
    const registry = createWidgetRegistry();
    setSetup({
      registry,
      tools: createWidgetTools({
        registry,
        preview: previewWidget,
        guidance: { hostApi: { prompt: true } },
      }),
    });
    setRecord(undefined);
    setDone([]);
  };

  const dryRun = record
    ? applyWidgetEdits(record.code, [{ old_string: "$96", new_string: "$120" }])
    : null;

  return (
    <div className="text-foreground @container flex w-full max-w-2xl flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void step()}
            disabled={!next || running}
            className={cn(
              inkButton,
              "flex h-7 items-center gap-1.5 rounded-full px-3 text-xs disabled:opacity-50",
            )}
          >
            <StepForward aria-hidden className="size-3.5" />
            {next ? `Call ${next.tool}` : "All calls made"}
          </button>
          <button
            type="button"
            onClick={reset}
            className={cn(ghostButton, "h-7 gap-1.5 px-2.5 text-xs")}
          >
            <RotateCcw aria-hidden className="size-3.5" />
            Reset
          </button>
        </div>
        <p className="text-muted-foreground text-xs">
          {next ? next.label : "The registry kept every version"}
        </p>
      </div>

      <div className="grid gap-2 @lg:grid-cols-2">
        <ol
          role="log"
          aria-label="Tool calls"
          className="border-border/60 flex h-[180px] flex-col gap-1 overflow-y-auto rounded-xl border p-2"
        >
          {done.length === 0 && (
            <li className="text-muted-foreground p-1 text-xs">
              createWidgetTools() returned read_me, show_widget, edit_widget and
              preview_widget. Step through a model&apos;s calls.
            </li>
          )}
          {done.map((item, index) => {
            const ok = (item.result as { ok?: boolean }).ok !== false;
            return (
              <li key={index} className={cn(field, "rounded-lg px-2 py-1.5")}>
                <p
                  className={cn(
                    mono,
                    ok ? "text-foreground" : "text-red-600 dark:text-red-400",
                  )}
                >
                  {item.call.tool}
                </p>
                <p
                  className={cn(mono, "text-muted-foreground mt-0.5 break-all")}
                >
                  {summarize(item.result)}
                </p>
              </li>
            );
          })}
        </ol>
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="border-border/60 bg-background flex h-[150px] items-start overflow-hidden rounded-xl border">
            {record ? (
              <Widget
                code={record.code}
                tokens={tokens}
                maxHeight={150}
                className="w-full"
              />
            ) : (
              <p className="text-muted-foreground m-auto text-xs">
                show_widget fills the registry
              </p>
            )}
          </div>
          <p className={cn(mono, "text-muted-foreground truncate")}>
            {record
              ? `registry ${record.title} v${record.version} · ${setup.registry.list().length} widget · applyWidgetEdits dry run ${dryRun?.ok ? "ok" : "failed"}`
              : "registry empty"}
          </p>
        </div>
      </div>
    </div>
  );
}

// Prompts and tool declarations

const promptsCatalog = defineCatalog({
  components: {
    Stat: {
      description: "A labeled figure.",
      props: {
        type: "object",
        properties: { label: { type: "string" }, value: { type: "string" } },
        required: ["label", "value"],
      },
    },
  },
});

/** Stands in for the AI SDK's `jsonSchema` helper, which wraps a schema for the SDK. */
const jsonSchema = (schema: JsonSchema) => ({ jsonSchema: schema });

type View = "guidance" | "instructions" | "declarations" | "aisdk";

const VIEWS: { value: View; label: string }[] = [
  { value: "guidance", label: "Guidance" },
  { value: "instructions", label: "Instructions" },
  { value: "declarations", label: "Declarations" },
  { value: "aisdk", label: "AI SDK" },
];

export function GenerativeFramePromptsDemo() {
  const [view, setView] = useState<View>("guidance");
  const [modules, setModules] = useState<WidgetModule[]>(["chart"]);
  const [mobile, setMobile] = useState(false);
  const [callTool, setCallTool] = useState(false);
  const [withSpec, setWithSpec] = useState(false);
  const [instructions, setInstructions] = useState("");

  const guidance = useMemo(
    () =>
      buildWidgetGuidance({
        modules,
        platform: mobile ? "mobile" : "desktop",
        hostApi: { prompt: true, callTool },
      }),
    [modules, mobile, callTool],
  );

  const tools = useMemo(
    () =>
      withSpec
        ? createWidgetTools({
            extraTools: createSpecTools(promptsCatalog),
            modules: [specGuidanceModule(promptsCatalog)],
          })
        : createWidgetTools(),
    [withSpec],
  );

  useEffect(() => {
    let cancelled = false;
    void buildWidgetInstructions(tools, { preload: { modules } }).then(
      (text) => {
        if (!cancelled) setInstructions(text);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [tools, modules]);

  const toolkitNames = useMemo(
    () => Object.keys(createWidgetToolkit({ execution: "frontend" }).toolkit),
    [],
  );

  const text = useMemo(() => {
    switch (view) {
      case "guidance":
        return guidance;
      case "instructions":
        return instructions;
      case "declarations":
        return JSON.stringify(getToolDeclarations(tools), null, 2);
      case "aisdk": {
        const sdk = toAISDKTools(tools, { jsonSchema });
        return Object.entries(sdk)
          .map(
            ([name, tool]) =>
              `${name}: { description: ${count(tool.description.length)} chars, inputSchema: jsonSchema(…), execute }`,
          )
          .join("\n")
          .concat(
            `\n\ncreateWidgetToolkit().toolkit, for Tools({ toolkit }) in assistant-ui:\n${toolkitNames.join(", ")}`,
          );
      }
    }
  }, [view, guidance, instructions, tools, toolkitNames]);

  const toggle = (module: WidgetModule) =>
    setModules((list) =>
      list.includes(module)
        ? list.filter((item) => item !== module)
        : [...list, module],
    );

  return (
    <div className="text-foreground flex w-full max-w-2xl flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Output"
          className={cn(field, "flex flex-wrap gap-0.5 rounded-full p-0.5")}
        >
          {VIEWS.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={view === item.value}
              onClick={() => setView(item.value)}
              className={cn(
                "text-muted-foreground focus-visible:ring-foreground/20 rounded-full px-2.5 py-1 text-xs outline-hidden transition-colors focus-visible:ring-1 motion-reduce:transition-none",
                view === item.value &&
                  "bg-background text-foreground dark:bg-foreground/10 shadow-xs",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        <p className={cn(mono, "text-muted-foreground")} aria-live="polite">
          {count(text.length)} chars
        </p>
      </div>

      <fieldset className="flex flex-wrap items-center gap-1">
        <legend className="sr-only">Guidance modules</legend>
        {WIDGET_MODULES.map((module) => (
          <button
            key={module}
            type="button"
            aria-pressed={modules.includes(module)}
            onClick={() => toggle(module)}
            className={cn(
              "border-border/60 text-muted-foreground focus-visible:ring-foreground/20 rounded-full border px-2 py-0.5 font-mono text-[11px] outline-hidden focus-visible:ring-1",
              modules.includes(module) &&
                "bg-foreground text-background border-transparent",
            )}
          >
            {module}
          </button>
        ))}
      </fieldset>

      <div className="text-muted-foreground flex flex-wrap gap-x-3 gap-y-1 text-xs">
        {(
          [
            ["Mobile", mobile, setMobile],
            ["hostApi.callTool", callTool, setCallTool],
            ["With render_spec", withSpec, setWithSpec],
          ] as const
        ).map(([label, checked, set]) => (
          <label key={label} className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={checked}
              onChange={(event) => set(event.target.checked)}
              className="accent-foreground size-3.5"
            />
            {label}
          </label>
        ))}
      </div>

      <pre
        tabIndex={0}
        aria-label={`${VIEWS.find((item) => item.value === view)?.label} text`}
        className={cn(
          field,
          mono,
          "focus-visible:ring-foreground/20 h-[170px] overflow-auto rounded-xl p-2.5 whitespace-pre-wrap outline-hidden focus-visible:ring-1",
        )}
      >
        {text}
      </pre>
    </div>
  );
}

// Spec mode

const specCatalog = defineCatalog({
  components: {
    Card: {
      description: "A titled panel.",
      props: {
        type: "object",
        properties: { title: { type: "string" } },
        required: ["title"],
      },
      slots: ["default", "footer"],
    },
    Row: { description: "Lays children out in a row.", slots: ["default"] },
    List: { description: "A vertical list.", slots: ["default"] },
    Stat: {
      description: "A labeled figure.",
      props: {
        type: "object",
        properties: { label: { type: "string" }, value: { type: "string" } },
        required: ["label", "value"],
      },
    },
    Text: {
      description: "A line of text.",
      props: {
        type: "object",
        properties: { text: { type: "string" } },
        required: ["text"],
      },
    },
    Button: {
      description: "A button.",
      props: {
        type: "object",
        properties: {
          label: { type: "string" },
          icon: { enum: ["minus", "plus", "remove"] },
        },
        required: ["label"],
      },
      events: ["press"],
    },
    Switch: {
      description: "An on/off switch bound to state.",
      props: {
        type: "object",
        properties: { label: { type: "string" }, checked: { type: "boolean" } },
        required: ["label"],
      },
      events: ["change"],
    },
  },
  actions: {
    sendInvites: {
      description: "Sends the invitations.",
      params: {
        type: "object",
        properties: { guests: { type: "number" } },
      },
      confirm: true,
    },
    track: { description: "Records a change for analytics." },
  },
});

const INITIAL_STATE = {
  guests: 4,
  dessert: true,
  sent: false,
  dishes: [
    { name: "Paella", cost: 18 },
    { name: "Grilled peppers", cost: 6 },
    { name: "Bread and olives", cost: 4 },
  ],
};

const OPS: PatchOperation[] = [
  { op: "add", path: "/root", value: "main" },
  { op: "add", path: "/state", value: INITIAL_STATE },
  {
    op: "add",
    path: "/elements/main",
    value: {
      type: "Card",
      props: { title: { $template: "Dinner for ${/guests}" } },
      children: ["guests", "dessert", "dishes", "total", "forecast"],
      slots: { footer: ["invite", "sent"] },
    },
  },
  {
    op: "add",
    path: "/elements/guests",
    value: {
      type: "Row",
      children: ["less", "count", "more"],
      watch: {
        "/guests": {
          action: "track",
          params: { guests: { $state: "/guests" } },
        },
      },
    },
  },
  {
    op: "add",
    path: "/elements/less",
    value: {
      type: "Button",
      props: { label: "One fewer guest", icon: "minus" },
      on: {
        press: {
          action: "setState",
          params: {
            path: "/guests",
            value: { $calc: "max(${/guests} - 1, 1)" },
          },
        },
      },
    },
  },
  {
    op: "add",
    path: "/elements/count",
    value: {
      type: "Stat",
      props: {
        label: "Coming",
        value: {
          $calc: "${/guests} + ' ' + plural(${/guests}, 'guest', 'guests')",
        },
      },
    },
  },
  {
    op: "add",
    path: "/elements/more",
    value: {
      type: "Button",
      props: { label: "One more guest", icon: "plus" },
      on: {
        press: {
          action: "setState",
          params: {
            path: "/guests",
            value: { $calc: "min(${/guests} + 1, 12)" },
          },
        },
      },
    },
  },
  {
    op: "add",
    path: "/elements/dessert",
    value: {
      type: "Switch",
      props: {
        label: "Dessert, 5 a head",
        checked: { $bindState: "/dessert" },
      },
    },
  },
  {
    op: "add",
    path: "/elements/dishes",
    value: {
      type: "List",
      repeat: { path: "/dishes", key: "name" },
      children: ["dish"],
    },
  },
  {
    op: "add",
    path: "/elements/dish",
    value: { type: "Row", children: ["dish-name", "dish-remove"] },
  },
  {
    op: "add",
    path: "/elements/dish-name",
    value: {
      type: "Text",
      props: { text: { $template: "${$item/name}, ${$item/cost} a head" } },
    },
  },
  {
    op: "add",
    path: "/elements/dish-remove",
    value: {
      type: "Button",
      props: { label: { $template: "Remove ${$item/name}" }, icon: "remove" },
      on: {
        press: {
          action: "setState",
          params: {
            path: "/dishes",
            value: { $calc: "without(${/dishes}, ${$index})" },
          },
        },
      },
    },
  },
  {
    op: "add",
    path: "/elements/total",
    value: {
      type: "Stat",
      props: {
        label: "Total",
        value: {
          $calc:
            "currency((sum(${/dishes}, '/cost') + (${/dessert} ? 5 : 0)) * ${/guests}, 'EUR')",
        },
      },
    },
  },
  {
    op: "add",
    path: "/elements/forecast",
    value: { type: "Weather", props: { city: "Lisbon" } },
  },
  {
    op: "add",
    path: "/elements/invite",
    value: {
      type: "Button",
      props: {
        label: {
          $cond: { $state: "/sent" },
          $then: "Invites sent",
          $else: "Send invites",
        },
      },
      on: {
        press: [
          { action: "sendInvites", params: { guests: { $state: "/guests" } } },
          { action: "setState", params: { path: "/sent", value: true } },
        ],
      },
    },
  },
  {
    op: "add",
    path: "/elements/sent",
    value: {
      type: "Text",
      props: { text: "Guests will get an email." },
      visible: { $state: "/sent", eq: true },
    },
  },
];

/** Inline mode: prose around a fenced block of JSONL patches, as in a chat reply. */
const SOURCE = `Here is a plan you can adjust.\n\`\`\`spec\n${OPS.map((op) => JSON.stringify(op)).join("\n")}\n\`\`\`\n`;

const ICONS = { minus: Minus, plus: Plus, remove: X } as const;

const components: SpecComponents = {
  Card: ({ props, children, slots }: SpecComponentProps<{ title: string }>) => (
    <section className="flex flex-col gap-1.5">
      <h3 className="text-sm font-medium">{props.title}</h3>
      {children}
      <div className="flex items-center gap-2 pt-1">{slots["footer"]}</div>
    </section>
  ),
  Row: ({ children }: SpecComponentProps) => (
    <div className="flex items-center justify-between gap-2">{children}</div>
  ),
  List: ({ children }: SpecComponentProps) => (
    <div className="flex flex-col gap-0.5">{children}</div>
  ),
  Stat: ({ props }: SpecComponentProps<{ label: string; value: string }>) => (
    <p className="flex items-baseline gap-1.5 text-sm">
      <span className="text-muted-foreground text-xs">{props.label}</span>
      <span className="font-medium tabular-nums">{props.value}</span>
    </p>
  ),
  Text: ({ props }: SpecComponentProps<{ text: string }>) => (
    <span className="text-muted-foreground text-xs">{props.text}</span>
  ),
  Button: ({
    props,
    emit,
  }: SpecComponentProps<{ label: string; icon?: keyof typeof ICONS }>) => {
    const Icon = props.icon ? ICONS[props.icon] : null;
    return Icon ? (
      <button
        type="button"
        aria-label={props.label}
        onClick={() => emit("press")}
        className={cn(ghostButton, "size-6")}
      >
        <Icon aria-hidden className="size-3.5" />
      </button>
    ) : (
      <button
        type="button"
        onClick={() => emit("press")}
        className={cn(inkButton, "h-7 rounded-full px-3 text-xs")}
      >
        {props.label}
      </button>
    );
  },
  Switch: ({
    props,
    setProp,
    emit,
  }: SpecComponentProps<{ label: string; checked?: boolean }>) => (
    <label className="flex items-center justify-between gap-2 text-xs">
      <span className="text-muted-foreground">{props.label}</span>
      <input
        type="checkbox"
        role="switch"
        aria-checked={props.checked ?? false}
        checked={props.checked ?? false}
        onChange={(event) => {
          setProp("checked", event.target.checked);
          emit("change", event.target.checked);
        }}
        className="accent-foreground size-3.5"
      />
    </label>
  ),
};

function Placeholder(props: SpecPlaceholderProps) {
  if (props.reason === "pending") return <SpecPlaceholder {...props} />;
  return (
    <p
      className="border-border text-muted-foreground rounded-md border border-dashed px-2 py-1 text-[11px]"
      title={props.message}
    >
      {props.id}: {props.reason}
    </p>
  );
}

type Tab = "ui" | "issues" | "resolved" | "writes";

const TABS: { value: Tab; label: string }[] = [
  { value: "ui", label: "UI" },
  { value: "issues", label: "Validation" },
  { value: "resolved", label: "resolveSpec" },
  { value: "writes", label: "Saved writes" },
];

const CHUNK = 48;

export function GenerativeFrameSpecDemo() {
  const [run, setRun] = useState(0);
  const [length, setLength] = useState(0);
  const [tab, setTab] = useState<Tab>("ui");
  const [locale, setLocale] = useState<"en-US" | "de-DE">("en-US");
  const [log, setLog] = useState<string[]>([]);
  const [confirming, setConfirming] = useState<{
    guests: unknown;
    resolve: (ok: boolean) => void;
  } | null>(null);
  const [, setTick] = useState(0);
  const [store, setStore] = useState(() =>
    createStateStore(structuredClone(INITIAL_STATE)),
  );
  const reduced = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => false,
  );

  useEffect(
    () => store.subscribe(() => setTick((value) => value + 1)),
    [store],
  );

  useEffect(() => {
    if (reduced) return;
    let at = 0;
    const timer = setInterval(() => {
      at = Math.min(SOURCE.length, at + CHUNK);
      setLength(at);
      if (at >= SOURCE.length) clearInterval(timer);
    }, 30);
    return () => clearInterval(timer);
  }, [run, reduced]);

  const shown = reduced ? SOURCE.length : length;
  const streaming = shown < SOURCE.length;
  const { spec, text, errors } = useSpecStream({
    source: SOURCE.slice(0, shown),
    complete: !streaming,
    mode: "inline",
  });

  const replay = () => {
    confirming?.resolve(false);
    setConfirming(null);
    setLog([]);
    setLength(0);
    setStore(createStateStore(structuredClone(INITIAL_STATE)));
    setRun((value) => value + 1);
  };

  const panel = (() => {
    switch (tab) {
      case "issues": {
        const { ok, issues } = validateSpec(spec, specCatalog, {
          partial: streaming,
        });
        const parsed = parseSpecStream(SOURCE, { mode: "inline" });
        const rebuilt = applyPatch(emptySpec(), parsed.patches);
        return `${ok ? "Valid" : `${issues.length} issue${issues.length === 1 ? "" : "s"}`}\n${formatSpecIssues(issues)}\n\nparseSpecStream: ${parsed.patches.length} patches, ${parsed.errors.length + errors.length} bad lines\napplyPatch(emptySpec()) root: ${String(rebuilt.root)}\nspecCatalog.prompt(): ${specCatalog.prompt({ mode: "inline" }).length.toLocaleString("en-US")} chars of guidance`;
      }
      case "resolved": {
        const tree = resolveSpec(spec, { state: store.getState(), locale });
        return JSON.stringify(
          tree,
          (key, value: unknown) => (key === "element" ? undefined : value),
          2,
        );
      }
      case "writes":
        return store.writes().length === 0
          ? "Change something in the UI. createStateStore keeps each write so createStateStore(initial, { writes }) can restore it later."
          : JSON.stringify(store.writes(), null, 2);
      case "ui":
        return null;
    }
  })();

  return (
    <div className="text-foreground relative flex w-full max-w-md flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="View"
          className={cn(field, "flex flex-wrap gap-0.5 rounded-full p-0.5")}
        >
          {TABS.map((item) => (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={tab === item.value}
              onClick={() => setTab(item.value)}
              className={cn(
                "text-muted-foreground focus-visible:ring-foreground/20 rounded-full px-2.5 py-1 text-xs outline-hidden transition-colors focus-visible:ring-1 motion-reduce:transition-none",
                tab === item.value &&
                  "bg-background text-foreground dark:bg-foreground/10 shadow-xs",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={`Locale ${locale}, switch`}
            onClick={() =>
              setLocale((value) => (value === "en-US" ? "de-DE" : "en-US"))
            }
            className={cn(ghostButton, mono, "h-7 px-2")}
          >
            {locale}
          </button>
          <button
            type="button"
            onClick={replay}
            className={cn(ghostButton, "h-7 gap-1.5 px-2.5 text-xs")}
          >
            <RotateCcw aria-hidden className="size-3.5" />
            Replay
          </button>
        </div>
      </div>

      <div className="border-border/60 bg-background h-[232px] overflow-y-auto rounded-xl border p-3">
        {panel === null ? (
          <>
            {text.trim() && (
              <p className="text-muted-foreground mb-1.5 text-xs">
                {text.trim()}
              </p>
            )}
            <SpecRenderer
              key={run}
              spec={spec}
              catalog={specCatalog}
              components={components}
              state={store}
              locale={locale}
              streaming={streaming}
              placeholder={Placeholder}
              handlers={{
                sendInvites: (params) => {
                  setLog((list) => [
                    `sendInvites ${JSON.stringify(params)}`,
                    ...list,
                  ]);
                },
              }}
              onAction={(name, params, context) => {
                setLog((list) => [
                  `${name} from ${context.kind ?? "event"} ${JSON.stringify(params)}`,
                  ...list,
                ]);
              }}
              confirmAction={({ params }) =>
                new Promise<boolean>((resolve) =>
                  setConfirming({ guests: params["guests"], resolve }),
                )
              }
              onError={(error) =>
                setLog((list) => [`error ${error.message}`, ...list])
              }
            />
          </>
        ) : (
          <pre className={cn(mono, "break-words whitespace-pre-wrap")}>
            {panel}
          </pre>
        )}
      </div>

      <p
        className={cn(mono, "text-muted-foreground truncate")}
        aria-live="polite"
      >
        {streaming
          ? `Streaming patches, ${shown.toLocaleString("en-US")} of ${SOURCE.length.toLocaleString("en-US")} chars`
          : (log[0] ?? "Spec complete. Try the buttons")}
      </p>

      {confirming && (
        <ConfirmBar
          onAnswer={(ok) => {
            confirming.resolve(ok);
            setConfirming(null);
          }}
        >
          Send invites to {String(confirming.guests)} guests?
        </ConfirmBar>
      )}
    </div>
  );
}

function ConfirmBar({
  children,
  onAnswer,
}: {
  children: ReactNode;
  onAnswer: (ok: boolean) => void;
}) {
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);
  return (
    <div
      role="alertdialog"
      aria-label="Confirm action"
      className="bg-background border-border/60 dark:bg-popover absolute inset-x-3 bottom-8 flex items-center justify-between gap-2 rounded-xl border p-2 shadow-sm"
      onKeyDown={(event) => {
        if (event.key === "Escape") onAnswer(false);
      }}
    >
      <p className="text-xs">{children}</p>
      <div className="flex gap-1">
        <button
          type="button"
          onClick={() => onAnswer(false)}
          className={cn(ghostButton, "h-7 px-2.5 text-xs")}
        >
          Cancel
        </button>
        <button
          ref={first}
          type="button"
          onClick={() => onAnswer(true)}
          className={cn(inkButton, "h-7 rounded-full px-3 text-xs")}
        >
          Send
        </button>
      </div>
    </div>
  );
}
