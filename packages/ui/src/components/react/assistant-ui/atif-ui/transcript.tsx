"use client";

import { useEffect, useMemo, useState, type ComponentProps } from "react";
import { cn } from "@/lib/utils";
import type { AtifTrajectoriesDocument } from "./atif";
import type { AtastRoot } from "./atast";
import { AtastTranscript, type AtifFallback } from "./atast-transcript";

export { AtastTranscript };
export type { AtifFallback };
export {
  BAKEOFF_NAMESPACE,
  MESSAGE_NAMESPACE,
  type BakeoffCommand,
  type MessageVia,
} from "./atif";

interface Converter {
  fromAtif: (document: AtifTrajectoriesDocument) => AtastRoot;
  highlightAtast: (view: AtastRoot) => Promise<AtastRoot>;
}

let converter: Converter | undefined;
let loading: Promise<Converter> | undefined;

/**
 * Loads what AtifTranscript converts a document with (from-atif.ts, and the
 * highlighter), which it otherwise loads on its first draw: once it has, a
 * transcript draws in the same render.
 */
export function preloadAtifTranscript(): Promise<void> {
  loading ??= Promise.all([import("./from-atif"), import("./highlight")]).then(
    ([{ fromAtif }, { highlightAtast }]) =>
      (converter = { fromAtif, highlightAtast }),
  );
  loading.catch(() => {
    loading = undefined;
  });
  return loading.then(() => undefined);
}

/**
 * A recorded run as a chat, from its ATIF document: AtastTranscript over
 * fromAtif's tree, converted here in the browser. The converter (cmdfold, a
 * markdown parser and Shiki) loads on first use; its code is colored once the
 * highlighter has read it. A page whose server sends atast already draws
 * AtastTranscript (atast-transcript.tsx) and loads none of it.
 */
export function AtifTranscript({
  document,
  className,
  onFallback,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  document: AtifTrajectoriesDocument;
  /** Hears each step drawn with a generic view (AtifFallback), once per kind and name per transcript. */
  onFallback?: (fallback: AtifFallback) => void;
}) {
  const [loaded, setLoaded] = useState(converter);
  useEffect(() => {
    if (loaded) return;
    let active = true;
    preloadAtifTranscript().then(
      () => active && setLoaded(converter),
      (error: unknown) =>
        console.error("[atif-transcript] the converter failed to load", error),
    );
    return () => {
      active = false;
    };
  }, [loaded]);
  const plain = useMemo(() => loaded?.fromAtif(document), [loaded, document]);
  const [colored, setColored] = useState<{
    from: AtastRoot;
    view: AtastRoot;
  }>();
  useEffect(() => {
    if (!loaded || !plain) return;
    let active = true;
    loaded.highlightAtast(structuredClone(plain)).then(
      (view) => active && setColored({ from: plain, view }),
      (error: unknown) =>
        console.error("[atif-transcript] highlighting failed", error),
    );
    return () => {
      active = false;
    };
  }, [loaded, plain]);
  const view = colored?.from === plain ? colored?.view : plain;
  if (!view) {
    return (
      <div
        data-slot="atif-transcript"
        className={cn("min-h-0 overflow-y-auto", className)}
        {...props}
      />
    );
  }
  return (
    <AtastTranscript
      view={view}
      className={className}
      {...(onFallback && { onFallback })}
      {...props}
    />
  );
}
