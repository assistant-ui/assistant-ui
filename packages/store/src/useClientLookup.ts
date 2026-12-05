import { useMemo } from "react";
import { useResources, withKey, type ResourceElement } from "@assistant-ui/tap";
import type { ClientMethods, InferClientState } from "./types/client";
import { ClientResource } from "./useClientResource";

const getElementKey = (el: ResourceElement<unknown>) => {
  if (el.key === undefined) {
    throw new Error("useClientLookup: Element has no key");
  }
  return el.key;
};

/**
 * Stable, machine-readable identifiers for the two recoverable lookup races.
 *
 * `useClientLookup` can be called with a snapshot that was already replaced
 * (a streaming placeholder row swapping for its persisted counterpart, a child
 * scope unmounting mid-commit, ...). Both failures are transient: the snapshot
 * settles on the next render. Callers are expected to catch them and re-render,
 * but until now the only way to recognise them was to pattern-match the message
 * text — which has silently changed three times (`Index` -> `index`,
 * `Key` -> `key`, plus the `(ignore if recovered)` suffix).
 */
export type LookupErrorCode =
  | "LOOKUP_INDEX_OUT_OF_BOUNDS"
  | "LOOKUP_KEY_NOT_FOUND";

export class StaleLookupError extends Error {
  readonly code: LookupErrorCode;

  constructor(message: string, code: LookupErrorCode) {
    super(message);
    this.name = "StaleLookupError";
    this.code = code;
  }
}

/** Narrowing helper: `true` only for the recoverable lookup races above. */
export const isStaleLookupError = (
  error: unknown,
): error is StaleLookupError => error instanceof StaleLookupError;

export function useClientLookup<TMethods extends ClientMethods>(
  elements: readonly ResourceElement<TMethods>[],
): {
  state: InferClientState<TMethods>[];
  get: (lookup: { index: number } | { key: string }) => TMethods;
} {
  const resources = useResources(
    // Forward each element's bailout deps so an unchanged child is reused.
    elements.map((el) =>
      withKey(getElementKey(el), ClientResource(el), el.deps),
    ),
  );

  const keyToIndex = useMemo(() => {
    return elements.reduce(
      (acc, element, index) => {
        acc[getElementKey(element)] = index;
        return acc;
      },
      Object.create(null) as Record<string, number>,
    );
  }, [elements]);

  const state = useMemo(() => {
    return resources.map((r) => r.state);
  }, [resources]);

  return {
    state,
    get: (lookup: { index: number } | { key: string }) => {
      if ("index" in lookup) {
        if (lookup.index < 0 || lookup.index >= resources.length) {
          throw new StaleLookupError(
            `useClientLookup: index ${lookup.index} out of bounds (length: ${resources.length}) (ignore if recovered)`,
            "LOOKUP_INDEX_OUT_OF_BOUNDS",
          );
        }
        return resources[lookup.index]!.methods;
      }

      const index = keyToIndex[lookup.key];
      if (index === undefined) {
        throw new StaleLookupError(
          `useClientLookup: key "${lookup.key}" not found (ignore if recovered)`,
          "LOOKUP_KEY_NOT_FOUND",
        );
      }
      return resources[index]!.methods;
    },
  };
}
