// @vitest-environment jsdom
import { act, render } from "@testing-library/react";
import type { StatepatchOp } from "unist-util-statepatch";
import { describe, expect, it } from "vitest";
import { countingComponents } from "../__tests__/counting.tsx";
import { askWeather } from "../__tests__/run.ts";
import type { ConversationNode } from "../nodes.ts";
import { TreeRenderer } from "./renderer.tsx";
import { TreeStore } from "./store.ts";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const isAppend = (ops: StatepatchOp[]) =>
  ops.length === 1 &&
  ops[0]!.op === "add" &&
  typeof ops[0]!.value === "string" &&
  ops[0]!.path.at(-2) === "value";

describe("TreeRenderer", () => {
  it("draws the streamed tree as a fresh render of the final tree does, redrawing one node per text append", async () => {
    const { frames, conversation } = await askWeather();
    const store = new TreeStore<ConversationNode>();
    const { components, renders } = countingComponents();
    const view = render(<TreeRenderer tree={store} components={components} />);
    const perAppend: number[] = [];
    for (const ops of frames) {
      const before = renders.count;
      act(() => store.apply(ops));
      if (isAppend(ops)) perAppend.push(renders.count - before);
    }
    const fresh = render(
      <TreeRenderer tree={conversation.tree} components={components} />,
    );
    expect(view.container.innerHTML).toBe(fresh.container.innerHTML);
    expect(
      view.container.querySelector("code.language-ts span"),
    ).not.toBeNull();
    // An append to a paragraph's text redraws that text node alone; inside code, the code element.
    expect(perAppend.length).toBeGreaterThan(100);
    expect(Math.max(...perAppend)).toBe(1);
  });

  it("redraws only what a mount onto a held tree changes", async () => {
    const { conversation } = await askWeather();
    const store = new TreeStore<ConversationNode>();
    const { components, renders } = countingComponents();
    act(() => store.apply([{ op: "mount", value: conversation.tree }]));
    render(<TreeRenderer tree={store} components={components} />);
    const before = renders.count;
    act(() =>
      store.apply([
        { op: "mount", value: JSON.parse(JSON.stringify(conversation.tree)) },
      ]),
    );
    expect(renders.count).toBe(before);
  });

  it("moves later siblings when a child is inserted before them", () => {
    const tree = {
      type: "root",
      children: [
        {
          type: "element",
          tagName: "p",
          properties: {},
          children: [{ type: "text", value: "a" }],
        },
        {
          type: "element",
          tagName: "p",
          properties: {},
          children: [{ type: "text", value: "c" }],
        },
      ],
    };
    const store = new TreeStore(tree);
    const view = render(<TreeRenderer tree={store} />);
    act(() =>
      store.apply([
        {
          op: "add",
          path: ["children", 1],
          value: {
            type: "element",
            tagName: "p",
            properties: {},
            children: [{ type: "text", value: "b" }],
          },
        },
        {
          op: "add",
          path: ["children", 2, "children", 0, "value", 1],
          value: "!",
        },
      ]),
    );
    expect(view.container.innerHTML).toBe("<p>a</p><p>b</p><p>c!</p>");
  });
});
