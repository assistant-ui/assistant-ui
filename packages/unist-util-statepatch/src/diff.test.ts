import { describe, expect, it } from "vitest";
import { applyStatepatch } from "./apply.ts";
import { diffTrees } from "./diff.ts";

type N = {
  type: string;
  value?: string;
  data?: { key?: string; tokens?: number[] };
  children?: N[];
};

const text = (value: string): N => ({ type: "text", value });
const para = (...children: N[]): N => ({ type: "paragraph", children });
const keyed = (key: string, ...children: N[]): N => ({
  type: "step",
  data: { key },
  children,
});
const root = (...children: N[]): N => ({ type: "root", children });

const roundTrip = (from: unknown, to: unknown) => {
  const ops = diffTrees(from, to);
  expect(applyStatepatch(from, ops)).toEqual(to);
  return ops;
};

describe("diffTrees", () => {
  it("returns no operations for the same tree", () => {
    const tree = root(para(text("a")));
    expect(diffTrees(tree, tree)).toEqual([]);
    expect(diffTrees(tree, structuredClone(tree))).toEqual([]);
  });

  it("streams growing text as one add at the string's end", () => {
    const ops = roundTrip(
      root(para(text("Hello 😀"))),
      root(para(text("Hello 😀, world"))),
    );
    expect(ops).toEqual([
      {
        op: "add",
        path: ["children", 0, "children", 0, "value", 7],
        value: ", world",
      },
    ]);
  });

  it("streams new children and tokens as adds at the list's end", () => {
    const code = (tokens: number[]): N => ({
      type: "code",
      value: "x",
      data: { tokens },
    });
    const ops = roundTrip(
      root(para(text("a")), code([0, 1, 3])),
      root(para(text("a")), code([0, 1, 3, 1, 2, 5]), para(text("b"))),
    );
    expect(ops).toEqual([
      { op: "add", path: ["children", 1, "data", "tokens", 3], value: 1 },
      { op: "add", path: ["children", 1, "data", "tokens", 4], value: 2 },
      { op: "add", path: ["children", 1, "data", "tokens", 5], value: 5 },
      { op: "add", path: ["children", 2], value: para(text("b")) },
    ]);
  });

  it("inserts and removes keyed children without rewriting their siblings", () => {
    const a = keyed("a", text("A"));
    const b = keyed("b", text("B"));
    const c = keyed("c", text("C"));
    expect(roundTrip(root(a, c), root(a, b, c))).toEqual([
      { op: "add", path: ["children", 1], value: b },
    ]);
    expect(roundTrip(root(a, b, c), root(a, c))).toEqual([
      { op: "remove", path: ["children", 1] },
    ]);
  });

  it("matches nodes by another key when asked", () => {
    const step = (id: string) => ({ type: "step", id, children: [] });
    const ops = diffTrees(
      root(step("1") as N, step("2") as N, step("3") as N),
      root(step("1") as N, step("3") as N),
      { key: (node) => node.id },
    );
    expect(ops).toEqual([{ op: "remove", path: ["children", 1] }]);
  });

  it("replaces a node whose type or key changed", () => {
    expect(
      roundTrip(root(keyed("a", text("A"))), root(keyed("b", text("A")))),
    ).toEqual([
      { op: "replace", path: ["children", 0], value: keyed("b", text("A")) },
    ]);
    expect(roundTrip(root(text("a")), root(para()))).toEqual([
      { op: "replace", path: ["children", 0], value: para() },
    ]);
  });

  it("replaces text that changed other than at its end", () => {
    expect(roundTrip(text("abc"), text("abd"))).toEqual([
      { op: "replace", path: ["value"], value: "abd" },
    ]);
  });

  it("sets and removes fields", () => {
    expect(
      roundTrip(
        { type: "code", value: "x", lang: "js" },
        { type: "code", value: "x", meta: "title" },
      ),
    ).toEqual([
      { op: "remove", path: ["lang"] },
      { op: "replace", path: ["meta"], value: "title" },
    ]);
  });

  it("ignores inherited enumerable fields on both sides", () => {
    const from = Object.assign(Object.create({ previous: 1 }), { value: "a" });
    const to = Object.assign(Object.create({ next: 2 }), { value: "ab" });
    expect(diffTrees(from, to)).toEqual([
      { op: "add", path: ["value", 1], value: "b" },
    ]);
  });

  it("matches nodes by their own type and data key", () => {
    const node = Object.assign(Object.create({ type: "other" }), {
      data: Object.create({ key: "inherited" }),
      value: "a",
    });
    expect(diffTrees([node], [{ data: {}, value: "ab" }])).toEqual([
      { op: "add", path: [0, "value", 1], value: "b" },
    ]);
  });

  it("sets and removes fields named like Object.prototype members", () => {
    expect(
      roundTrip(
        { type: "x", toString: "a", constructor: "b" },
        { type: "x", valueOf: "c" },
      ),
    ).toEqual([
      { op: "remove", path: ["toString"] },
      { op: "remove", path: ["constructor"] },
      { op: "replace", path: ["valueOf"], value: "c" },
    ]);
  });

  it("sets a field named __proto__ as a field", () => {
    const to = JSON.parse('{"type":"x","__proto__":{"a":1}}');
    const ops = diffTrees({ type: "x" }, to);
    expect(ops).toEqual([
      { op: "replace", path: ["__proto__"], value: { a: 1 } },
    ]);
    const next = applyStatepatch({ type: "x" }, ops);
    expect(Object.getPrototypeOf(next)).toBe(Object.prototype);
    expect(JSON.stringify(next)).toBe(JSON.stringify(to));
  });

  it("replaces a small node whole when that is smaller than its field changes", () => {
    const from = root({
      type: "x",
      data: { a: 1, b: 2, c: 3, d: 4 },
    } as N);
    const to = root({ type: "x", data: { a: 5, b: 6, c: 7, d: 8 } } as N);
    expect(roundTrip(from, to)).toEqual([
      {
        op: "replace",
        path: ["children", 0, "data"],
        value: to.children![0]!.data,
      },
    ]);
  });

  it("ignores inherited fields when sizing a whole replacement", () => {
    const shared = Object.create({ extra: "x".repeat(500) });
    const data = { a: 3, b: 4, shared };
    const ops = diffTrees({ data: { a: 1, b: 2, shared } }, { data });
    expect(ops).toEqual([{ op: "replace", path: ["data"], value: data }]);
  });

  it("replaces the root when it changes kind", () => {
    expect(roundTrip(root(), [1])).toEqual([
      { op: "replace", path: [], value: [1] },
    ]);
    expect(roundTrip("ab", "abc")).toEqual([
      { op: "add", path: [2], value: "c" },
    ]);
  });

  it("reads little of the subtrees two snapshots share", () => {
    let reads = 0;
    const count = <T extends object>(value: T): T =>
      new Proxy(value, {
        get: (target, key, receiver) => {
          reads++;
          const v = Reflect.get(target, key, receiver);
          return typeof v === "object" && v !== null ? count(v) : v;
        },
      });
    const shared = count(
      root(
        ...Array.from({ length: 1000 }, (_, i) =>
          keyed(`s${i}`, text("x".repeat(100))),
        ),
      ),
    );
    const from = root(shared, keyed("tail", text("a")));
    const grown = diffTrees(from, root(shared, keyed("tail", text("ab"))));
    expect(grown).toEqual([
      {
        op: "add",
        path: ["children", 1, "children", 0, "value", 1],
        value: "b",
      },
    ]);
    expect(reads).toBe(0);
    diffTrees(from, root(shared, keyed("tail", { type: "code", value: "a" })));
    expect(reads).toBeLessThan(50);
  });
});

/** A small seeded generator, so a failing case can be replayed. */
const random = (seed: number) => () => {
  seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
  return seed / 2_147_483_648;
};

const WORDS = ["", "a", "bc", "😀", "é", "long text"];
const TYPES = ["text", "paragraph", "step", "call"];

const randomNode = (next: () => number, depth: number): N => {
  const pick = <T>(list: readonly T[]) =>
    list[Math.floor(next() * list.length)]!;
  const node: N = { type: pick(TYPES) };
  if (next() < 0.4) node.value = pick(WORDS);
  if (next() < 0.4) node.data = { key: pick(["a", "b", "c"]) };
  if (next() < 0.3)
    (node.data ??= {}).tokens = [1, 2, 3].slice(0, pick([0, 1, 2, 3]));
  if (depth > 0 && next() < 0.7) {
    node.children = [];
    const count = Math.floor(next() * 4);
    for (let i = 0; i < count; i++)
      node.children.push(randomNode(next, depth - 1));
  }
  return node;
};

/** `tree` after a few random edits, sharing the nodes they don't reach. */
const mutate = (tree: N, next: () => number): N => {
  const copy: N = { ...tree };
  const r = next();
  if (r < 0.2 && copy.value !== undefined)
    copy.value += WORDS[Math.floor(next() * WORDS.length)];
  else if (r < 0.3) copy.value = WORDS[Math.floor(next() * WORDS.length)]!;
  else if (r < 0.35) delete copy.value;
  else if (r < 0.45 && copy.data?.tokens)
    copy.data = { ...copy.data, tokens: [...copy.data.tokens, 9] };
  else if (r < 0.5) copy.type = TYPES[Math.floor(next() * TYPES.length)]!;
  if (copy.children) {
    const children = [...copy.children];
    const op = next();
    if (op < 0.25) children.push(randomNode(next, 2));
    else if (op < 0.4 && children.length)
      children.splice(Math.floor(next() * children.length), 1);
    else if (op < 0.5)
      children.splice(
        Math.floor(next() * (children.length + 1)),
        0,
        randomNode(next, 1),
      );
    copy.children = children.map((child) =>
      next() < 0.4 ? mutate(child, next) : child,
    );
  }
  return copy;
};

describe("diffTrees on values JSON leaves out", () => {
  it("treats undefined fields as absent and undefined list items as null", () => {
    expect(
      diffTrees({ a: undefined, b: 1 }, { a: undefined, b: 1, c: undefined }),
    ).toEqual([]);
    expect(
      roundTrip({ list: [1, 2] }, { list: [undefined, 2, undefined] }),
    ).toHaveLength(1);
    const ops = diffTrees({ list: [1, 2] }, { list: [3, 2, undefined] });
    expect(
      applyStatepatch({ list: [1, 2] }, JSON.parse(JSON.stringify(ops))),
    ).toEqual({ list: [3, 2, null] });
    expect(diffTrees({ a: 1 }, undefined)).toEqual([
      { op: "replace", path: [], value: null },
    ]);
  });

  it("sizes nested lists and objects with holes when choosing to replace", () => {
    const big = {
      type: "x",
      data: { a: [1, undefined, "s"], b: { c: undefined, d: "e" }, n: 1 },
    };
    const next = {
      type: "x",
      data: { a: [2, undefined, "t"], b: { c: undefined, d: "f" }, n: 2 },
    };
    roundTrip(root(big as N), root(next as N));
  });

  it("diffs lists of lists and of plain values", () => {
    expect(roundTrip([[1], 2, "a"], [[1, 3], 4, "ab", [5]])).toEqual([
      { op: "add", path: [0, 1], value: 3 },
      { op: "replace", path: [1], value: 4 },
      { op: "replace", path: [2], value: "ab" },
      { op: "add", path: [3], value: [5] },
    ]);
    roundTrip([[1], { type: "a" }], [{ type: "a" }, [1]]);
  });

  it("counts a lone surrogate as one code point", () => {
    expect(diffTrees("a\uD800", "a\uD800b")).toEqual([
      { op: "add", path: [2], value: "b" },
    ]);
  });
});

describe("diffTrees round trip", () => {
  it("turns any tree into any edit of it", () => {
    for (let seed = 1; seed <= 2000; seed++) {
      const next = random(seed);
      const from = randomNode(next, 3);
      const to = mutate(from, next);
      const fromBefore = structuredClone(from);
      const ops = diffTrees(from, to);
      expect(applyStatepatch(from, ops), `seed ${seed}`).toEqual(to);
      expect(from, `seed ${seed} changed its input`).toEqual(fromBefore);
      expect(
        applyStatepatch(structuredClone(from), JSON.parse(JSON.stringify(ops))),
        `seed ${seed} over JSON`,
      ).toEqual(to);
    }
  });

  it("turns any tree into any other tree", () => {
    for (let seed = 1; seed <= 500; seed++) {
      const next = random(seed);
      const from = randomNode(next, 3);
      const to = randomNode(next, 3);
      expect(
        applyStatepatch(from, diffTrees(from, to)),
        `seed ${seed}`,
      ).toEqual(to);
    }
  });

  it("sends a growing text as appends only, however it is cut", () => {
    const full = "The quick 😀 brown fox jumps over the lazy dog. Ünïcödé.";
    let tree = root(para(text("")));
    const next = random(7);
    let at = 0;
    while (at < full.length) {
      at = Math.min(full.length, at + 1 + Math.floor(next() * 6));
      if (/[\uD800-\uDBFF]/.test(full[at - 1]!)) at++;
      const grown = root(para(text(full.slice(0, at))));
      const ops = diffTrees(tree, grown);
      expect(ops).toHaveLength(1);
      expect(ops[0]!.op).toBe("add");
      tree = applyStatepatch(tree, ops);
    }
    expect(tree).toEqual(root(para(text(full))));
  });
});
