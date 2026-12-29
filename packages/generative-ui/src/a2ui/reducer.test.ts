import { describe, expect, it } from "vitest";
import { applyA2uiOperations } from "./reducer";
import type { A2uiState, A2uiSurfaceState } from "./types";

describe("applyA2uiOperations", () => {
  it("applies create, component upsert, data model update, and delete operations without mutating prior state", () => {
    const initial: A2uiState = new Map();
    const created = applyA2uiOperations(initial, [
      {
        version: "v0.9",
        createSurface: { surfaceId: "main", catalogId: "default" },
      },
      {
        version: "v0.9",
        updateComponents: {
          surfaceId: "main",
          components: [
            { id: "root", component: "Text", text: "first" },
            { id: "root", component: "Text", text: "second" },
          ],
        },
      },
      {
        version: "v0.9",
        updateDataModel: {
          surfaceId: "main",
          path: "/profile/name",
          contents: "Ada",
          value: "ignored",
          data: "ignored",
        },
      },
    ]);

    expect(initial.size).toBe(0);
    expect(created.warnings).toEqual([]);
    expect(created.state.get("main")).toMatchObject({
      catalogId: "default",
      dataModel: { profile: { name: "Ada" } },
    });
    expect(created.state.get("main")?.components.get("root")).toEqual({
      id: "root",
      component: "Text",
      text: "second",
    });

    const removed = applyA2uiOperations(created.state, [
      {
        version: "v1.0",
        deleteSurface: { surfaceId: "main" },
      },
    ]);

    expect(removed.warnings).toEqual([]);
    expect(removed.state.has("main")).toBe(false);
    expect(created.state.has("main")).toBe(true);
  });

  it("accepts v1.0 inline components and data model as initial state", () => {
    const result = applyA2uiOperations(new Map(), [
      {
        version: "v1.0",
        createSurface: {
          surfaceId: "inline",
          catalogId: "basic",
          surfaceProperties: { ignored: true },
          sendDataModel: true,
          components: [
            { id: "root", component: "Text", text: { path: "/message" } },
          ],
          dataModel: { message: "hello" },
        },
      },
    ]);

    expect(result.warnings).toEqual([]);
    expect(result.state.get("inline")).toMatchObject({
      catalogId: "basic",
      dataModel: { message: "hello" },
    });
    expect(result.state.get("inline")?.components.get("root")).toEqual({
      id: "root",
      component: "Text",
      text: { path: "/message" },
    });
  });

  it("applies A2UI 1.0 operations that carry the bare 1.0 version", () => {
    const result = applyA2uiOperations(new Map(), [
      {
        version: "1.0",
        createSurface: {
          surfaceId: "bare",
          catalogId: "basic",
          components: [
            { id: "root", component: "Text", text: { path: "/message" } },
          ],
          dataModel: { message: "hello", stale: true },
        },
      },
      {
        version: "1.0",
        updateDataModel: { surfaceId: "bare", path: "/stale", value: null },
      },
    ]);

    expect(result.warnings).toEqual([]);
    expect(result.state.get("bare")?.catalogId).toBe("basic");
    expect(result.state.get("bare")?.dataModel).toEqual({ message: "hello" });
    expect(result.state.get("bare")?.components.get("root")).toEqual({
      id: "root",
      component: "Text",
      text: { path: "/message" },
    });
  });

  it("keeps a v1.0 catalog id from surface properties", () => {
    const result = applyA2uiOperations(new Map(), [
      {
        version: "v1.0",
        createSurface: {
          surfaceId: "properties",
          surfaceProperties: { catalogId: "basic" },
        },
      },
    ]);

    expect(result.warnings).toEqual([]);
    expect(result.state.get("properties")?.catalogId).toBe("basic");
  });

  it("applies v0.9.1 operations the way v0.9 does", () => {
    const result = applyA2uiOperations(new Map(), [
      {
        version: "v0.9.1",
        createSurface: { surfaceId: "main", catalogId: "basic" },
      },
      {
        version: "v0.9.1",
        updateComponents: {
          surfaceId: "main",
          components: [{ id: "root", component: "Text", text: "hello" }],
        },
      },
      {
        version: "v0.9.1",
        updateDataModel: {
          surfaceId: "main",
          path: "/profile/name",
          value: "Ada",
        },
      },
    ]);

    expect(result.warnings).toEqual([]);
    expect(result.state.get("main")).toMatchObject({
      catalogId: "basic",
      dataModel: { profile: { name: "Ada" } },
    });
    expect(result.state.get("main")?.components.get("root")).toEqual({
      id: "root",
      component: "Text",
      text: "hello",
    });
  });

  it.each(["10001", "4294967294"])(
    "rejects array pointer index %s beyond the auto-vivification limit",
    (index) => {
      const dataModel = { items: [] };
      const state: A2uiState = new Map([
        ["main", { components: new Map(), dataModel }],
      ]);

      const result = applyA2uiOperations(state, [
        {
          version: "v1.0",
          updateDataModel: {
            surfaceId: "main",
            path: `/items/${index}`,
            value: "unsafe",
          },
        },
      ]);

      expect(result.warnings).toEqual([
        "Operation at index 0 has an invalid JSON Pointer path.",
      ]);
      expect(result.state.get("main")?.dataModel).toBe(dataModel);
      expect(dataModel.items).toHaveLength(0);
    },
  );

  it("allows bounded expansion, existing large indices, and appends", () => {
    const items = new Array<string | undefined>(10_002);
    items[10_001] = "existing";
    const state: A2uiState = new Map([
      ["main", { components: new Map(), dataModel: { bounded: [], items } }],
    ]);

    const result = applyA2uiOperations(state, [
      {
        version: "v1.0",
        updateDataModel: {
          surfaceId: "main",
          path: "/bounded/10000",
          value: "limit",
        },
      },
      {
        version: "v1.0",
        updateDataModel: {
          surfaceId: "main",
          path: "/items/10001",
          value: "updated",
        },
      },
      {
        version: "v1.0",
        updateDataModel: {
          surfaceId: "main",
          path: "/items/-",
          value: "appended",
        },
      },
    ]);

    const resultModel = result.state.get("main")!.dataModel as {
      bounded: string[];
      items: string[];
    };
    expect(result.warnings).toEqual([]);
    expect(resultModel.bounded).toHaveLength(10_001);
    expect(resultModel.bounded[10_000]).toBe("limit");
    expect(resultModel.items).toHaveLength(10_003);
    expect(resultModel.items[10_001]).toBe("updated");
    expect(resultModel.items[10_002]).toBe("appended");
  });

  it("bounds the empty slots one surface accumulates across arrays and operations", () => {
    const write = (path: string, value: unknown = "set") => ({
      version: "v0.9",
      updateDataModel: { surfaceId: "main", path, value },
    });
    const rejected = (index: number) =>
      `Operation at index ${index} has an invalid JSON Pointer path.`;

    const filled = applyA2uiOperations(new Map(), [
      { version: "v0.9", createSurface: { surfaceId: "main" } },
      write("/a/10000/a/10000"),
      write("/a/6000/a/4000"),
      write("/b/1"),
      write("/b/0"),
      write("/b/-"),
    ]);

    expect(filled.warnings).toEqual([rejected(1), rejected(3)]);
    const filledModel = filled.state.get("main")!.dataModel as {
      a: { a: string[] }[];
      b: string[];
    };
    expect(filledModel.a).toHaveLength(6001);
    expect(filledModel.a[6000]!.a).toHaveLength(4001);
    expect(filledModel.b).toEqual(["set", "set"]);

    const replaced = applyA2uiOperations(filled.state, [
      {
        version: "v0.9",
        updateComponents: {
          surfaceId: "main",
          components: [{ id: "root", component: "Text", text: "hello" }],
        },
      },
      write("/c/1"),
      write("/", {}),
      write("/c/1"),
    ]);

    expect(replaced.warnings).toEqual([rejected(1)]);
    expect(replaced.state.get("main")!.dataModel).toEqual({
      c: [undefined, "set"],
    });
  });

  it("auto-vivifies nested arrays through array pointer segments and bounds them", () => {
    const write = (path: string, value: unknown) => ({
      version: "v1.0" as const,
      updateDataModel: { surfaceId: "main", path, value },
    });
    const result = applyA2uiOperations(new Map(), [
      {
        version: "v1.0",
        createSurface: {
          surfaceId: "main",
          dataModel: { objects: [{ "0": "old" }] },
        },
      },
      write("/matrix/0/0", "a"),
      write("/matrix/0/-", "b"),
      write("/matrix/-/0", "c"),
      write("/matrix/1/-", "d"),
      write("/rows/0/label", "row-0"),
      write("/objects/0/0", "new"),
      write("/matrix/2/10001", "unsafe"),
    ]);

    expect(result.state.get("main")!.dataModel).toEqual({
      objects: [{ "0": "new" }],
      matrix: [
        ["a", "b"],
        ["c", "d"],
      ],
      rows: [{ label: "row-0" }],
    });
    expect(result.warnings).toEqual([
      "Operation at index 7 has an invalid JSON Pointer path.",
    ]);
  });

  it("stores prototype-named JSON Pointer segments as own properties", () => {
    const state: A2uiState = new Map([
      ["main", { components: new Map(), dataModel: {} }],
    ]);

    const result = applyA2uiOperations(state, [
      {
        version: "v1.0",
        updateDataModel: {
          surfaceId: "main",
          path: "/__proto__/admin",
          value: true,
        },
      },
    ]);

    const resultModel = result.state.get("main")?.dataModel as Record<
      string,
      unknown
    >;
    expect(result.warnings).toEqual([]);
    expect(Object.getPrototypeOf(resultModel)).toBe(Object.prototype);
    expect(Object.hasOwn(resultModel, "__proto__")).toBe(true);
    expect(resultModel["__proto__"]).toEqual({ admin: true });
    expect(JSON.stringify(resultModel)).toBe('{"__proto__":{"admin":true}}');
  });

  it("stores a prototype-named segment written after an earlier write in the batch as an own property", () => {
    const result = applyA2uiOperations(new Map(), [
      { version: "v1.0", createSurface: { surfaceId: "main" } },
      {
        version: "v1.0",
        updateDataModel: { surfaceId: "main", path: "/name", value: "Ada" },
      },
      {
        version: "v1.0",
        updateDataModel: {
          surfaceId: "main",
          path: "/__proto__",
          value: { admin: true },
        },
      },
    ]);

    const resultModel = result.state.get("main")?.dataModel as Record<
      string,
      unknown
    >;
    expect(result.warnings).toEqual([]);
    expect(Object.getPrototypeOf(resultModel)).toBe(Object.prototype);
    expect(JSON.stringify(resultModel)).toBe(
      '{"name":"Ada","__proto__":{"admin":true}}',
    );
  });

  it("deletes object properties updated to null", () => {
    const dataModel = {
      profile: { name: "Ada", role: "admin" },
      tags: ["first", "second"],
    };
    const state: A2uiState = new Map([
      ["main", { components: new Map(), dataModel }],
    ]);

    const result = applyA2uiOperations(state, [
      {
        version: "v1.0",
        updateDataModel: {
          surfaceId: "main",
          path: "/profile/name",
          value: null,
        },
      },
      {
        version: "v1.0",
        updateDataModel: {
          surfaceId: "main",
          path: "/tags/1",
          value: null,
        },
      },
    ]);

    expect(result.warnings).toEqual([]);
    const resultModel = result.state.get("main")?.dataModel as typeof dataModel;
    expect(resultModel.profile).toEqual({ role: "admin" });
    expect(resultModel.tags).toHaveLength(2);
    expect(resultModel.tags[0]).toBe("first");
    expect(Object.prototype.hasOwnProperty.call(resultModel.tags, 1)).toBe(
      false,
    );
    expect(dataModel).toEqual({
      profile: { name: "Ada", role: "admin" },
      tags: ["first", "second"],
    });
  });

  it("preserves null values in v0.9 data model updates", () => {
    const state: A2uiState = new Map([
      [
        "main",
        { components: new Map(), dataModel: { profile: { name: "Ada" } } },
      ],
    ]);

    const result = applyA2uiOperations(state, [
      {
        version: "v0.9",
        updateDataModel: {
          surfaceId: "main",
          path: "/profile/name",
          value: null,
        },
      },
    ]);

    expect(result.warnings).toEqual([]);
    expect(result.state.get("main")?.dataModel).toEqual({
      profile: { name: null },
    });
  });

  it("deletes object keys and array slots when value is omitted in v0.9 and v0.9.1", () => {
    const dataModel = {
      profile: { name: "Ada", role: "admin" },
      tags: ["first", "second"],
    };
    const state: A2uiState = new Map([
      ["main", { components: new Map(), dataModel }],
    ]);

    const result = applyA2uiOperations(state, [
      {
        version: "v0.9",
        updateDataModel: { surfaceId: "main", path: "/profile/name" },
      },
      {
        version: "v0.9.1",
        updateDataModel: { surfaceId: "main", path: "/tags/1" },
      },
    ]);

    expect(result.warnings).toEqual([]);
    const resultModel = result.state.get("main")?.dataModel as typeof dataModel;
    expect(resultModel.profile).toStrictEqual({ role: "admin" });
    expect(resultModel.tags).toHaveLength(2);
    expect(resultModel.tags[0]).toBe("first");
    expect(Object.prototype.hasOwnProperty.call(resultModel.tags, 1)).toBe(
      false,
    );
    expect(dataModel).toEqual({
      profile: { name: "Ada", role: "admin" },
      tags: ["first", "second"],
    });
  });

  it("clears the data model root when value is omitted in v0.9 and still warns in v1.0", () => {
    const state: A2uiState = new Map([
      [
        "main",
        { components: new Map(), dataModel: { profile: { name: "Ada" } } },
      ],
    ]);

    const v09Root = applyA2uiOperations(state, [
      { version: "v0.9", updateDataModel: { surfaceId: "main", path: "/" } },
    ]);
    expect(v09Root.warnings).toEqual([]);
    expect(v09Root.state.has("main")).toBe(true);
    expect(v09Root.state.get("main")?.dataModel).toBeUndefined();

    const v091DefaultPath = applyA2uiOperations(state, [
      { version: "v0.9.1", updateDataModel: { surfaceId: "main" } },
    ]);
    expect(v091DefaultPath.warnings).toEqual([]);
    expect(v091DefaultPath.state.has("main")).toBe(true);
    expect(v091DefaultPath.state.get("main")?.dataModel).toBeUndefined();

    const v10Missing = applyA2uiOperations(state, [
      {
        version: "v1.0",
        updateDataModel: { surfaceId: "main", path: "/profile/name" },
      },
    ]);
    expect(v10Missing.warnings).toEqual([
      "Operation at index 0 has no data model value.",
    ]);
    expect(v10Missing.state.get("main")?.dataModel).toEqual({
      profile: { name: "Ada" },
    });
  });

  it("does not create missing paths and still warns on invalid pointers when value is omitted in v0.9", () => {
    const dataModel = { profile: { name: "Ada" }, tags: ["first", "second"] };
    const state: A2uiState = new Map([
      ["main", { components: new Map(), dataModel }],
    ]);

    const result = applyA2uiOperations(state, [
      {
        version: "v0.9",
        updateDataModel: { surfaceId: "main", path: "/missing/value" },
      },
      {
        version: "v0.9",
        updateDataModel: { surfaceId: "main", path: "/tags/-" },
      },
      {
        version: "v0.9",
        updateDataModel: { surfaceId: "main", path: "/tags/7" },
      },
      {
        version: "v0.9",
        updateDataModel: { surfaceId: "main", path: "relative" },
      },
      {
        version: "v0.9",
        updateDataModel: { surfaceId: "main", path: null },
      },
    ]);

    expect(result.warnings).toEqual([
      "Operation at index 3 has an invalid JSON Pointer path.",
      "Operation at index 4 has a malformed data model path.",
    ]);
    expect(result.state.get("main")?.dataModel).toBe(dataModel);
  });

  it("writes the data model root when a value has a null path", () => {
    const state: A2uiState = new Map([
      ["main", { components: new Map(), dataModel: { a: 1 } }],
    ]);

    const result = applyA2uiOperations(state, [
      {
        version: "v0.9",
        updateDataModel: { surfaceId: "main", path: null, value: { a: 2 } },
      },
    ]);

    expect(result.warnings).toEqual([]);
    expect(result.state.get("main")?.dataModel).toEqual({ a: 2 });
  });

  it("does not create missing paths for null updates", () => {
    const dataModel = { profile: { name: "Ada" }, tags: ["first", "second"] };
    const state: A2uiState = new Map([
      ["main", { components: new Map(), dataModel }],
    ]);

    const result = applyA2uiOperations(state, [
      {
        version: "v1.0",
        updateDataModel: {
          surfaceId: "main",
          path: "/missing/value",
          value: null,
        },
      },
      {
        version: "v1.0",
        updateDataModel: {
          surfaceId: "main",
          path: "/tags/-",
          value: null,
        },
      },
      {
        version: "v1.0",
        updateDataModel: {
          surfaceId: "main",
          path: "/tags/7",
          value: null,
        },
      },
    ]);

    expect(result.warnings).toEqual([]);
    expect(result.state.get("main")?.dataModel).toBe(dataModel);
  });

  it("allows null to replace the data model root", () => {
    const state: A2uiState = new Map([
      [
        "main",
        { components: new Map(), dataModel: { profile: { name: "Ada" } } },
      ],
    ]);

    const result = applyA2uiOperations(state, [
      {
        version: "v1.0",
        updateDataModel: { surfaceId: "main", value: null },
      },
    ]);

    expect(result.warnings).toEqual([]);
    expect(result.state.get("main")?.dataModel).toBeNull();
  });

  it("clones the touched surface and component map", () => {
    const components = new Map<string, Record<string, unknown>>([
      ["root", { id: "root", component: "Divider" }],
    ]);
    const surface: A2uiSurfaceState = {
      components,
      dataModel: { value: 1 },
    };
    const state: A2uiState = new Map([["main", surface]]);

    const result = applyA2uiOperations(state, [
      {
        version: "v1.0",
        updateComponents: {
          surfaceId: "main",
          components: [{ id: "next", component: "Divider" }],
        },
      },
    ]);

    expect(result.state.get("main")).not.toBe(surface);
    expect(result.state.get("main")?.components).not.toBe(components);
    expect(components.has("next")).toBe(false);
    expect(result.state.get("main")?.components.has("next")).toBe(true);
  });

  it("applies repeated writes to one surface without mutating prior state or the operations", () => {
    const dataModel = { profile: { name: "Ada" }, tags: ["first"] };
    const components = new Map<string, Record<string, unknown>>();
    const state: A2uiState = new Map([["main", { components, dataModel }]]);
    const address = { city: "London", lines: ["a"] };
    const write = (path: string, value: unknown) => ({
      version: "v1.0",
      updateDataModel: { surfaceId: "main", path, value },
    });
    const upsert = (id: string) => ({
      version: "v1.0",
      updateComponents: {
        surfaceId: "main",
        components: [{ id, component: "Divider" }],
      },
    });
    const operations = [
      write("/profile/name", 1),
      write("/profile/name", 2),
      write("/tags/-", "next"),
      write("/tags/0", null),
      write("/address", address),
      write("/address/city", "Paris"),
      write("/address/lines/-", "b"),
      write("/address/city", null),
      upsert("root"),
      upsert("next"),
    ];

    const result = applyA2uiOperations(state, operations);

    expect(result.warnings).toEqual([]);
    const resultModel = result.state.get("main")?.dataModel as {
      tags: string[];
    };
    expect(resultModel).toEqual({
      profile: { name: 2 },
      tags: [undefined, "next"],
      address: { lines: ["a", "b"] },
    });
    expect(Object.hasOwn(resultModel.tags, 0)).toBe(false);
    expect([...result.state.get("main")!.components.keys()]).toEqual([
      "root",
      "next",
    ]);
    expect(dataModel).toEqual({ profile: { name: "Ada" }, tags: ["first"] });
    expect(components.size).toBe(0);
    expect(address).toEqual({ city: "London", lines: ["a"] });
  });

  it("stays linear when one batch keeps writing to a large surface", () => {
    const surfaceId = "main";
    const operations = [
      { version: "v0.9", createSurface: { surfaceId } },
      {
        version: "v0.9",
        updateComponents: {
          surfaceId,
          components: Array.from({ length: 10_000 }, (_, index) => ({
            id: `c${index}`,
            component: "Divider",
          })),
        },
      },
      {
        version: "v0.9",
        updateDataModel: {
          surfaceId,
          value: Object.fromEntries(
            Array.from({ length: 10_000 }, (_, index) => [`k${index}`, 0]),
          ),
        },
      },
      ...Array.from({ length: 4_000 }, (_, index) => ({
        version: "v0.9",
        updateDataModel: { surfaceId, path: "/k0", value: index },
      })),
    ];

    const started = performance.now();
    const result = applyA2uiOperations(new Map(), operations);
    expect(performance.now() - started).toBeLessThan(1_000);
    expect(result.state.get(surfaceId)?.dataModel).toMatchObject({ k0: 3_999 });
  });

  it("skips unknown operations with a warning naming the key", () => {
    const result = applyA2uiOperations(new Map(), [
      {
        version: "v1.0",
        animateSurface: { surfaceId: "main" },
      },
    ]);

    expect(result.state.size).toBe(0);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toContain("animateSurface");
  });

  it("tolerates non-array input and malformed entries", () => {
    const nonArray = applyA2uiOperations(new Map(), { version: "v1.0" });
    expect(nonArray.state.size).toBe(0);
    expect(nonArray.warnings).toHaveLength(1);

    const malformed = applyA2uiOperations(new Map(), [
      null,
      42,
      {},
      { version: "v2.0", deleteSurface: { surfaceId: "main" } },
      {
        version: "v1.0",
        createSurface: { surfaceId: "main" },
        deleteSurface: { surfaceId: "main" },
      },
      { version: "v1.0", updateComponents: null },
      { version: "v1.0", deleteSurface: {} },
    ]);

    expect(malformed.state.size).toBe(0);
    expect(malformed.warnings).toHaveLength(7);
  });
});
