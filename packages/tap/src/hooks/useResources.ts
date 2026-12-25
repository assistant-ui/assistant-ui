import type {
  ExtractResourceReturnType,
  ResourceElement,
  ResourceFiber,
} from "../core/types";
import {
  discardWipRender,
  unmountResourceFibers,
  renderResourceFiber,
  commitResourceFiber,
} from "../core/ResourceFiber";
import {
  bubbleContextDeps,
  hasChangedContexts,
  hasContextDepsChanged,
} from "../core/context";
import { peekResourceFiber } from "../core/helpers/execution-context";
import {
  useHostLifecycle,
  useResourceFiberHost,
} from "./utils/useResourceFiberHostUtils";
import { useEffect, useState } from "react";
import { useRenderMemo } from "./utils/useRenderMemo";
import { depsShallowEqual } from "./utils/depsShallowEqual";

// What this render decided for a child, applied in the commit phase.
//   { ... }   render to commit; `remount` set when the hook changed
//   "skip"    bailed out; keep the committed result
//   "delete"  removed from the list; unmount
type Pending =
  | {
      value: any;
      deps: readonly unknown[] | undefined;
      element: ResourceElement<any>;
      remount?: ResourceFiber<unknown>;
    }
  | "skip"
  | "delete";

type FiberState = {
  fiber: ResourceFiber<unknown>;
  next: Pending;
  // Set when this child (or a descendant) dispatches, cleared on commit.
  isDirty: boolean;
  // Last committed deps + value, used to decide and serve a bailout.
  committedDeps: readonly unknown[] | undefined;
  committedElement: ResourceElement<any> | undefined;
  committedValue: unknown;
};

// Looked up by key (not captured) so it survives fiber replacement on remount.
const markChildDirty = (
  fibers: Map<string | number, FiberState>,
  key: string | number,
) => {
  const state = fibers.get(key);
  if (state) state.isDirty = true;
};

const createMarkChildDirtyCallback =
  (fibers: Map<string | number, FiberState>, key: string | number) => () =>
    markChildDirty(fibers, key);

const canReuse = (state: FiberState, element: ResourceElement<any>) =>
  !state.isDirty &&
  !hasContextDepsChanged(state.fiber) &&
  (state.committedElement === element ||
    (element.deps !== undefined &&
      state.committedDeps !== undefined &&
      depsShallowEqual(state.committedDeps, element.deps)));

const hasAnyChildContextDepsChanged = (
  fibers: Map<string | number, FiberState>,
) => {
  if (!hasChangedContexts()) return false;

  for (const { fiber } of fibers.values()) {
    if (hasContextDepsChanged(fiber)) return true;
  }

  return false;
};

export function useResources<E extends ResourceElement<any>>(
  elements: readonly E[],
): ExtractResourceReturnType<E>[] {
  const [fibers] = useState(() => new Map<string | number, FiberState>());

  // Process each element

  const { version, createFiber } = useResourceFiberHost();
  const isRefreshing = peekResourceFiber()?.isRefreshing ?? false;
  const hasAnyContextDepsChanged = hasAnyChildContextDepsChanged(fibers);

  let releases = false;
  const val = useRenderMemo(
    () => {
      void version;

      const seenKeys = new Set<string | number>();
      const values: any[] = [];
      let newCount = 0;

      for (let i = 0; i < elements.length; i++) {
        const element = elements[i]!;

        const elementKey = element.key;
        if (elementKey === undefined) {
          throw new Error(
            `useResources did not provide a key for array at index ${i}`,
          );
        }

        if (seenKeys.has(elementKey))
          throw new Error(`Duplicate key ${elementKey} in useResources`);
        seenKeys.add(elementKey);

        let state = fibers.get(elementKey);
        if (!state) {
          const fiber = createFiber(
            element.hook,
            element.key,
            createMarkChildDirtyCallback(fibers, elementKey),
          );
          const value = renderResourceFiber(fiber, element.args);
          state = {
            fiber,
            next: { value: value, deps: element.deps, element },
            isDirty: false,
            committedDeps: undefined,
            committedElement: undefined,
            committedValue: undefined,
          };
          newCount++;
          fibers.set(elementKey, state);
        } else if (state.fiber.hook !== element.hook) {
          const fiber = createFiber(
            element.hook,
            element.key,
            createMarkChildDirtyCallback(fibers, elementKey),
          );
          const value = renderResourceFiber(fiber, element.args);
          state.next = {
            value: value,
            deps: element.deps,
            element,
            remount: fiber,
          };
          releases = true;
        } else if (!isRefreshing && canReuse(state, element)) {
          if (typeof state.next === "object") {
            discardWipRender(state.fiber);
          }
          if (state.fiber.contextDeps) {
            bubbleContextDeps(state.fiber, state.fiber.contextDeps);
          }
          state.next = "skip";
        } else {
          const value = renderResourceFiber(state.fiber, element.args);
          state.next = { value: value, deps: element.deps, element };
        }

        values.push(
          typeof state.next === "object"
            ? state.next.value
            : state.committedValue,
        );
      }

      // Clean up removed fibers (only if there might be stale ones)
      if (fibers.size > values.length - newCount) {
        for (const key of fibers.keys()) {
          if (!seenKeys.has(key)) {
            fibers.get(key)!.next = "delete";
            releases = true;
          }
        }
      }

      return values;
    },
    [elements, fibers, createFiber, version],
    isRefreshing || hasAnyContextDepsChanged,
  );

  useHostLifecycle(fibers);

  useEffect(() => {
    void val; // as a performance optimization, we only run if the results have changed

    if (releases) {
      const released: ResourceFiber<unknown>[] = [];
      for (const [key, state] of fibers.entries()) {
        const next = state.next;
        if (next === "delete") {
          released.push(state.fiber);
          fibers.delete(key);
        } else if (next !== "skip" && next.remount) {
          released.push(state.fiber);
          state.fiber = next.remount;
        }
      }
      for (const fiber of released) fiber.isReleased = true;
      unmountResourceFibers(released);
    }

    for (const state of fibers.values()) {
      const next = state.next;
      if (next === "skip") {
        // Bailed this render: nothing to commit, keep committed deps/value.
        if (!state.fiber.isNeverMounted && !state.fiber.isMounted) {
          commitResourceFiber(state.fiber);
        }
      } else if (next !== "delete") {
        commitResourceFiber(state.fiber);
        state.committedDeps = next.deps;
        state.committedElement = next.element;
        state.committedValue = next.value;
        state.isDirty = false;
        state.next = "skip";
      }
    }
  }, [val, fibers, releases]);

  return isRefreshing ? val.slice() : val;
}
