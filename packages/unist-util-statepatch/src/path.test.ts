import type { Node } from "unist";
import { describe, expect, it } from "vitest";
import { applyStatepatch } from "./apply.ts";
import {
  fromStatepatchPath,
  indexPath,
  keyPath,
  nodeAt,
  toStatepatchPath,
} from "./path.ts";
import { appendText, insertChild, setField } from "./produce.ts";

const tree: Node = {
  type: "trajectory",
  children: [
    {
      type: "step",
      data: { key: "s1" },
      children: [{ type: "text", value: "Hi" }],
    },
    {
      type: "step",
      data: { key: "s2" },
      children: [
        { type: "call", data: { key: "c1" }, children: [] },
        { type: "text", value: "😀" },
      ],
    },
  ],
} as Node;

describe("paths", () => {
  it("maps child indexes to statepatch paths and back", () => {
    const path = toStatepatchPath([1, 0], ["data", "key"]);
    expect(path).toEqual(["children", 1, "children", 0, "data", "key"]);
    expect(fromStatepatchPath(path)).toEqual({
      indexes: [1, 0],
      field: ["data", "key"],
    });
    expect(fromStatepatchPath(["children", 2, "value", 4])).toEqual({
      indexes: [2],
      field: ["value", 4],
    });
    expect(fromStatepatchPath([])).toEqual({ indexes: [], field: [] });
  });

  it("maps data.key paths to child indexes and back", () => {
    expect(indexPath(tree, ["s2", "c1"])).toEqual([1, 0]);
    expect(indexPath(tree, [])).toEqual([]);
    expect(indexPath(tree, ["s3"])).toBeUndefined();
    expect(indexPath(tree, ["s1", "c1"])).toBeUndefined();
    expect(keyPath(tree, [1, 0])).toEqual(["s2", "c1"]);
    expect(keyPath(tree, [1, 1])).toBeUndefined();
    expect(keyPath(tree, [4])).toBeUndefined();
  });

  it("finds the node at child indexes", () => {
    expect(nodeAt(tree, [1, 1])).toEqual({ type: "text", value: "😀" });
    expect(nodeAt(tree, [0, 0, 0])).toBeUndefined();
  });
});

describe("producer helpers", () => {
  it("appends text at the node's end in code points", () => {
    const op = appendText(tree, [1, 1], "!");
    expect(op).toEqual({
      op: "add",
      path: ["children", 1, "children", 1, "value", 1],
      value: "!",
    });
    expect(nodeAt(applyStatepatch(tree, [op]), [1, 1])).toEqual({
      type: "text",
      value: "😀!",
    });
    expect(() => appendText(tree, [1], "x")).toThrow(/no text node/);
  });

  it("inserts a child at the end or before an index", () => {
    const child = { type: "text", value: "x" };
    expect(insertChild(tree, [1, 0], child)).toEqual({
      op: "add",
      path: ["children", 1, "children", 0, "children", 0],
      value: child,
    });
    expect(insertChild(tree, [], child, 1)).toEqual({
      op: "add",
      path: ["children", 1],
      value: child,
    });
    expect(() => insertChild(tree, [0, 0], child)).toThrow(/no parent/);
  });

  it("sets and removes a field", () => {
    expect(setField([0], "status", "done")).toEqual({
      op: "replace",
      path: ["children", 0, "status"],
      value: "done",
    });
    expect(setField([0], ["data", "key"], undefined)).toEqual({
      op: "remove",
      path: ["children", 0, "data", "key"],
    });
  });
});
