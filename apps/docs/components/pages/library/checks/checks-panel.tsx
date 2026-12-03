"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon, LoaderIcon, MinusIcon, XIcon } from "lucide-react";
import { VIEWPORTS } from "@/components/pages/library/preview-stage";
import { cn } from "@/lib/utils";
import type { CheckGroup } from "./element-checks";

/** The width each view is measured at. Desktop is the widest the viewer's frame gets. */
const VIEW_WIDTHS: Record<string, number> = {
  Desktop: 1280,
  Tablet: 768,
  Mobile: 375,
};

const SETTLE_MS = 1200;

/** How long the page has to itself before the three measuring frames load. */
const START_MS = 1500;

export type ViewResult = { label: string; width: number; overflow: number };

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
    let frames: { label: string; width: number; frame: HTMLIFrameElement }[] =
      [];
    const start = setTimeout(() => {
      frames = VIEWPORTS.map((view) => {
        const width = VIEW_WIDTHS[view.label] ?? 1280;
        const frame = document.createElement("iframe");
        frame.src = src;
        frame.title = `${view.label} check`;
        frame.tabIndex = -1;
        frame.style.cssText = `width:${width}px;height:640px;border:0;`;
        host.append(frame);
        return { label: view.label, width, frame };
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
          views: frames.map(({ label, width, frame }) => ({
            label,
            width,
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

/** How many checks pass, of how many are known so far. */
export function countChecks(
  views: readonly ViewResult[] | null,
  checks: readonly CheckGroup[],
) {
  const items = checks.flatMap((group) => group.items);
  return {
    passed:
      (views?.filter((view) => view.overflow === 0).length ?? 0) +
      items.filter((item) => !item.skipped && item.found.length === 0).length,
    total: VIEWPORTS.length + items.filter((item) => !item.skipped).length,
    measuring: views === null,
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
  state: "pass" | "fail" | "running" | "skipped";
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
          (state === "running" || state === "skipped") &&
            "text-muted-foreground",
          state === "skipped" && "bg-foreground/[0.06]",
        )}
      >
        {state === "pass" ? (
          <CheckIcon />
        ) : state === "fail" ? (
          <XIcon />
        ) : state === "skipped" ? (
          <MinusIcon />
        ) : (
          <LoaderIcon className="animate-spin motion-reduce:animate-none" />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium">
          {label}
          <span className="sr-only">
            {state === "pass"
              ? ": passes"
              : state === "fail"
                ? ": fails"
                : state === "skipped"
                  ? ": not applicable"
                  : ""}
          </span>
        </p>
        <p className="text-muted-foreground mt-0.5 text-xs">{detail}</p>
        {found && found.length > 0 && (
          <ul className="mt-1.5 flex flex-wrap gap-1">
            {found.map((entry) => (
              <li
                key={entry}
                className="bg-foreground/[0.04] dark:bg-foreground/[0.06] rounded-full px-2 py-0.5 font-mono text-[11px]"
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
  /** What `useViewResults` measured, or null while it measures. */
  views: readonly ViewResult[] | null;
  checks: readonly CheckGroup[];
}) {
  return (
    <>
      <Group
        label="Views"
        passed={
          views ? views.filter((view) => view.overflow === 0).length : null
        }
        total={VIEWPORTS.length}
      >
        {(
          views ??
          VIEWPORTS.map((view) => ({
            label: view.label,
            width: VIEW_WIDTHS[view.label] ?? 0,
            overflow: -1,
          }))
        ).map((view) => (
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
              view.overflow < 0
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
          passed={
            group.items.filter(
              (item) => !item.skipped && item.found.length === 0,
            ).length
          }
          total={group.items.filter((item) => !item.skipped).length}
        >
          {group.items.map((item) => (
            <Row
              key={item.key}
              state={
                item.skipped
                  ? "skipped"
                  : item.found.length === 0
                    ? "pass"
                    : "fail"
              }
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
