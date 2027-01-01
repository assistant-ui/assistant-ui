"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import type { Node } from "unist";
import { indexesOf, type TreeStore } from "./store.ts";

/**
 * The node at `path` (child indexes from the root joined by dots, `""` for
 * the root), redrawing when its own fields or its list of children change.
 *
 * Experimental: any release can change it.
 */
export function useTreeNode<N extends Node = Node>(
  store: TreeStore,
  path = "",
): N | undefined {
  const indexes = useMemo(() => indexesOf(path), [path]);
  const subscribe = useCallback(
    (listener: () => void) => store.subscribe(indexes, listener),
    [store, indexes],
  );
  const read = () => store.nodeAt(indexes) as N | undefined;
  return useSyncExternalStore(subscribe, read, read);
}
