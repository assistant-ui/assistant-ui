"use client";

import { useEffect, useState } from "react";
import { GenerationLoader } from "@/components/assistant-ui/elements/loading-state";

/** Tool input as it streams: any field, at any depth, may still be missing. */
export type Streaming<T> = T extends readonly (infer U)[]
  ? readonly (Streaming<U> | undefined)[]
  : T extends object
    ? { readonly [K in keyof T]?: Streaming<T[K]> }
    : T;

export const str = (value: unknown): string | undefined =>
  typeof value === "string" ? value : undefined;

export const num = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

export function list<T>(
  value: readonly T[] | undefined,
): readonly NonNullable<T>[] {
  return (value ?? []).filter((item): item is NonNullable<T> => item != null);
}

/** Counts up to `total` one item at a time, so rows arrive in sequence. */
export function useReveal(total: number, stepMs = 110) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (shown >= total) return;
    const timer = setTimeout(() => setShown((count) => count + 1), stepMs);
    return () => clearTimeout(timer);
  }, [shown, total, stepMs]);
  return Math.min(shown, total);
}

export function Pending({ label }: { label: string }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((count) => count + 1), 120);
    return () => clearInterval(timer);
  }, []);
  return <GenerationLoader label={label} tick={tick} className="py-6" />;
}
