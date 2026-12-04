"use client";

import { cn } from "@/lib/utils";
import { type FC, type ReactNode } from "react";

import {
  getBarColor,
  getContextSegments,
  getPercentColor,
  getStrokeColor,
  type TokenUsage,
} from "../utils/context-usage";
import {
  ContextDisplayContext,
  useContextDisplay,
  useContextDisplayState,
} from "../utils/context-display-state";
import { formatTokenCount } from "../utils/tokens";

export type PresetProps = {
  modelContextWindow: number;
  className?: string;
  side?: "top" | "bottom" | "left" | "right";
  usage?: TokenUsage | undefined;
  resetKey?: string | undefined;
};

export type ContextDisplayRootProps = {
  modelContextWindow: number;
  children: ReactNode;
  usage?: TokenUsage | undefined;
  resetKey?: string | undefined;
};

export function ContextDisplayRoot({
  modelContextWindow,
  children,
  usage,
  resetKey,
}: ContextDisplayRootProps) {
  const { contextValue, hasUsage } = useContextDisplayState(
    usage,
    resetKey,
    modelContextWindow,
  );

  if (!hasUsage) return null;

  return (
    <ContextDisplayContext.Provider value={contextValue}>
      {children}
    </ContextDisplayContext.Provider>
  );
}
export function triggerButton({
  className,
  ...props
}: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      data-slot="context-display-trigger"
      className={cn(
        "inline-flex items-center rounded-md transition-colors",
        className,
      )}
      {...props}
    />
  );
}

export type ContentProps = {
  side?: PresetProps["side"];
  className?: string;
};

export function ContextDisplayContent({
  TooltipContent,
  side = "top",
  className,
}: ContentProps & {
  TooltipContent: FC<
    React.PropsWithChildren<ContentProps & { sideOffset: number }>
  >;
}) {
  const { usage, totalTokens, percent, modelContextWindow } =
    useContextDisplay();
  const segments = getContextSegments(usage);

  return (
    <TooltipContent
      side={side}
      sideOffset={8}
      data-slot="context-display-popover"
      className={cn(
        "bg-popover text-popover-foreground block w-56 border p-3 text-left [&_[data-slot=tooltip-arrow]]:hidden",
        className,
      )}
    >
      <div className="text-xs">
        <div className="flex items-baseline justify-between gap-6 whitespace-nowrap">
          <span className={getPercentColor(percent)}>
            {Math.round(percent)}% full
          </span>
          <span className="font-mono tabular-nums">
            {formatTokenCount(Math.min(totalTokens, modelContextWindow))} /{" "}
            {formatTokenCount(modelContextWindow)}
          </span>
        </div>
        <div
          data-slot="context-display-track"
          className="bg-muted inset-ring-border mt-2.5 h-1 overflow-hidden rounded-full inset-ring forced-colors:border"
        >
          <div
            className={cn(
              "h-full w-(--usage-width) rounded-full transition-[width] duration-300 forced-color-adjust-none",
              totalTokens > 0 && "min-w-1",
              getBarColor(percent),
            )}
            style={{ "--usage-width": `${percent}%` } as React.CSSProperties}
          />
        </div>
        {segments.length > 0 && (
          <div className="mt-3 grid gap-1.5">
            {segments.map((segment) => (
              <div
                key={segment.label}
                className="flex items-baseline justify-between gap-6"
              >
                <span className="text-muted-foreground">{segment.label}</span>
                <span className="font-mono tabular-nums">
                  {formatTokenCount(segment.tokens)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </TooltipContent>
  );
}

const RING_SIZE = 18;
const RING_STROKE = 2.5;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function RingVisual() {
  const { percent } = useContextDisplay();

  return (
    <>
      <svg
        aria-hidden="true"
        width={RING_SIZE}
        height={RING_SIZE}
        viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
        className="-rotate-90"
      >
        <circle
          cx={RING_SIZE / 2}
          cy={RING_SIZE / 2}
          r={RING_RADIUS}
          fill="none"
          strokeWidth={RING_STROKE}
          className="stroke-border"
        />
        <circle
          cx={RING_SIZE / 2}
          cy={RING_SIZE / 2}
          r={RING_RADIUS}
          fill="none"
          strokeWidth={RING_STROKE}
          strokeLinecap="round"
          strokeDasharray={RING_CIRCUMFERENCE}
          strokeDashoffset={
            RING_CIRCUMFERENCE - (percent / 100) * RING_CIRCUMFERENCE
          }
          className={cn(
            "transition-[stroke-dashoffset,stroke] duration-300",
            getStrokeColor(percent),
          )}
        />
      </svg>
      <span className="font-mono tabular-nums">{Math.round(percent)}%</span>
    </>
  );
}

function BarVisual() {
  const { percent, totalTokens } = useContextDisplay();

  return (
    <div className="flex items-center gap-2">
      <div
        data-slot="context-display-track"
        className="bg-muted inset-ring-border h-1.5 w-16 overflow-hidden rounded-full inset-ring forced-colors:border"
      >
        <div
          className={cn(
            "h-full rounded-full transition-all duration-300 forced-color-adjust-none",
            getBarColor(percent),
          )}
          style={{ width: `${percent}%` }}
        />
      </div>
      <span className="text-muted-foreground text-[10px] tabular-nums">
        {formatTokenCount(totalTokens)} ({Math.round(percent)}%)
      </span>
    </div>
  );
}

function TextVisual() {
  const { totalTokens, modelContextWindow } = useContextDisplay();

  return (
    <>
      {formatTokenCount(totalTokens)} / {formatTokenCount(modelContextWindow)}
    </>
  );
}

const presets = {
  ring: {
    Visual: RingVisual,
    className:
      "text-muted-foreground hover:text-foreground gap-1.5 px-1.5 py-1 text-xs",
  },
  bar: { Visual: BarVisual, className: "px-2 py-1" },
  text: {
    Visual: TextVisual,
    className:
      "text-muted-foreground hover:bg-accent hover:text-accent-foreground px-2 py-1 font-mono text-xs tabular-nums",
  },
};

type PresetParts = {
  Root: FC<ContextDisplayRootProps>;
  Trigger: FC<React.ComponentProps<"button">>;
  Content: FC<ContentProps>;
};

export function ContextDisplayPreset({
  parts: { Root, Trigger, Content },
  variant,
  modelContextWindow,
  usage,
  resetKey,
  side,
  className,
}: PresetProps & { parts: PresetParts; variant: keyof typeof presets }) {
  const preset = presets[variant];
  return (
    <Root
      modelContextWindow={modelContextWindow}
      usage={usage}
      resetKey={resetKey}
    >
      <Trigger
        aria-label="Context usage"
        className={cn(preset.className, className)}
      >
        <preset.Visual />
      </Trigger>
      <Content side={side} />
    </Root>
  );
}
