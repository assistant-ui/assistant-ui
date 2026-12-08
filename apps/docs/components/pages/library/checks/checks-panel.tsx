"use client";

import { useEffect, useRef, useState } from "react";
import { LibraryDemo } from "@/components/pages/library/library-demo";
import { CheckIcon, LoaderIcon, XIcon } from "lucide-react";
import { VIEWPORTS } from "@/components/pages/library/preview-stage";
import { cn } from "@/lib/utils";
import type { CheckGroup } from "./element-checks";

/** The width each view is measured at. Desktop is the widest the viewer's frame gets. */
const VIEW_WIDTHS: Record<string, number> = {
  Desktop: 1280,
  Tablet: 768,
  Mobile: 375,
};

/** A Library card's size at a 1280px window, the box its demo plays in on a section page. */
export const DEMO_CARD = { width: 400, height: 300 };

/** How many grid columns a Library card spans. */
export type CardSpan = 1 | 2 | 3;

/** Each card's size at a 1280px window, by the columns it spans. */
export const DEMO_CARDS: Record<CardSpan, { width: number; height: number }> = {
  1: DEMO_CARD,
  2: { width: 824, height: DEMO_CARD.height },
  3: { width: 1248, height: 420 },
};

type View = { label: string; width: number; height: number };

/** The page widths a demo is measured at in a frame, each only for spilling past the side. */
const PAGE_VIEWS: readonly View[] = VIEWPORTS.map((view) => ({
  label: view.label,
  width: VIEW_WIDTHS[view.label] ?? 1280,
  height: 640,
}));

/** The demo card, measured in the page itself: a demo sized to the window would fit any frame. */
const CARD_VIEW: View = { label: "Demo card", ...DEMO_CARD };

export const VIEWS: readonly View[] = [...PAGE_VIEWS, CARD_VIEW];

const SETTLE_MS = 1200;

/** How many times the card stage reads a demo that keeps changing size before it reports the last reading. */
const MAX_READS = 4;

/** How long the page has to itself before the three measuring frames load. */
const START_MS = 1500;

export type ViewResult = {
  label: string;
  width: number;
  height: number;
  /** How far it spills, or -1 while measuring. */
  overflow: number;
};

/** The stage's flex items, looking through `display: contents` wrappers. */
const flexItems = (parent: Element): Element[] =>
  [...parent.children].flatMap((child) =>
    getComputedStyle(child).display === "contents" ? flexItems(child) : [child],
  );

/**
 * How far the demo's own boxes reach past the stage across and down. The
 * stage centers them, so they spill on both sides, and its scroll size only
 * sees the half past the end.
 */
function centeredExcess(stage: Element) {
  const items = flexItems(stage).map((item) => item.getBoundingClientRect());
  if (items.length === 0) return [0, 0];
  const box = stage.getBoundingClientRect();
  const span = (start: number[], end: number[], size: number) =>
    Math.floor(Math.max(...end) - Math.min(...start) - size);
  return [
    span(
      items.map((rect) => rect.left),
      items.map((rect) => rect.right),
      box.width,
    ),
    span(
      items.map((rect) => rect.top),
      items.map((rect) => rect.bottom),
      box.height,
    ),
  ];
}

/**
 * The stage a Library card plays its demo on. Once the demo settles it reports
 * how far the demo spills out of the stage, across or down.
 */
export function DemoCardStage({
  demo,
  card = DEMO_CARD,
  onMeasure,
  children,
}: {
  demo: string;
  /** The card's size, border included. */
  card?: { width: number; height: number };
  /** Left out when the stage shows a look or state other than the one the check measures. */
  onMeasure?: (result: ViewResult) => void;
  /** What plays in place of the demo, such as one of its states. */
  children?: React.ReactNode;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const report = useRef(onMeasure);
  useEffect(() => {
    report.current = onMeasure;
  });
  const measuring = onMeasure !== undefined;

  useEffect(() => {
    if (!measuring) return;
    let last = -1;
    let reads = 0;
    let timer: ReturnType<typeof setTimeout>;
    // A demo still loading draws a placeholder, so the stage waits for two readings that agree.
    const read = () => {
      const stage = stageRef.current;
      if (!stage) return;
      const overflow = Math.max(
        0,
        stage.scrollWidth - stage.clientWidth,
        stage.scrollHeight - stage.clientHeight,
        ...centeredExcess(stage),
      );
      reads += 1;
      if (overflow === last || reads === MAX_READS)
        report.current?.({ label: CARD_VIEW.label, ...card, overflow });
      else {
        last = overflow;
        timer = setTimeout(read, SETTLE_MS);
      }
    };
    timer = setTimeout(read, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [demo, measuring, card.width, card.height]);

  return (
    <div
      ref={stageRef}
      className="flex h-full min-h-0 w-full items-center justify-center"
    >
      {children ?? <LibraryDemo demo={demo} />}
    </div>
  );
}

/** The card's box, border and padding included, out of sight for measuring a demo away from the grid. */
export function DemoCardProbe({
  demo,
  span = 1,
  onMeasure,
}: {
  demo: string;
  span?: CardSpan;
  onMeasure: (result: ViewResult) => void;
}) {
  const card = DEMO_CARDS[span];
  return (
    <div aria-hidden inert className={viewHost}>
      <div
        style={card}
        className="flex items-center justify-center overflow-hidden border p-6"
      >
        <DemoCardStage demo={demo} card={card} onMeasure={onMeasure} />
      </div>
    </div>
  );
}

/**
 * Draws the demo at each width off screen and measures how far it spills past
 * the side. The host element goes anywhere in the page; null while measuring.
 */
export function useViewResults(src: string | null) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [results, setResults] = useState<{
    src: string;
    views: ViewResult[];
  } | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !src) return;
    let current = true;
    let frames: { view: View; frame: HTMLIFrameElement }[] = [];
    const start = setTimeout(() => {
      frames = PAGE_VIEWS.map((view) => {
        const frame = document.createElement("iframe");
        frame.src = src;
        frame.title = `${view.label} check`;
        frame.tabIndex = -1;
        frame.style.cssText = `width:${view.width}px;height:${view.height}px;border:0;`;
        host.append(frame);
        return { view, frame };
      });
      const measure = (frame: HTMLIFrameElement) => {
        const root = frame.contentDocument?.documentElement;
        return root ? Math.max(0, root.scrollWidth - root.clientWidth) : 0;
      };
      Promise.all(
        frames.map(
          ({ frame }) =>
            new Promise<void>((resolve) => {
              frame.addEventListener(
                "load",
                () => setTimeout(resolve, SETTLE_MS),
                { once: true },
              );
            }),
        ),
      ).then(() => {
        if (!current) return;
        setResults({
          src,
          views: frames.map(({ view, frame }) => ({
            label: view.label,
            width: view.width,
            height: view.height,
            overflow: measure(frame),
          })),
        });
        for (const { frame } of frames) frame.remove();
      });
    }, START_MS);
    return () => {
      current = false;
      clearTimeout(start);
      for (const { frame } of frames) frame.remove();
    };
  }, [src]);

  return { hostRef, views: results?.src === src ? results.views : null };
}

/** Where `useViewResults` draws its frames, out of sight. */
export const viewHost =
  "pointer-events-none fixed top-0 -left-[200vw] h-0 overflow-hidden opacity-0";

export function countChecks(
  views: readonly ViewResult[] | null,
  checks: readonly CheckGroup[],
  viewTotal = VIEWS.length,
) {
  const items = checks.flatMap((group) => group.items);
  const measured = views?.filter((view) => view.overflow >= 0) ?? [];
  return {
    passed:
      measured.filter((view) => view.overflow === 0).length +
      items.filter((item) => item.found.length === 0).length,
    total: viewTotal + items.length,
    measuring: measured.length < viewTotal,
  };
}

const RING_RADIUS = 6;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/** The share of checks that pass, drawn the way the context ring draws a budget. */
export function ChecksRing({
  passed,
  total,
  measuring,
}: ReturnType<typeof countChecks>) {
  const share = total > 0 ? passed / total : 0;
  const complete = !measuring && passed === total;
  return (
    <svg viewBox="0 0 16 16" aria-hidden className="size-4 -rotate-90">
      <circle
        cx="8"
        cy="8"
        r={RING_RADIUS}
        fill="none"
        strokeWidth="2"
        className="stroke-foreground/15"
      />
      <circle
        cx="8"
        cy="8"
        r={RING_RADIUS}
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
        strokeDasharray={RING_LENGTH}
        strokeDashoffset={RING_LENGTH * (1 - share)}
        className={cn(
          "transition-[stroke-dashoffset,stroke] duration-300 motion-reduce:transition-none",
          complete ? "stroke-emerald-500" : "stroke-amber-500",
        )}
      />
    </svg>
  );
}

function Row({
  state,
  label,
  detail,
  found,
}: {
  state: "pass" | "fail" | "running";
  label: string;
  detail: string;
  found?: readonly string[];
}) {
  return (
    <li className="flex items-start gap-3 py-2">
      <span
        className={cn(
          "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full [&_svg]:size-3",
          state === "pass" &&
            "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
          state === "fail" && "bg-red-500/15 text-red-600 dark:text-red-400",
          state === "running" && "text-muted-foreground",
        )}
      >
        {state === "pass" ? (
          <CheckIcon />
        ) : state === "fail" ? (
          <XIcon />
        ) : (
          <LoaderIcon className="animate-spin motion-reduce:animate-none" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium">
          {label}
          <span className="sr-only">
            {state === "pass" ? ": passes" : state === "fail" ? ": fails" : ""}
          </span>
        </p>
        <p className="text-muted-foreground mt-0.5 text-xs">{detail}</p>
        {found && found.length > 0 && (
          <ul className="mt-1.5 flex flex-wrap gap-1">
            {found.map((entry) => (
              <li
                key={entry}
                className="bg-foreground/[0.04] dark:bg-foreground/[0.06] rounded-[var(--lib-press,9999px)] px-2 py-0.5 font-mono text-xs"
              >
                {entry}
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

function Group({
  label,
  passed,
  total,
  children,
}: {
  label: string;
  passed: number | null;
  total: number;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={label}>
      <h2 className="text-muted-foreground flex items-baseline gap-2 text-xs">
        {label}
        {passed !== null && (
          <span className="tabular-nums">
            {passed} of {total} pass
          </span>
        )}
      </h2>
      <ul className="divide-foreground/10 mt-1 divide-y">{children}</ul>
    </section>
  );
}

/** Whether the element fits each view, follows the elements' style and can be fully themed. */
export function ChecksPanel({
  views,
  checks,
}: {
  /** What has been measured so far, or null while it measures. */
  views: readonly ViewResult[] | null;
  checks: readonly CheckGroup[];
}) {
  const rows = VIEWS.map(
    (view) =>
      views?.find((result) => result.label === view.label) ?? {
        label: view.label,
        width: view.width,
        height: view.height,
        overflow: -1,
      },
  );
  const measured = rows.every((view) => view.overflow >= 0);
  return (
    <>
      <Group
        label="Views"
        passed={
          measured ? rows.filter((view) => view.overflow === 0).length : null
        }
        total={VIEWS.length}
      >
        {rows.map((view) => (
          <Row
            key={view.label}
            state={
              view.overflow < 0
                ? "running"
                : view.overflow === 0
                  ? "pass"
                  : "fail"
            }
            label={view.label}
            detail={
              view.label === CARD_VIEW.label
                ? view.overflow < 0
                  ? `Measuring in the ${view.width} × ${view.height} card.`
                  : view.overflow === 0
                    ? `Fits the ${view.width} × ${view.height} Library card without spilling.`
                    : `Spills ${view.overflow}px out of the ${view.width} × ${view.height} Library card.`
                : view.overflow < 0
                  ? `Measuring at ${view.width}px.`
                  : view.overflow === 0
                    ? `Fits ${view.width}px without spilling past the side.`
                    : `Spills ${view.overflow}px past the side at ${view.width}px.`
            }
          />
        ))}
      </Group>
      {checks.map((group) => (
        <Group
          key={group.key}
          label={group.label}
          passed={group.items.filter((item) => item.found.length === 0).length}
          total={group.items.length}
        >
          {group.items.map((item) => (
            <Row
              key={item.key}
              state={item.found.length === 0 ? "pass" : "fail"}
              label={item.label}
              detail={item.rule}
              found={item.found}
            />
          ))}
        </Group>
      ))}
    </>
  );
}
