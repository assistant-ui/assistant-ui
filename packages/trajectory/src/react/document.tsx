"use client";

import { useEffect, useMemo, useState, type ComponentProps } from "react";
import type { TrajectoryNode } from "../tree/nodes.ts";
import type { TrajectoryDocument } from "../types.ts";
import { cn } from "./content.tsx";
import {
  TrajectoryTreeTranscript,
  type TrajectoryFallback,
} from "./transcript.tsx";

type TranscriptProps = Omit<ComponentProps<"div">, "children"> & {
  /** Hears each step drawn with a generic view (TrajectoryFallback), once per kind and name per transcript. */
  onFallback?: (fallback: TrajectoryFallback) => void;
} & (
    | {
        /** A tree toTree made (`@assistant-ui/trajectory/tree`), highlighted where it was made. */
        tree: TrajectoryNode | undefined;
        document?: never;
      }
    | {
        /** A trajectory document, converted here: the converter and highlighter load on first use. */
        document: TrajectoryDocument;
        tree?: never;
      }
  );

/**
 * A recorded run as a chat: the person's prompt, then the agent's turn as a
 * timeline of icons beside one text column (what it said, what it thought,
 * and each tool call), closed by the run's totals. A click on a call opens
 * what came back in a popover under it.
 *
 * It draws a tree (toTree's, made on a server) and decides nothing of its
 * own. Given a document instead, it loads the converter and highlighter
 * (`@assistant-ui/trajectory/tree`) on first use, draws the converted tree,
 * then its code colored once the highlighter has read it.
 */
export function TrajectoryTranscript(props: TranscriptProps) {
  if (props.document === undefined) {
    const { tree, document: _document, ...rest } = props;
    return <TrajectoryTreeTranscript tree={tree} {...rest} />;
  }
  const { document, tree: _tree, ...rest } = props;
  return <DocumentTranscript document={document} {...rest} />;
}

type RestProps = Omit<ComponentProps<"div">, "children"> & {
  onFallback?: (fallback: TrajectoryFallback) => void;
};

function DocumentTranscript({
  document,
  className,
  onFallback,
  ...props
}: RestProps & { document: TrajectoryDocument }) {
  const [loaded, setLoaded] = useState(converter);
  useEffect(() => {
    if (loaded) return;
    let active = true;
    preloadTrajectoryTranscript().then(
      () => active && setLoaded(converter),
      (error: unknown) =>
        console.error(
          "[trajectory-transcript] the converter failed to load",
          error,
        ),
    );
    return () => {
      active = false;
    };
  }, [loaded]);
  const plainTree = useMemo(
    () => (loaded ? { tree: loaded.toTree(document) } : undefined),
    [loaded, document],
  );
  const [colored, setColored] = useState<{
    from: typeof plainTree;
    tree: TrajectoryNode | undefined;
  }>();
  useEffect(() => {
    if (!loaded || !plainTree?.tree) return;
    let active = true;
    loaded.highlight(structuredClone(plainTree.tree)).then(
      (tree) => active && setColored({ from: plainTree, tree }),
      (error: unknown) =>
        console.error("[trajectory-transcript] highlighting failed", error),
    );
    return () => {
      active = false;
    };
  }, [loaded, plainTree]);
  if (!plainTree) {
    return (
      <div
        data-slot="trajectory-transcript"
        className={cn("min-h-0 overflow-y-auto", className)}
        {...props}
      />
    );
  }
  return (
    <TrajectoryTreeTranscript
      tree={colored?.from === plainTree ? colored.tree : plainTree.tree}
      className={className}
      {...(onFallback && { onFallback })}
      {...props}
    />
  );
}

interface Converter {
  toTree: (document: TrajectoryDocument) => TrajectoryNode | undefined;
  highlight: (tree: TrajectoryNode) => Promise<TrajectoryNode>;
}

let converter: Converter | undefined;
let loading: Promise<Converter> | undefined;

/**
 * Loads what TrajectoryTranscript converts a document with (the converter
 * and the highlighter), which it otherwise loads on its first draw: once it
 * has, a transcript draws in the same render.
 */
export function preloadTrajectoryTranscript(): Promise<void> {
  loading ??= import("../tree.ts").then(
    ({ toTree, highlight }) => (converter = { toTree, highlight }),
  );
  loading.catch(() => {
    loading = undefined;
  });
  return loading.then(() => undefined);
}
