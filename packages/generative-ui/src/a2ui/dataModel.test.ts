import { describe, expect, it } from "vitest";
import { reconcileDataModel, resolvePath, resolvePointer } from "./dataModel";

describe("resolvePath", () => {
  it("distinguishes an empty property name from the root", () => {
    const source = { "": { value: "empty key" }, value: "root" };
    expect(resolvePath(source, [])).toBe(source);
    expect(resolvePath(source, ["", "value"])).toBe("empty key");
  });

  it("reads array entries without exposing inherited properties", () => {
    const source = { items: [{ value: "first" }] };
    expect(resolvePath(source, ["items", "0", "value"])).toBe("first");
    expect(resolvePath(source, ["items", "01"])).toBeUndefined();
    expect(resolvePath(source, ["toString"])).toBeUndefined();
  });
});

describe("resolvePointer", () => {
  it("keeps the scope-relative root and escaped-key behavior", () => {
    const source = { "a/b~c": "value" };
    expect(resolvePointer(source, "")).toBe(source);
    expect(resolvePointer(source, "/")).toBe(source);
    expect(resolvePointer(source, "/a~1b~0c")).toBe("value");
  });
});

describe("reconcileDataModel", () => {
  const nested = (depth: number, leaf: unknown) => {
    let value = leaf;
    for (let level = 0; level < depth; level++) value = [value];
    return value;
  };

  it("keeps a local edit while the agent resends the same value", () => {
    const result = reconcileDataModel(
      { name: ["Ada"], other: { a: 1 } },
      { name: ["Ada"], other: { a: 2 } },
      { name: "Grace", other: "edited" },
      new Set(["/name", "/other"]),
    );
    expect(result.value).toEqual({ name: "Grace", other: { a: 2 } });
    expect([...result.editedPaths]).toEqual(["/name"]);
  });

  it("compares values nested deeper than the call stack allows", () => {
    const edited = new Set(["/name"]);
    const local = { name: "Grace" };
    const same = reconcileDataModel(
      { name: nested(100_000, "Ada") },
      { name: nested(100_000, "Ada") },
      local,
      edited,
    );
    expect(same.value).toEqual(local);
    expect([...same.editedPaths]).toEqual(["/name"]);

    const incoming = { name: nested(100_000, "Bob") };
    const changed = reconcileDataModel(
      { name: nested(100_000, "Ada") },
      incoming,
      local,
      edited,
    );
    expect(changed.value).toBe(incoming);
    expect(changed.editedPaths.size).toBe(0);
  });
});
