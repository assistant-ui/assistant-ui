import type { Literal, Node, Parent } from "unist";
import { describe, expect, it } from "vitest";
import { TreeStore } from "./store.ts";

const list = (...items: string[][]): Parent => ({
  type: "list",
  children: items.map((words) => ({
    type: "item",
    children: words.map((value) => ({ type: "word", value }) as Literal),
  })),
});

const append = (item: number, word: number, at: number, value: string) => ({
  op: "add" as const,
  path: ["children", item, "children", word, "value", at],
  value,
});

/** The paths the store keeps slots for: what it retains has no public reading. */
const slots = (store: TreeStore): string[] => {
  type Slot = (typeof store)["root"];
  const walk = (at: Slot, path: string): string[] =>
    [...at.children].flatMap(([index, child]) => [
      `${path}${index}`,
      ...walk(child, `${path}${index}.`),
    ]);
  return walk(store["root"], "");
};

describe("TreeStore subscriptions", () => {
  it("drops a path once nothing listens at or under it, and keeps the ones still followed", () => {
    const store = new TreeStore(list(["a", "b"], ["c"]));
    const calls: string[] = [];
    const follow = (indexes: number[], deep = false) =>
      store.subscribe(indexes, () => calls.push(indexes.join(".")), deep);
    const stopItem = follow([0], true);
    const stopFirst = follow([0, 0]);
    const stopSecond = follow([0, 1]);
    const stopOther = follow([1, 0]);

    stopFirst();
    stopOther();
    expect(slots(store)).toEqual(["0", "0.1"]);
    stopItem();
    expect(slots(store)).toEqual(["0", "0.1"]);

    store.apply([append(0, 1, 1, "!"), append(0, 0, 1, "!")]);
    expect(calls).toEqual(["0.1"]);

    stopSecond();
    expect(slots(store)).toEqual([]);
  });

  it("keeps a path followed again when its old subscription is stopped twice", () => {
    const store = new TreeStore(list(["a"]));
    const stop = store.subscribe([0, 0], () => {});
    stop();
    let calls = 0;
    store.subscribe([0, 0], () => calls++);
    stop();
    store.apply([append(0, 0, 1, "!")]);
    expect(calls).toBe(1);
  });
});

describe("TreeStore trees", () => {
  const word = (tree: Node | undefined, item: number, at: number) =>
    ((tree as Parent).children[item] as Parent).children[at] as Literal;

  it("isolates caller inputs and protects snapshots from mutation", () => {
    const given = list(["a"]);
    const store = new TreeStore<Node>(given);
    const added = { type: "word", value: "b", data: { marks: [1] } };
    store.apply([
      { op: "add", path: ["children", 0, "children", 1], value: added },
    ]);
    const mounted = list(["m"]);
    const empty = new TreeStore<Node>();
    empty.apply([{ op: "mount", value: mounted }]);

    word(given, 0, 0).value = "x";
    added.data.marks.push(2);
    word(mounted, 0, 0).value = "x";
    expect(word(empty.get(), 0, 0).value).toBe("m");

    for (const change of [
      () => (store.get() as Parent).children.pop(),
      () => ((store.nodeAt([0, 0]) as Literal).value = "x"),
    ])
      expect(change).toThrow(TypeError);
    expect(store.get()).toEqual({
      type: "list",
      children: [
        {
          type: "item",
          children: [
            { type: "word", value: "a" },
            { type: "word", value: "b", data: { marks: [1] } },
          ],
        },
      ],
    });
  });

  it("shares unchanged nodes across frames", () => {
    const given = list(["a", "b"], ["c"]);
    const store = new TreeStore<Node>(given);
    const before = store.get() as Parent;

    store.apply([append(0, 0, 1, "!")]);
    const next = store.get()!;
    expect(word(next, 0, 0).value).toBe("a!");
    expect(word(before, 0, 0).value).toBe("a");
    expect(word(next, 0, 1)).toBe(word(before, 0, 1));
    expect((next as Parent).children[1]).toBe(before.children[1]);

    const added = { type: "item", children: [] };
    store.set({
      ...next,
      children: [...(next as Parent).children, added],
    } as Node);
    expect(store.nodeAt([0])).toBe((next as Parent).children[0]);
    expect(store.nodeAt([2])).toEqual(added);
  });
});
