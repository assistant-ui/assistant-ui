"use client";

import { MAIN_CONTENT_PROPS } from "@/components/shared/skip-link";
import { startTransition, useCallback, useState, type ReactNode } from "react";
import { useHeaderPortalContainer } from "@/hooks/use-header-portal-container";
import { createPortal } from "react-dom";
import dynamic from "@/lib/dynamic";
import { cn } from "@/lib/utils";
import { isAiPlaygroundEnabled } from "@/lib/feature-flags";
import { guardLazy, lazyComponent } from "@/lib/lazy-component";
import { ChunkFailed } from "@/components/shared/chunk-failed";

const XuluxApp = isAiPlaygroundEnabled
  ? guardLazy(
      dynamic(() =>
        import("@/components/xulux/XuluxApp").then((mod) => mod.XuluxApp),
      ),
      () => <ChunkFailed label="AI Builder" />,
    )
  : null;

const BuilderPlayground = lazyComponent(
  () => import("./builder-playground").then((mod) => mod.default),
  () => <ChunkFailed label="UI Builder" />,
);

function HeaderPortal({ children }: { children: ReactNode }) {
  const container = useHeaderPortalContainer();

  if (!container) return null;
  return createPortal(children, container);
}

export default function PlaygroundPage() {
  const [mode, setMode] = useState<"agent" | "builder">(
    isAiPlaygroundEnabled ? "agent" : "builder",
  );
  const [visitedModes, setVisitedModes] = useState({
    agent: isAiPlaygroundEnabled,
    builder: !isAiPlaygroundEnabled,
  });

  const handleModeChange = useCallback((nextMode: "agent" | "builder") => {
    startTransition(() => {
      setMode(nextMode);
      setVisitedModes((current) => ({
        ...current,
        [nextMode]: true,
      }));
    });
  }, []);

  return (
    <>
      {isAiPlaygroundEnabled && (
        <HeaderPortal>
          <div className="bg-muted/70 grid min-w-max grid-cols-2 rounded-lg p-1 text-xs">
            <button
              type="button"
              aria-label="AI Builder"
              onClick={() => handleModeChange("agent")}
              className={cn(
                "rounded-sm px-2 py-1 font-medium whitespace-nowrap transition-colors sm:px-2.5",
                mode === "agent"
                  ? "bg-background text-foreground"
                  : "text-foreground/45 hover:text-foreground/90",
              )}
            >
              AI<span className="hidden sm:inline"> Builder</span>
            </button>
            <button
              type="button"
              aria-label="UI Builder"
              onClick={() => handleModeChange("builder")}
              className={cn(
                "rounded-sm px-2 py-1 font-medium whitespace-nowrap transition-colors sm:px-2.5",
                mode === "builder"
                  ? "bg-background text-foreground"
                  : "text-foreground/45 hover:text-foreground/90",
              )}
            >
              UI<span className="hidden sm:inline"> Builder</span>
            </button>
          </div>
        </HeaderPortal>
      )}

      <main
        {...MAIN_CONTENT_PROPS}
        className="flex h-full min-h-0 w-full flex-col overflow-hidden"
      >
        {XuluxApp && visitedModes.agent && (
          <div
            className={cn(
              "h-full min-h-0 w-full flex-col overflow-hidden",
              mode === "agent" ? "flex" : "hidden",
            )}
            aria-hidden={mode !== "agent"}
          >
            <XuluxApp active={mode === "agent"} />
          </div>
        )}
        {visitedModes.builder && (
          <div
            className={cn(
              "h-full min-h-0 w-full flex-col overflow-hidden",
              mode === "builder" ? "flex" : "hidden",
            )}
            aria-hidden={mode !== "builder"}
          >
            <BuilderPlayground />
          </div>
        )}
      </main>
    </>
  );
}
