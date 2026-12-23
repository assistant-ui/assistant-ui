// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  createStateStore,
  getStateStoreRevision,
  type SpecStateWrite,
  wasStateStorePathWrittenSince,
} from "./state";

describe("createStateStore writes", () => {
  it("lists writes oldest first, a later write replacing one at the same path", () => {
    const store = createStateStore();
    store.set("/a", 1);
    store.set("/b", 2);
    store.set("a", 3);
    expect(store.writes()).toEqual([
      ["/b", 2],
      ["/a", 3],
    ]);
  });

  it("replaces the writes array instead of mutating it", () => {
    const store = createStateStore();
    const before = store.writes();
    store.set("/a", 1);
    expect(store.writes()).not.toBe(before);
    expect(before).toEqual([]);
  });

  it("replays many writes without changing the seeded state, a written value, or a state it returned", () => {
    const value = { list: [1], nested: { a: 1 } };
    const writes: SpecStateWrite[] = [
      ["/form", value],
      ["/form/nested/b", 2],
      ["/form/list/-", 2],
      ["/base/list/0", "x"],
      ["/base/n", 1, "replace"],
    ];
    const initial = { base: { list: ["a"], n: 0 } };
    const store = createStateStore(initial, { writes });
    const expected = {
      base: { list: ["x", "a"], n: 1 },
      form: { list: [1, 2], nested: { a: 1, b: 2 } },
    };
    const first = store.getState();
    expect(first).toEqual(expected);
    const seeded = { base: { list: ["a"], n: 0 }, other: true };
    store.seed(seeded);
    expect(store.getState()).toEqual({ ...expected, other: true });
    expect(first).toEqual(expected);
    expect(initial).toEqual({ base: { list: ["a"], n: 0 } });
    expect(seeded).toEqual({ base: { list: ["a"], n: 0 }, other: true });
    expect(value).toEqual({ list: [1], nested: { a: 1 } });
  });

  it("keeps every append to `-` when seeding new state", () => {
    const store = createStateStore({ list: [] });
    store.set("/list/-", "x");
    store.set("/list/-", "y");
    store.seed({ list: ["base"] });
    expect(store.get("/list")).toEqual(["base", "x", "y"]);
  });

  it("preserves array appends when the model array is absent", () => {
    const store = createStateStore({ items: [] });
    store.set("/items/-", "first");
    store.set("/items/-", "second");
    const writes = JSON.parse(
      JSON.stringify(store.writes()),
    ) as SpecStateWrite[];

    store.seed({});
    expect(store.getState()).toEqual({ items: ["first", "second"] });
    expect(createStateStore({}, { writes }).getState()).toEqual({
      items: ["first", "second"],
    });

    store.seed({ items: ["model"] });
    expect(store.getState()).toEqual({ items: ["model", "first", "second"] });
  });

  it("preserves nested array parents when restoring serialized writes", () => {
    const store = createStateStore({ groups: [{ items: [] }] });
    store.set("/groups/0/items/-", "first");
    store.set("/groups/0/items/-", "second");
    const writes = JSON.parse(
      JSON.stringify(store.writes()),
    ) as SpecStateWrite[];

    expect(createStateStore({ groups: [{}] }, { writes }).getState()).toEqual({
      groups: [{ items: ["first", "second"] }],
    });
    expect(createStateStore({}, { writes }).getState()).toEqual({});
  });

  it("drops a replayed write into an array item that is gone", () => {
    const store = createStateStore({
      todos: [{ done: false }, { done: false }, { done: false }],
    });
    store.set("/todos/2/done", true, "replace");
    store.seed({});
    expect(store.getState()).toEqual({});
    expect(store.writes()).toEqual([]);
  });

  it("keeps a present object parent when saved writes recorded an array", () => {
    const source = createStateStore({ items: [] });
    source.set("/items/-", "first");
    source.set("/items/-", "second");
    const writes = JSON.parse(
      JSON.stringify(source.writes()),
    ) as SpecStateWrite[];
    const restored = createStateStore({ items: {} }, { writes });

    expect(restored.getState()).toEqual({ items: { "-": "second" } });
    expect(restored.writes()).toEqual([
      ["/items/-", "second", "add", ["/items"]],
    ]);
  });

  it.each(["-", "0"])(
    "keeps `%s` as an object key while replaying writes",
    (key) => {
      const store = createStateStore({ map: {} });
      store.set(`/map/${key}`, "first");
      store.set(`/map/${key}`, "second");
      const writes = JSON.parse(
        JSON.stringify(store.writes()),
      ) as SpecStateWrite[];

      store.seed({});
      expect(store.getState()).toEqual({ map: { [key]: "second" } });
      expect(createStateStore({}, { writes }).getState()).toEqual({
        map: { [key]: "second" },
      });
    },
  );

  it("keeps the replacement marker and drops a restored replacement whose item is gone", () => {
    const writes = JSON.parse(
      JSON.stringify([["/items/0", "edited", "replace"]]),
    ) as SpecStateWrite[];
    const store = createStateStore({ items: ["model"] }, { writes });

    expect(store.getState()).toEqual({ items: ["edited"] });
    expect(store.writes()).toEqual([
      ["/items/0", "edited", "replace", ["/items"]],
    ]);
    const restored = createStateStore(
      {},
      {
        writes: JSON.parse(JSON.stringify(store.writes())) as SpecStateWrite[],
      },
    );
    expect(restored.getState()).toEqual({});
    store.seed({});
    expect(store.getState()).toEqual({});
    expect(store.writes()).toEqual([]);
  });

  it("applies restored writes over the initial state and keeps them through seeds", () => {
    const store = createStateStore(
      { name: "model" },
      { writes: [["/name", "Ada"]] },
    );
    expect(store.get("/name")).toBe("Ada");
    expect(store.writes()).toEqual([["/name", "Ada"]]);
    store.seed({ name: "streamed", count: 1 });
    expect(store.getState()).toEqual({ name: "Ada", count: 1 });
  });

  it.each(["remove", "unknown", null])(
    "keeps add semantics for an unsupported saved mode: %s",
    (mode) => {
      const store = createStateStore(
        { list: ["original"] },
        {
          writes: JSON.parse(JSON.stringify([["/list/0", "restored", mode]])),
        },
      );
      expect(store.get("/list")).toEqual(["restored", "original"]);
      expect(store.writes()).toEqual([
        ["/list/0", "restored", "add", ["/list"]],
      ]);
      store.seed({ list: ["streamed"] });
      expect(store.get("/list")).toEqual(["restored", "streamed"]);
    },
  );

  it("drops a restored write that no longer applies", () => {
    const store = createStateStore(
      { text: "plain" },
      {
        writes: [
          ["/text/inner", 1],
          ["/ok", true],
        ],
      },
    );
    expect(store.getState()).toEqual({ text: "plain", ok: true });
    expect(store.writes()).toEqual([["/ok", true]]);
  });
  it("keeps every insert at an array index so a seed replays them all", () => {
    const store = createStateStore({ list: ["a"] });
    store.set("/list/0", "x");
    store.set("/list/0", "y");
    expect(store.get("/list")).toEqual(["y", "x", "a"]);
    store.seed({ list: ["a"] });
    expect(store.get("/list")).toEqual(["y", "x", "a"]);
    expect(store.writes()).toHaveLength(2);
  });

  it("drops earlier writes below a path the user replaces", () => {
    const store = createStateStore({ todos: [] });
    store.set("/todos/-", { title: "a", done: false });
    store.set("/todos/-", { title: "b", done: false });
    store.set("/todos/1/done", true);
    store.set("/todos", []);
    expect(store.writes()).toEqual([["/todos", []]]);
  });

  it("keeps an edit that an insert at an index moved to another item", () => {
    const base = () => ({ list: [{ done: false }, { done: false }] });
    const store = createStateStore(base());
    store.set("/list/0/done", true);
    store.set("/list/0", { done: false });
    store.set("/list/0/done", false);
    const edited = [{ done: false }, { done: true }, { done: false }];
    expect(store.get("/list")).toEqual(edited);
    store.seed(base());
    expect(store.get("/list")).toEqual(edited);
    expect(
      createStateStore(base(), { writes: store.writes() }).get("/list"),
    ).toEqual(edited);
  });

  it("drops a write replaced after an insert at the same item", () => {
    const store = createStateStore({ list: [{ done: false }] });
    store.set("/list/0", { done: false });
    store.set("/list/0/done", true);
    store.set("/list/0/done", false);
    expect(store.writes()).toEqual([
      ["/list/0", { done: false }, "add", ["/list"]],
      ["/list/0/done", false, "add", ["/list"]],
    ]);
  });

  it("drops a write replaced after an append, which moves no item", () => {
    const store = createStateStore({ list: [{ done: false }] });
    store.set("/list/0/done", true);
    store.set("/list/-", { done: false });
    store.set("/list/0/done", false);
    expect(store.writes()).toEqual([
      ["/list/-", { done: false }, "add", ["/list"]],
      ["/list/0/done", false, "add", ["/list"]],
    ]);
  });

  it("keeps what an insert moved when a path below its array is replaced, and drops it with the array", () => {
    const row = () => ({ cells: [{ v: 0 }] });
    const store = createStateStore({ rows: [row()] });
    store.set("/rows/0/cells/0/v", 1);
    store.set("/rows/0", row());
    store.set("/rows/0/cells/0", { v: 0 });
    store.set("/rows/0/cells/0/v", 2);
    store.set("/rows/0/cells", []);
    expect(store.writes()).toEqual([
      ["/rows/0/cells/0/v", 1, "add", ["/rows", "/rows/0/cells"]],
      ["/rows/0", row(), "add", ["/rows"]],
      ["/rows/0/cells", [], "add", ["/rows"]],
    ]);
    store.set("/rows", []);
    expect(store.writes()).toEqual([["/rows", []]]);
  });

  it("replaces the same writes after a seed dropped one", () => {
    const base = () => ({ list: [{ done: false }] });
    const store = createStateStore({ ...base(), gone: ["a"] });
    store.set("/list/0/done", true);
    store.set("/list/0", { done: false });
    store.set("/list/0/done", true);
    store.set("/gone/0", "edited", "replace");
    store.seed(base());
    store.set("/list/0/done", false);
    expect(store.writes()).toEqual([
      ["/list/0/done", true, "add", ["/list"]],
      ["/list/0", { done: false }, "add", ["/list"]],
      ["/list/0/done", false, "add", ["/list"]],
    ]);
    store.set("/list", []);
    expect(store.writes()).toEqual([["/list", []]]);
  });

  it("keeps every append to `-` after a seed dropped another write", () => {
    const store = createStateStore({ list: [], gone: ["a"] });
    store.set("/list/-", "x");
    store.set("/list/-", "y");
    store.set("/gone/0", "edited", "replace");
    store.seed({ list: [] });
    store.set("/other", 1);
    expect(store.writes()).toEqual([
      ["/list/-", "x", "add", ["/list"]],
      ["/list/-", "y", "add", ["/list"]],
      ["/other", 1],
    ]);
  });

  it("stays linear on many writes at different paths", () => {
    const store = createStateStore();
    const started = performance.now();
    for (let row = 0; row < 10_000; row++) {
      // Each digit is its own level, which keeps every object on a write's way at ten keys or fewer.
      store.set(`/${[...String(row).padStart(4, "0")].join("/")}`, row);
    }
    expect(performance.now() - started).toBeLessThan(1_000);
    expect(store.writes()).toHaveLength(10_000);
    store.set("/0", {});
    expect(store.writes()).toHaveLength(9_001);
  });

  it("replays replacements and insertions without losing shifted edits", () => {
    const initial = { list: ["a", "b"] };
    const store = createStateStore(initial);
    store.set("/list/0", "edited", "replace");
    store.set("/list/0", "inserted");
    store.set("/list/0", "edited insert", "replace");
    store.set("/list/0", "final", "replace");
    expect(store.get("/list")).toEqual(["final", "edited", "b"]);
    expect(store.writes()).toEqual([
      ["/list/0", "edited", "replace", ["/list"]],
      ["/list/0", "inserted", "add", ["/list"]],
      ["/list/0", "final", "replace", ["/list"]],
    ]);
    store.seed({ list: ["a", "streamed"] });
    expect(store.get("/list")).toEqual(["final", "edited", "streamed"]);
    expect(
      createStateStore(initial, {
        writes: JSON.parse(JSON.stringify(store.writes())),
      }).get("/list"),
    ).toEqual(["final", "edited", "b"]);
  });

  it("drops a replacement when its array item no longer exists", () => {
    const store = createStateStore({ list: ["a"] });
    store.set("/list/0", "edited", "replace");
    store.seed({ list: [] });
    expect(store.get("/list")).toEqual([]);
    expect(store.writes()).toEqual([]);
  });

  it("treats `-` under an object as an ordinary key", () => {
    const store = createStateStore({ map: {} });
    store.set("/map/-", 1);
    store.set("/map/-", 2);
    expect(store.writes()).toEqual([["/map/-", 2]]);
  });

  it("refuses a write deeper than 256 levels and keeps the state", () => {
    const store = createStateStore({ list: [{}] });
    expect(() => store.set(`/list/0/${"/".repeat(20_000)}`, 1)).toThrow(
      /exceeds 256 levels/,
    );
    expect(store.getState()).toEqual({ list: [{}] });
    expect(store.writes()).toEqual([]);
  });
});

describe("wasStateStorePathWrittenSince", () => {
  const writtenSince = (write: string, watched: string) => {
    const store = createStateStore({ list: ["a"] });
    store.set("/earlier/path", 0);
    const revision = getStateStoreRevision(store)!;
    store.set(write, 1);
    return wasStateStorePathWrittenSince(store, watched, revision);
  };

  it.each([
    { write: "/x/value", watched: "/x/value" },
    { write: "/x/value", watched: "x/value" },
    { write: "/x", watched: "/x/value/deep" },
    { write: "/x/value/deep", watched: "/x" },
    { write: "/x/value", watched: "" },
    { write: "", watched: "/x/value" },
    { write: "/list/0", watched: "/list/1" },
    { write: "/list/-", watched: "/list" },
    { write: "/a~1b/c", watched: "/a~1b" },
  ])(
    "reports a $write write for a watch on '$watched'",
    ({ write, watched }) => {
      expect(writtenSince(write, watched)).toBe(true);
    },
  );

  it.each([
    { write: "/x/value", watched: "/x/other" },
    { write: "/x/value", watched: "/x/valued" },
    { write: "/xy", watched: "/x" },
    { write: "/x", watched: "/earlier/path" },
    { write: "/a~1b", watched: "/a/b" },
  ])(
    "ignores a $write write for a watch on '$watched'",
    ({ write, watched }) => {
      expect(writtenSince(write, watched)).toBe(false);
    },
  );

  it("ignores writes made at or before the revision", () => {
    const store = createStateStore();
    store.set("/x", {});
    store.set("/x/value", 2);
    const revision = getStateStoreRevision(store)!;
    store.set("/y", 3);
    expect(wasStateStorePathWrittenSince(store, "/x", revision)).toBe(false);
    expect(wasStateStorePathWrittenSince(store, "/x/value", revision)).toBe(
      false,
    );
  });
});
