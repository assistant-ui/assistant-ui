import { describe, expect, it } from "vitest";
import {
  applyUIUpdate,
  createUIFoldMemo,
  createUISnapshotMemo,
  extractUIUpdate,
  foldUIUpdates,
  isUIUpdate,
  mergeUIMessages,
  reconcileUISnapshot,
} from "./uiMessages";
import type { UIMessage } from "./types";

const ui = (id: string, props: Record<string, unknown> = {}): UIMessage => ({
  type: "ui",
  id,
  name: "chart",
  props,
});

describe("isUIUpdate", () => {
  it("accepts ui and remove-ui objects with a string id", () => {
    expect(isUIUpdate({ type: "ui", id: "a", name: "x", props: {} })).toBe(
      true,
    );
    expect(isUIUpdate({ type: "remove-ui", id: "a" })).toBe(true);
  });

  it("accepts an array of updates", () => {
    expect(
      isUIUpdate([
        { type: "ui", id: "a", name: "x", props: {} },
        { type: "remove-ui", id: "b" },
      ]),
    ).toBe(true);
  });

  it("rejects non-UI values", () => {
    expect(isUIUpdate(null)).toBe(false);
    expect(isUIUpdate("ui")).toBe(false);
    expect(isUIUpdate({ type: "ui", name: "x" })).toBe(false);
    expect(isUIUpdate({ type: "other", id: "a" })).toBe(false);
    expect(isUIUpdate([{ type: "ui", id: "a", name: "x", props: {} }, 5])).toBe(
      false,
    );
  });

  it("requires a name and a props record on UI updates", () => {
    expect(isUIUpdate({ type: "ui", id: "a" })).toBe(false);
    expect(isUIUpdate({ type: "ui", id: "a", name: "x" })).toBe(false);
    expect(isUIUpdate({ type: "ui", id: "a", props: {} })).toBe(false);
    expect(isUIUpdate({ type: "ui", id: "a", name: "x", props: [] })).toBe(
      false,
    );
    expect(isUIUpdate({ type: "ui", id: "a", name: "x", props: null })).toBe(
      false,
    );
  });

  it("rejects nested batches instead of treating them as individual updates", () => {
    expect(isUIUpdate([[ui("c")]])).toBe(false);
  });

  it("rejects empty and sparse batches", () => {
    expect(isUIUpdate([])).toBe(false);
    expect(isUIUpdate(new Array(1))).toBe(false);
  });
});

describe("applyUIUpdate", () => {
  it("pushes a new UI message", () => {
    expect(applyUIUpdate([], ui("a"))).toEqual([ui("a")]);
  });

  it("replaces an existing UI message by id", () => {
    const result = applyUIUpdate([ui("a", { v: 1 })], ui("a", { v: 2 }));
    expect(result).toEqual([ui("a", { v: 2 })]);
  });

  it("merges props when metadata.merge is true", () => {
    const result = applyUIUpdate([ui("a", { keep: 1, v: 1 })], {
      ...ui("a", { v: 2 }),
      metadata: { merge: true },
    });
    expect(result).toEqual([
      { ...ui("a", { keep: 1, v: 2 }), metadata: { merge: true } },
    ]);
  });

  it("removes a UI message by id", () => {
    const result = applyUIUpdate([ui("a"), ui("b")], {
      type: "remove-ui",
      id: "a",
    });
    expect(result).toEqual([ui("b")]);
  });

  it("applies an array of updates in order", () => {
    const result = applyUIUpdate(
      [ui("a")],
      [ui("b"), { type: "remove-ui", id: "a" }, ui("c")],
    );
    expect(result).toEqual([ui("b"), ui("c")]);
  });

  it("does not mutate the input list", () => {
    const input = [ui("a")];
    applyUIUpdate(input, ui("b"));
    expect(input).toEqual([ui("a")]);
  });
});

describe("extractUIUpdate", () => {
  it("reads a UI update from params.data.payload", () => {
    const event = {
      params: {
        data: { payload: { type: "ui", id: "a", name: "x", props: {} } },
      },
    };
    expect(extractUIUpdate(event)).toEqual({
      type: "ui",
      id: "a",
      name: "x",
      props: {},
    });
  });

  it("reads a remove-ui update", () => {
    const event = {
      params: { data: { payload: { type: "remove-ui", id: "a" } } },
    };
    expect(extractUIUpdate(event)).toEqual({ type: "remove-ui", id: "a" });
  });

  it("reads an array of updates", () => {
    const event = {
      params: { data: { payload: [ui("a"), { type: "remove-ui", id: "b" }] } },
    };
    expect(extractUIUpdate(event)).toEqual([
      ui("a"),
      { type: "remove-ui", id: "b" },
    ]);
  });

  it("returns undefined for non-UI custom events and malformed shapes", () => {
    expect(
      extractUIUpdate({ params: { data: { payload: { foo: 1 } } } }),
    ).toBeUndefined();
    expect(extractUIUpdate({ params: { data: {} } })).toBeUndefined();
    expect(extractUIUpdate({ params: {} })).toBeUndefined();
    expect(extractUIUpdate({})).toBeUndefined();
    expect(extractUIUpdate(null)).toBeUndefined();
  });
});

describe("reconcileUISnapshot", () => {
  const snapshot = (...entries: UIMessage[]) =>
    entries.map((entry) => structuredClone(entry));

  it("returns the previous list for an equal copy of the snapshot", () => {
    const memo = createUISnapshotMemo();
    const first = reconcileUISnapshot(
      snapshot(ui("a", { x: 1 }), ui("b", { y: [1, 2] })),
      memo,
    );

    const second = reconcileUISnapshot(
      snapshot(ui("a", { x: 1 }), ui("b", { y: [1, 2] })),
      memo,
    );

    expect(second).toBe(first);
    expect(second).toEqual([ui("a", { x: 1 }), ui("b", { y: [1, 2] })]);
  });

  it("returns the same list for the same snapshot reference", () => {
    const memo = createUISnapshotMemo();
    const value = snapshot(ui("a"));
    const first = reconcileUISnapshot(value, memo);

    expect(reconcileUISnapshot(value, memo)).toBe(first);
  });

  it("replaces only the entry that changed", () => {
    const memo = createUISnapshotMemo();
    const [a, b] = reconcileUISnapshot(
      snapshot(ui("a", { x: 1 }), ui("b", { y: 1 })),
      memo,
    );

    const result = reconcileUISnapshot(
      snapshot(ui("a", { x: 1 }), ui("b", { y: 2 })),
      memo,
    );

    expect(result[0]).toBe(a);
    expect(result[1]).not.toBe(b);
    expect(result[1]).toEqual(ui("b", { y: 2 }));
  });

  it("keeps surviving entries across an addition and a removal", () => {
    const memo = createUISnapshotMemo();
    const [a, b] = reconcileUISnapshot(snapshot(ui("a"), ui("b")), memo);

    const added = reconcileUISnapshot(
      snapshot(ui("a"), ui("b"), ui("c")),
      memo,
    );
    expect(added[0]).toBe(a);
    expect(added[1]).toBe(b);
    expect(added).toHaveLength(3);

    const removed = reconcileUISnapshot(snapshot(ui("b"), ui("c")), memo);
    expect(removed[0]).toBe(b);
    expect(removed[1]).toBe(added[2]);
    expect(removed).toHaveLength(2);
  });

  it("returns a new list when equal entries change position", () => {
    const memo = createUISnapshotMemo();
    const [a, b] = reconcileUISnapshot(snapshot(ui("a"), ui("b")), memo);

    const result = reconcileUISnapshot(snapshot(ui("b"), ui("a")), memo);

    expect(result).toEqual([ui("b"), ui("a")]);
    expect(result[0]).toBe(b);
    expect(result[1]).toBe(a);
  });

  it("treats an entry with a changed name or metadata as new", () => {
    const memo = createUISnapshotMemo();
    const [a] = reconcileUISnapshot(
      snapshot({ ...ui("a"), metadata: { message_id: "m1" } }),
      memo,
    );

    const renamed = reconcileUISnapshot(
      snapshot({ ...ui("a"), name: "table", metadata: { message_id: "m1" } }),
      memo,
    );
    expect(renamed[0]).not.toBe(a);

    const moved = reconcileUISnapshot(
      snapshot({ ...ui("a"), name: "table", metadata: { message_id: "m2" } }),
      memo,
    );
    expect(moved[0]).not.toBe(renamed[0]);
  });

  it("skips null and invalid snapshot entries, keeping valid identity", () => {
    const memo = createUISnapshotMemo();
    const [chart] = reconcileUISnapshot(snapshot(ui("c")), memo);

    const result = reconcileUISnapshot(
      [null, { type: "ui", id: "bad" }, ...snapshot(ui("c"))],
      memo,
    );

    expect(result).toEqual([ui("c")]);
    expect(result[0]).toBe(chart);
    expect(reconcileUISnapshot([null, ...snapshot(ui("c"))], memo)).toBe(
      result,
    );
  });

  it("returns an empty list for a non-array snapshot", () => {
    const memo = createUISnapshotMemo();
    expect(reconcileUISnapshot(undefined, memo)).toEqual([]);
    reconcileUISnapshot(snapshot(ui("a")), memo);

    expect(reconcileUISnapshot(null, memo)).toEqual([]);
    expect(reconcileUISnapshot({ id: "a" }, memo)).toEqual([]);
  });
});

describe("mergeUIMessages", () => {
  it("returns the snapshot when there are no live messages", () => {
    expect(mergeUIMessages([], [ui("a")])).toEqual([ui("a")]);
  });

  it("returns live messages when the snapshot is not an array", () => {
    expect(mergeUIMessages([ui("a")], undefined)).toEqual([ui("a")]);
  });

  it("lets the snapshot win by id", () => {
    const result = mergeUIMessages([ui("a", { v: 1 })], [ui("a", { v: 2 })]);
    expect(result).toEqual([ui("a", { v: 2 })]);
  });

  it("keeps live and snapshot entries with distinct ids", () => {
    expect(mergeUIMessages([ui("a")], [ui("b")])).toEqual([ui("a"), ui("b")]);
  });

  it("skips null and invalid snapshot entries", () => {
    expect(
      mergeUIMessages([], [null, { type: "ui", id: "bad" }, ui("c")]),
    ).toEqual([ui("c")]);
  });

  it("skips array snapshot entries without recursing into them", () => {
    const arrayEntry = Object.assign([ui("x")], {
      type: "ui",
      id: "x",
      name: "chart",
      props: {},
    });
    let deep: unknown = ui("deep");
    for (let i = 0; i < 100_000; i++) deep = [deep];

    const entries = [
      arrayEntry,
      deep,
      { type: "remove-ui", id: "gone" },
      ui("c"),
    ];
    expect(reconcileUISnapshot(entries, createUISnapshotMemo())).toEqual([
      ui("c"),
    ]);
    expect(mergeUIMessages([], entries)).toEqual([ui("c")]);
  });
});

describe("foldUIUpdates", () => {
  const evt = (payload: unknown) => ({ params: { data: { payload } } });

  it("folds a sequence of custom events into a UI list", () => {
    expect(foldUIUpdates([evt(ui("a")), evt(ui("b"))])).toEqual([
      ui("a"),
      ui("b"),
    ]);
  });

  it("applies a remove across events", () => {
    const result = foldUIUpdates([
      evt(ui("a")),
      evt(ui("b")),
      evt({ type: "remove-ui", id: "a" }),
    ]);
    expect(result).toEqual([ui("b")]);
  });

  it("keeps the last valid entry when a malformed update reuses its id", () => {
    const chart = ui("a", { value: 1 });
    const events = [
      evt(chart),
      evt({ ...chart, props: null }),
      evt([
        { type: "remove-ui", id: chart.id },
        { ...chart, name: 1 },
      ]),
    ];
    expect(foldUIUpdates(events)).toEqual([chart]);
  });

  it("ignores non-UI custom events", () => {
    const result = foldUIUpdates([evt(ui("a")), evt({ foo: 1 }), evt(ui("b"))]);
    expect(result).toEqual([ui("a"), ui("b")]);
  });

  it("returns an empty list for no events", () => {
    expect(foldUIUpdates([])).toEqual([]);
  });

  const merge = (id: string, props: Record<string, unknown>) => ({
    ...ui(id, props),
    metadata: { merge: true },
  });

  it("keeps the previous list when appended events carry no UI update", () => {
    const memo = createUIFoldMemo();
    const events = [evt(ui("a", { x: 1 })), evt(merge("a", { y: 2 }))];
    const folded = foldUIUpdates(events, memo);

    expect(foldUIUpdates([...events, evt({ progress: 1 })], memo)).toBe(folded);
  });

  it("keeps entries that appended updates do not touch", () => {
    const memo = createUIFoldMemo();
    const events = [evt(ui("a", { x: 1 })), evt(merge("a", { y: 2 }))];
    const [merged] = foldUIUpdates(events, memo);

    const result = foldUIUpdates([...events, evt(ui("b"))], memo);

    expect(result).toEqual([merge("a", { x: 1, y: 2 }), ui("b")]);
    expect(result[0]).toBe(merged);
  });

  it("keeps folded entries when the buffer drops its oldest events", () => {
    const memo = createUIFoldMemo();
    const progress = evt({ progress: 1 });
    foldUIUpdates([evt(ui("a", { x: 1 })), progress], memo);

    expect(foldUIUpdates([progress, evt(merge("a", { y: 2 }))], memo)).toEqual([
      merge("a", { x: 1, y: 2 }),
    ]);
  });

  it("folds from scratch when the buffer is replaced", () => {
    const memo = createUIFoldMemo();
    foldUIUpdates([evt(ui("a"))], memo);

    expect(foldUIUpdates([evt(ui("b"))], memo)).toEqual([ui("b")]);
    expect(foldUIUpdates([], memo)).toEqual([]);
  });
});
