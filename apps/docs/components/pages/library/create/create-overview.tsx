"use client";

import { Suspense, useEffect, useRef, useState, type MouseEvent } from "react";
import { ArrowUpRightIcon } from "lucide-react";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import { DemoStage } from "@/components/demo/elements/demo-stage";
import { demoCanvasClass } from "@/components/demo/utils/canvas";
import { LibraryDemo } from "@/components/pages/library/library-demo";
import { TooltipProvider } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import {
  CREATE_NAVIGATE_MESSAGE,
  type CreateNavigateMessage,
  type CreateOverviewGroup,
  type CreateOverviewItem,
} from "./create-types";

function scrollParent(element: HTMLElement): HTMLElement | null {
  for (let node = element.parentElement; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node);
    if (overflowY === "auto" || overflowY === "scroll") return node;
  }
  return null;
}

export function CreateOverview({
  groups,
  replayable,
}: {
  groups: readonly CreateOverviewGroup[];
  replayable: readonly string[];
}) {
  const replay = new Set(replayable);
  return (
    <TooltipProvider>
      <div className="p-6">
        <h1 className="sr-only">Preview</h1>
        <div className="flex flex-col gap-14">
          {groups.map((group) => (
            <section key={group.name} aria-label={group.name}>
              <div className="border-foreground/10 mb-6 flex items-baseline gap-3 border-t pt-5 [section:first-child>&]:border-t-0 [section:first-child>&]:pt-0">
                <h2 className="text-sm font-medium">{group.name}</h2>
                <span className="text-muted-foreground ms-auto text-xs tabular-nums">
                  {group.items.length}
                </span>
              </div>
              <div className="grid gap-x-6 gap-y-8 md:grid-cols-2 xl:grid-cols-3">
                {group.items.map((item) => (
                  <OverviewCard
                    key={item.id}
                    item={item}
                    replay={replay.has(item.demo)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </TooltipProvider>
  );
}

function OverviewCard({
  item,
  replay,
}: {
  item: CreateOverviewItem;
  replay: boolean;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [pointerInside, setPointerInside] = useState(false);
  const [focusInside, setFocusInside] = useState(false);
  const engaged = pointerInside || focusInside;

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { root: scrollParent(box), rootMargin: "600px 0px" },
    );
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const open = (event: MouseEvent<HTMLAnchorElement>) => {
    if (window.parent === window) return;
    event.preventDefault();
    const message: CreateNavigateMessage = {
      type: CREATE_NAVIGATE_MESSAGE,
      item: item.id,
    };
    window.parent.postMessage(message, window.location.origin);
  };

  return (
    <div
      className={cn(
        "flex min-w-0 flex-col",
        item.wide && "md:col-span-2 xl:col-span-3",
      )}
    >
      {/* Demos focus their inputs on mount and on later runs, which would pull focus into this frame, so a demo stays inert until the pointer or focus is on it. */}
      <div
        ref={boxRef}
        role="group"
        aria-label={`${item.title} demo`}
        tabIndex={engaged ? -1 : 0}
        onPointerEnter={() => setPointerInside(true)}
        onPointerDown={() => setPointerInside(true)}
        onPointerLeave={() => setPointerInside(false)}
        onFocus={() => setFocusInside(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            setFocusInside(false);
          }
        }}
        className={cn(
          demoCanvasClass,
          "focus-visible:ring-ring/50 outline-none focus-visible:ring-1",
          item.wide ? "h-[480px]" : "h-[340px]",
        )}
      >
        {near ? (
          <div
            inert={!engaged}
            className="flex h-full min-h-0 w-full items-center justify-center"
          >
            <DemoStage replay={replay}>
              <Suspense fallback={null}>
                <LibraryDemo demo={item.demo} />
              </Suspense>
            </DemoStage>
          </div>
        ) : null}
      </div>
      <div className="mt-2 flex h-7 items-center justify-between gap-2">
        <h3 className="truncate text-[13px] font-medium">{item.title}</h3>
        <TooltipIconButton
          tooltip="Open"
          aria-label={`Open ${item.title}`}
          nativeButton={false}
          render={<a href={item.previewUrl} onClick={open} />}
          className="text-muted-foreground hover:text-foreground shrink-0 rounded-sm"
        >
          <ArrowUpRightIcon />
        </TooltipIconButton>
      </div>
    </div>
  );
}
