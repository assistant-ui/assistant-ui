// @vitest-environment jsdom
//
// Tests for the stable error identity of useClientLookup's two recoverable races.
//
// WHY THIS EXISTS
// ---------------
// Downstream consumers catch these errors to self-heal (re-render the boundary).
// Before this change the only handle was the message string, which upstream has
// rewritten three times already:
//
//   0.2.x  ->  "useClientLookup: Index 6 out of bounds (length: 2)"
//   main   ->  "useClientLookup: index 6 out of bounds (length: 2) (ignore if recovered)"
//   0.2.x  ->  "useClientLookup: Key \"x\" not found"
//   main   ->  "useClientLookup: key \"x\" not found (ignore if recovered)"
//
// A consumer that matched /out of bounds/ kept working; one that matched
// /Key "..." not found/ broke on the casing change; one that matched
// /: Key "..." not found/ broke on the leading colon. Every such break is
// silent — the boundary stops self-healing and the whole pane blanks.
// The assertions below pin the classification to `instanceof` + `code`, and
// additionally pin the message text so the human-readable part stays stable.

import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { resource, withKey } from "@assistant-ui/tap";
import {
  StaleLookupError,
  isStaleLookupError,
  useClientLookup,
} from "../useClientLookup";

const makeElement = (key: string) =>
  withKey(
    key,
    // resource() is a factory: calling it yields the ResourceElement that
    // useClientLookup consumes. Passing the factory itself fails typecheck.
    resource(() => ({ getState: () => ({ key }) }))(),
    [],
  );

const setup = () =>
  renderHook(() => useClientLookup([makeElement("a"), makeElement("b")]));

describe("useClientLookup stale lookups", () => {
  // TEST CONDITION: the caller still holds the key of a row that was replaced
  // in the latest snapshot. This is the dominant production shape (a streaming
  // placeholder id swapping for the persisted id on the same tick).
  it("throws StaleLookupError with LOOKUP_KEY_NOT_FOUND for a missing key", () => {
    const { result } = setup();

    let caught: unknown;
    try {
      result.current.get({ key: "assistant-stream-1700000000000-42" });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(StaleLookupError);
    expect(isStaleLookupError(caught)).toBe(true);
    expect((caught as StaleLookupError).code).toBe("LOOKUP_KEY_NOT_FOUND");
    // Human-readable text stays byte-identical to before the change.
    expect((caught as Error).message).toBe(
      'useClientLookup: key "assistant-stream-1700000000000-42" not found (ignore if recovered)',
    );
  });

  // TEST CONDITION: the caller holds an index past the end of a shrunken array
  // (the tail row was removed while its subscriber was still queued).
  it("throws StaleLookupError with LOOKUP_INDEX_OUT_OF_BOUNDS for a bad index", () => {
    const { result } = setup();

    let caught: unknown;
    try {
      result.current.get({ index: 6 });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(StaleLookupError);
    expect((caught as StaleLookupError).code).toBe(
      "LOOKUP_INDEX_OUT_OF_BOUNDS",
    );
    expect((caught as Error).message).toBe(
      "useClientLookup: index 6 out of bounds (length: 2) (ignore if recovered)",
    );
  });

  // TEST CONDITION: happy paths must not start throwing just because the error
  // path gained a subtype.
  it("resolves a live key and a live index without throwing", () => {
    const { result } = setup();

    expect(result.current.get({ key: "b" })).toBeDefined();
    expect(result.current.get({ index: 0 })).toBeDefined();
  });

  // TEST CONDITION: the predicate must not over-match ordinary errors, so a
  // caller can safely use `if (isStaleLookupError(e)) recover(); throw e;`.
  it("does not classify a plain Error as a stale lookup", () => {
    expect(isStaleLookupError(new Error("boom"))).toBe(false);
    expect(isStaleLookupError(undefined)).toBe(false);
    expect(isStaleLookupError({ code: "LOOKUP_KEY_NOT_FOUND" })).toBe(false);
  });
});
