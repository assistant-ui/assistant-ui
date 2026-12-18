import { describe, expect, it } from "vitest";
import {
  hasFieldReference,
  resolveFieldReferences,
  withoutFieldReferences,
} from "./fieldReferences";
import * as rootEntry from "./index";
import * as reactEntry from "./react";

describe("field references", () => {
  it("stop at the same depth when finding and resolving references", () => {
    const nest = (levels: number, leaf: unknown): unknown =>
      levels === 0 ? leaf : { a: nest(levels - 1, leaf) };
    const reference = { $field: "note" };
    const fields = { note: "hi" };

    expect(hasFieldReference(nest(64, reference))).toBe(true);
    expect(resolveFieldReferences(nest(64, reference), fields)).toEqual(
      nest(64, "hi"),
    );
    expect(hasFieldReference(nest(65, reference))).toBe(false);
    expect(resolveFieldReferences(nest(65, reference), fields)).toEqual(
      nest(65, reference),
    );
  });

  it("are exported from the root and React entries", () => {
    for (const entry of [rootEntry, reactEntry]) {
      expect(entry.resolveFieldReferences).toBe(resolveFieldReferences);
      expect(entry.hasFieldReference).toBe(hasFieldReference);
    }
  });

  it("resolve from own fields only and drop what does not resolve", () => {
    const fields = Object.assign(Object.create({ inherited: "no" }), {
      note: "hi",
      empty: undefined,
    }) as Record<string, unknown>;

    expect(
      resolveFieldReferences(
        {
          note: { $field: "note" },
          list: [
            { $field: "note" },
            { $field: "empty" },
            { $field: "inherited" },
          ],
          literal: { $field: "note", other: 1 },
        },
        fields,
      ),
    ).toEqual({
      note: "hi",
      list: ["hi"],
      literal: { $field: "note", other: 1 },
    });
  });

  it("fall back to the reference's own fallback, and read only $field and fallback as a reference", () => {
    expect(
      resolveFieldReferences(
        {
          filled: { $field: "note", fallback: "old" },
          missing: { $field: "gone", fallback: "kept" },
          empty: { $field: "gone" },
          list: [{ $field: "gone", fallback: 0 }],
          data: { $field: "note", fallback: "old", extra: true },
        },
        { note: "new" },
      ),
    ).toEqual({
      filled: "new",
      missing: "kept",
      list: [0],
      data: { $field: "note", fallback: "old", extra: true },
    });
  });

  it("are taken out of data, which is otherwise kept as it is", () => {
    const plain = { order: { _field: "note" }, list: [{ $field: 1 }] };
    expect(withoutFieldReferences(plain)).toBe(plain);

    const data = {
      order: { $field: "note" },
      list: [{ $field: "note", fallback: { $field: "other" } }],
      literal: { $field: "note", other: 1 },
    };
    const stripped = withoutFieldReferences(data);
    expect(stripped).toEqual({
      order: {},
      list: [{ fallback: {} }],
      literal: { $field: "note", other: 1 },
    });
    expect(hasFieldReference(stripped)).toBe(false);
    expect(
      resolveFieldReferences(stripped, { note: "typed", other: "typed" }),
    ).toEqual(stripped);
    expect(data.order).toEqual({ $field: "note" });
  });

  it("are found and taken out of an object that a value holds at two levels", () => {
    const nest = (levels: number, leaf: unknown): unknown =>
      levels === 0 ? leaf : { a: nest(levels - 1, leaf) };
    const shared = nest(62, { $field: "note" });
    const data = { deep: { a: { a: shared } }, shallow: shared };

    expect(hasFieldReference(data)).toBe(true);
    const stripped = withoutFieldReferences(data);
    expect(stripped).toEqual({
      deep: { a: { a: shared } },
      shallow: nest(62, {}),
    });
    expect(resolveFieldReferences(stripped, { note: "typed" })).toEqual(
      stripped,
    );
  });

  it("terminate on a cyclic value and keep the cycle", () => {
    const cyclic: Record<string, unknown> = { note: { $field: "note" } };
    cyclic["self"] = cyclic;
    const acyclic: Record<string, unknown> = { a: 1 };
    acyclic["self"] = { back: [acyclic] };

    expect(hasFieldReference(cyclic)).toBe(true);
    expect(hasFieldReference(acyclic)).toBe(false);
    const resolved = resolveFieldReferences(cyclic, { note: "hi" }) as Record<
      string,
      unknown
    >;
    expect(resolved["note"]).toBe("hi");
    expect(resolved["self"]).toBe(cyclic);
  });
});
