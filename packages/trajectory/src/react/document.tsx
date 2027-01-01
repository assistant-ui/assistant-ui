"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
} from "react";
import type { StepNode, SubagentNode, TrajectoryNode } from "../tree/nodes.ts";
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

type Run = TrajectoryNode | SubagentNode;
type StepPart = StepNode["children"][number];

const partsOf = (run: Run): StepPart[] =>
  run.children.flatMap((node) =>
    node.type === "step" ? node.children : partsOf(node),
  );

const withParts = <T extends Run>(
  run: T,
  of: (part: StepPart) => StepPart,
): T => ({
  ...run,
  children: run.children.map((node) =>
    node.type === "step"
      ? { ...node, children: node.children.map(of) }
      : withParts(node, of),
  ),
});

/**
 * A document's tree, its code colored once the highlighter has read it. A
 * part that is as it was in the document before keeps its node, so a run that
 * grows is colored and drawn only where it is new.
 */
function useColoredTree(
  loaded: Converter | undefined,
  document: TrajectoryDocument,
): TrajectoryNode | undefined {
  const plain = useMemo(() => {
    const tree = loaded?.toTree(document);
    const keys = new Map<StepPart, string>();
    for (const part of tree ? partsOf(tree) : [])
      keys.set(part, JSON.stringify(part));
    return { tree, keys };
  }, [loaded, document]);
  const [colored, setColored] = useState<ReadonlyMap<string, StepPart>>(
    () => new Map(),
  );
  const held = useRef<ReadonlySet<string>>(new Set());
  const asked = useRef<ReadonlySet<string>>(new Set());
  useEffect(() => {
    if (!loaded) return;
    const before = asked.current;
    const now = new Set(plain.keys.values());
    held.current = asked.current = now;
    const keep = (
      was: ReadonlyMap<string, StepPart>,
      more: readonly (readonly [string, StepPart])[] = [],
    ) => {
      const all = [...was, ...more].filter(([key]) => held.current.has(key));
      return more.length === 0 && all.length === was.size ? was : new Map(all);
    };
    setColored((was) => keep(was));
    const fresh = new Map<string, StepPart>();
    for (const [part, key] of plain.keys)
      if (!before.has(key)) fresh.set(key, part);
    if (fresh.size === 0) return;
    // Finished for a later document too: one that grows faster than it is colored would never get its colors.
    loaded.highlight(structuredClone([...fresh.values()])).then(
      (parts) =>
        setColored((was) =>
          keep(
            was,
            [...fresh.keys()].map((key, i) => [key, parts[i]!] as const),
          ),
        ),
      (error: unknown) => {
        console.error("[trajectory-transcript] highlighting failed", error);
        // The next document asks for them again.
        asked.current = new Set(
          [...asked.current].filter((key) => !fresh.has(key)),
        );
      },
    );
  }, [loaded, plain]);
  return useMemo(
    () =>
      plain.tree &&
      withParts(
        plain.tree,
        (part) => colored.get(plain.keys.get(part)!) ?? part,
      ),
    [plain, colored],
  );
}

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
  const tree = useColoredTree(loaded, document);
  if (!loaded) {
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
      tree={tree}
      className={className}
      {...(onFallback && { onFallback })}
      {...props}
    />
  );
}

interface Converter {
  toTree: (document: TrajectoryDocument) => TrajectoryNode | undefined;
  highlight: <T>(tree: T) => Promise<T>;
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
