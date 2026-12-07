"use client";

import {
  Suspense,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { FallbackBoundary } from "@/lib/fallback-boundary";
import { cn } from "@/lib/utils";
import { SCENES } from "./hero-scenes";

/** Layered scenes beside the hero copy, one per tab, each drawn with the elements. */
export function HeroDemos({
  className,
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  const id = useId();
  const [index, setIndex] = useState(0);
  const [run, setRun] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const scene = SCENES[index] ?? SCENES[0]!;

  const select = (next: number) => {
    setIndex(next);
    setRun((value) => value + 1);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const last = SCENES.length - 1;
    const next =
      event.key === "ArrowRight"
        ? (index + 1) % SCENES.length
        : event.key === "ArrowLeft"
          ? (index + last) % SCENES.length
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? last
              : null;
    if (next === null) return;
    event.preventDefault();
    select(next);
    tabs.current[next]?.focus();
  };

  return (
    <div
      className={cn(
        "flex w-full min-w-0 flex-col items-center gap-4",
        className,
      )}
      style={style}
    >
      <div
        id={`${id}-panel`}
        role="tabpanel"
        aria-labelledby={`${id}-tab-${scene.id}`}
        tabIndex={0}
        className="bg-foreground/[0.035] dark:bg-foreground/[0.05] rounded-document focus-visible:ring-ring/50 relative h-[26rem] w-full overflow-hidden outline-none focus-visible:ring-2 motion-reduce:[&_.animate-in]:animate-none"
      >
        <FallbackBoundary key={`${scene.id}-${run}`} fallback={null}>
          {/* lib/dynamic suspends a loading scene inside its own boundary; this one also holds a scene that suspends some other way, so a tab never suspends the whole page. */}
          <Suspense fallback={null}>
            <scene.Component />
          </Suspense>
        </FallbackBoundary>
      </div>

      <div
        role="tablist"
        aria-label="Demos"
        onKeyDown={onKeyDown}
        className="flex max-w-full gap-1 overflow-x-auto p-1"
      >
        {SCENES.map((item, itemIndex) => {
          const selected = itemIndex === index;
          return (
            <button
              key={item.id}
              ref={(node) => {
                tabs.current[itemIndex] = node;
              }}
              type="button"
              role="tab"
              id={`${id}-tab-${item.id}`}
              aria-selected={selected}
              aria-controls={`${id}-panel`}
              tabIndex={selected ? 0 : -1}
              onClick={() => select(itemIndex)}
              className={cn(
                "h-9 shrink-0 rounded-full px-4 text-[13px] font-medium transition-[background-color,color]",
                selected
                  ? "bg-foreground/[0.06] text-foreground dark:bg-foreground/[0.09]"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
