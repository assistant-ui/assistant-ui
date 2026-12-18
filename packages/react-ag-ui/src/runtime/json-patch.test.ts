import { describe, expect, it } from "vitest";
import { applyJsonPatch, exceedsJsonPatchCopyLimit } from "./json-patch";

const selfCopies = (count: number): unknown[] => [
  { op: "add", path: "/a", value: [] },
  ...Array.from({ length: count }, () => ({
    op: "copy",
    from: "/a",
    path: "/a/-",
  })),
];

describe("applyJsonPatch", () => {
  it("applies the operations in order to a copy of the document", () => {
    const document = { step: 1, items: ["a"] };

    expect(
      applyJsonPatch(document, [
        { op: "replace", path: "/step", value: 2 },
        { op: "add", path: "/items/-", value: "b" },
        { op: "copy", from: "/items", path: "/copied" },
        { op: "move", from: "/step", path: "/moved" },
      ]),
    ).toEqual({ items: ["a", "b"], copied: ["a", "b"], moved: 2 });
    expect(document).toEqual({ step: 1, items: ["a"] });
  });

  it("returns the value a patch replaces the root with", () => {
    expect(applyJsonPatch({}, [{ op: "replace", path: "", value: null }])).toBe(
      null,
    );
  });

  it("leaves the patch as it was sent when later operations write into an added value", () => {
    const patch = selfCopies(3);
    const sent = structuredClone(patch);

    expect(applyJsonPatch({}, patch)).toEqual({
      a: [[], [[]], [[], [[]]]],
    });
    expect(patch).toEqual(sent);
  });

  it("refuses a patch whose copies double a value past the limit", () => {
    expect(() => applyJsonPatch({}, selfCopies(30))).toThrow(
      "JSON Patch copies past 1000000 characters of JSON",
    );
  });

  it("counts what the document already holds against the limit", () => {
    const document = { a: "x".repeat(600_000) };

    expect(() =>
      applyJsonPatch(document, [{ op: "copy", from: "/a", path: "/b" }]),
    ).toThrow("JSON Patch copies past 1000000 characters of JSON");
    expect(
      applyJsonPatch(document, [{ op: "add", path: "/b", value: document.a }]),
    ).toEqual({ a: document.a, b: document.a });
  });

  it("reports an unresolvable copy source the way fast-json-patch does", () => {
    expect(() =>
      applyJsonPatch({}, [{ op: "copy", from: "/missing/deep", path: "/b" }]),
    ).toThrow(expect.objectContaining({ name: "OPERATION_FROM_UNRESOLVABLE" }));
  });

  it("reports an operation that is not an object", () => {
    expect(() =>
      applyJsonPatch({}, [{ op: "add", path: "/a", value: 1 }, null]),
    ).toThrow(expect.objectContaining({ name: "OPERATION_NOT_AN_OBJECT" }));
  });
});

describe("exceedsJsonPatchCopyLimit", () => {
  it("is true only for a patch refused for what it copies", () => {
    expect(exceedsJsonPatchCopyLimit({}, selfCopies(30))).toBe(true);
    expect(exceedsJsonPatchCopyLimit({}, selfCopies(14))).toBe(false);
    expect(
      exceedsJsonPatchCopyLimit({}, [
        { op: "copy", from: "/missing", path: "/b" },
      ]),
    ).toBe(false);
    expect(
      exceedsJsonPatchCopyLimit({}, [{ op: "add", path: "/a", value: 1 }]),
    ).toBe(false);
    expect(exceedsJsonPatchCopyLimit({}, undefined)).toBe(false);
  });
});
