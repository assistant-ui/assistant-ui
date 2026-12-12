"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  Composer,
  ComposerBar,
  ComposerSend,
  ComposerVoiceButton,
} from "@/components/assistant-ui/elements/composer";
import { useReducedMotion } from "@/hooks/use-reduced-motion";
import { cn } from "@/lib/utils";

/** Milliseconds since the scene started, stopping at `total`; reduced motion starts at the end. */
export function useSceneClock(total: number) {
  const reduced = useReducedMotion();
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const start = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now() - start;
      setElapsed(Math.min(now, total));
      if (now >= total) window.clearInterval(id);
    }, 30);
    return () => window.clearInterval(id);
  }, [reduced, total]);
  return reduced ? total : elapsed;
}

/** How many of `count` items have appeared, one every `step` ms from `from`. */
export const revealed = (
  t: number,
  from: number,
  step: number,
  count: number,
) => Math.max(0, Math.min(count, Math.floor((t - from) / step)));

export const words = (text: string, count: number) =>
  text.split(" ").slice(0, count).join(" ");

export const wordCount = (text: string) => text.split(" ").length;

export type PromptPart =
  | string
  | { name: string; icon: ReactNode; color: string };

/** Milliseconds per typed prompt character. */
export const TYPE_STEP = 32;

export const promptLength = (parts: readonly PromptPart[]) =>
  parts.reduce(
    (sum, part) => sum + (typeof part === "string" ? part.length : 1),
    0,
  );

/**
 * A prompt typed one character at a time; a mention appears whole, with its mark.
 * Each typed run is a span's only child, so React rewrites or removes the span,
 * never a bare text node that page translation has swapped out.
 */
export function TypedPrompt({
  parts,
  shown,
}: {
  parts: readonly PromptPart[];
  shown: number;
}) {
  let left = shown;
  return (
    <>
      {parts.map((part, index) => {
        if (left <= 0) return null;
        if (typeof part === "string") {
          const text = part.slice(0, left);
          left -= part.length;
          return <span key={index}>{text}</span>;
        }
        left -= 1;
        return (
          <span key={index} className="inline-flex items-baseline gap-1">
            <span className="inline-block size-[0.95em] translate-y-[0.14em]">
              {part.icon}
            </span>
            <span style={{ color: part.color }}>{part.name}</span>
          </span>
        );
      })}
    </>
  );
}

export const card =
  "bg-background dark:bg-popover border-foreground/10 border shadow-[0_1px_2px_rgb(0_0_0/0.04),0_24px_48px_-28px_rgb(0_0_0/0.3)]";

/** The Composer element as the scene's front card: the prompt, voice, and send. */
export function PromptCard({
  parts,
  t,
  typeFrom,
  sendAt,
  busyUntil,
  className,
}: {
  parts: readonly PromptPart[];
  t: number;
  typeFrom: number;
  sendAt: number;
  busyUntil: number;
  className?: string;
}) {
  const length = promptLength(parts);
  const shown = revealed(t, typeFrom, TYPE_STEP, length);
  const typing = shown < length;
  return (
    <Composer className={cn("max-w-none", className)}>
      <ComposerBar className="gap-3 p-4 pb-3 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_24px_48px_-28px_rgb(0_0_0/0.35)]">
        <p className="min-h-[3.75rem] text-[14px] leading-[1.55]">
          <TypedPrompt parts={parts} shown={shown} />
          {typing && t >= typeFrom ? (
            <span className="ms-px inline-block h-[1.1em] w-px translate-y-[0.2em] bg-blue-500" />
          ) : null}
        </p>
        <div inert className="flex items-center justify-end gap-1.5">
          <ComposerVoiceButton active={false} />
          <ComposerSend
            streaming={t >= sendAt && t < busyUntil}
            idle={shown === 0}
          />
        </div>
      </ComposerBar>
    </Composer>
  );
}
