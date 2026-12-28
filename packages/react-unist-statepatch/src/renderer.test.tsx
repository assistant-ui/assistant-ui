// @vitest-environment jsdom
import { act, render } from "@testing-library/react";
import type { Literal, Node, Parent } from "unist";
import { describe, expect, it } from "vitest";
import { hastComponents, hastNameOf, hastPropsOf } from "./hast.tsx";
import { TreeRenderer, type TreeComponentProps } from "./renderer.tsx";
import { TreeStore } from "./store.ts";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

/** A tree of no known vocabulary: lists of items holding words. */
const list = (...items: string[][]): Parent => ({
  type: "list",
  children: items.map((words) => ({
    type: "item",
    children: words.map((value) => ({ type: "word", value }) as Literal),
  })),
});

const counting = () => {
  const renders: string[] = [];
  const components = {
    list: ({ children }: TreeComponentProps) => {
      renders.push("list");
      return <ul>{children}</ul>;
    },
    item: ({ children }: TreeComponentProps) => {
      renders.push("item");
      return <li>{children}</li>;
    },
    word: ({ node }: TreeComponentProps<Literal>) => {
      renders.push(`word:${node.value}`);
      return <b>{String(node.value)}</b>;
    },
  };
  return { components, renders };
};

describe("TreeRenderer", () => {
  it("draws a tree by its node types, and a node with no component as its children or value", () => {
    const tree: Node = {
      type: "doc",
      children: [
        { type: "unknown", children: [{ type: "text", value: "plain " }] },
        list(["a", "b"]),
      ],
    } as Parent;
    const { components } = counting();
    const view = render(<TreeRenderer tree={tree} components={components} />);
    expect(view.container.innerHTML).toBe(
      "plain <ul><li><b>a</b><b>b</b></li></ul>",
    );
  });

  it("leaves a plain tree its owner's to change, and draws the next one whole", () => {
    const tree = list(["a"]);
    const { components } = counting();
    const view = render(<TreeRenderer tree={tree} components={components} />);
    tree.children.push(...list(["b"]).children);
    view.rerender(<TreeRenderer tree={{ ...tree }} components={components} />);
    expect(view.container.innerHTML).toBe(
      "<ul><li><b>a</b></li><li><b>b</b></li></ul>",
    );
  });

  it("redraws only the node an operation changed", () => {
    const store = new TreeStore(list(["a"], ["b"]));
    const { components, renders } = counting();
    const view = render(<TreeRenderer tree={store} components={components} />);
    renders.length = 0;

    act(() =>
      store.apply([
        {
          op: "add",
          path: ["children", 1, "children", 0, "value", 1],
          value: "c",
        },
      ]),
    );
    expect(renders).toEqual(["word:bc"]);

    renders.length = 0;
    act(() =>
      store.apply([
        {
          op: "add",
          path: ["children", 0, "children", 1],
          value: { type: "word", value: "z" },
        },
      ]),
    );
    expect(renders).toEqual(["item", "word:z"]);
    expect(view.container.innerHTML).toBe(
      "<ul><li><b>a</b><b>z</b></li><li><b>bc</b></li></ul>",
    );
  });

  it("redraws a deep component on any change under it", () => {
    const store = new TreeStore(list(["a"], ["b"]));
    const renders: string[] = [];
    const components = {
      item: ({ node }: TreeComponentProps<Parent>) => {
        renders.push("item");
        return (
          <li>{node.children.map((w) => (w as Literal).value).join("")}</li>
        );
      },
    };
    render(
      <TreeRenderer tree={store} components={components} deep={["item"]} />,
    );
    renders.length = 0;
    act(() =>
      store.apply([
        {
          op: "add",
          path: ["children", 1, "children", 0, "value", 1],
          value: "!",
        },
      ]),
    );
    expect(renders).toEqual(["item"]);
  });

  it("redraws nothing when a mount brings the tree it holds", () => {
    const store = new TreeStore(list(["a"], ["b"]));
    const { components, renders } = counting();
    render(<TreeRenderer tree={store} components={components} />);
    renders.length = 0;
    act(() => store.apply([{ op: "mount", value: list(["a"], ["b"]) }]));
    expect(renders).toEqual([]);
  });

  it("draws the subtree at `path`", () => {
    const store = new TreeStore(list(["a"], ["b"]));
    const { components } = counting();
    const view = render(
      <TreeRenderer tree={store} components={components} path="1" />,
    );
    expect(view.container.innerHTML).toBe("<li><b>b</b></li>");
  });

  it("draws hast with its tags and properties, and moves later siblings when a child is inserted before them", () => {
    const p = (text: string, properties = {}) => ({
      type: "element",
      tagName: "p",
      properties,
      children: [{ type: "text", value: text }],
    });
    const store = new TreeStore({
      type: "root",
      children: [p("a", { className: ["x", "y"], dataLine: 1 }), p("c")],
    });
    const view = render(
      <TreeRenderer
        tree={store}
        nameOf={hastNameOf}
        propsOf={hastPropsOf}
        components={hastComponents}
      />,
    );
    act(() =>
      store.apply([
        { op: "add", path: ["children", 1], value: p("b") },
        {
          op: "add",
          path: ["children", 2, "children", 0, "value", 1],
          value: "!",
        },
      ]),
    );
    expect(view.container.innerHTML).toBe(
      '<p class="x y" data-line="1">a</p><p>b</p><p>c!</p>',
    );
  });

  it("spells aria properties as their attributes, and opens only links off the page in a new tab", () => {
    const a = (href: string, properties = {}) => ({
      type: "element",
      tagName: "a",
      properties: { href, ...properties },
      children: [{ type: "text", value: "x" }],
    });
    const view = render(
      <TreeRenderer
        tree={
          new TreeStore({
            type: "root",
            children: [
              a("#fn-1", { ariaDescribedBy: ["label"], dataFootnoteRef: true }),
              a("https://a.example"),
            ],
          })
        }
        nameOf={hastNameOf}
        propsOf={hastPropsOf}
        components={hastComponents}
      />,
    );
    expect(view.container.innerHTML).toBe(
      '<a href="#fn-1" aria-describedby="label" data-footnote-ref="true">x</a>' +
        '<a href="https://a.example" target="_blank" rel="noopener noreferrer">x</a>',
    );
  });

  it("redraws a parent when one of its children is replaced by another node", () => {
    const store = new TreeStore(list(["a"], ["b"]));
    const { components, renders } = counting();
    render(<TreeRenderer tree={store} components={components} />);
    renders.length = 0;
    act(() =>
      store.apply([
        {
          op: "replace",
          path: ["children", 1],
          value: { type: "word", value: "z" },
        },
      ]),
    );
    expect(renders).toContain("list");
    expect(renders).toContain("word:z");
    expect(renders).not.toContain("word:a");
  });

  it("draws a node named like an object's own method, and a number, by the fallback", () => {
    const tree = {
      type: "constructor",
      children: [{ type: "count", value: 3 }],
    } as Node;
    expect(render(<TreeRenderer tree={tree} />).container.innerHTML).toBe("3");
  });

  it("unchecks a task's box, and keeps a table cell's alignment", () => {
    const el = (tagName: string, properties: object) => ({
      type: "element",
      tagName,
      properties,
      children: [],
    });
    const store = new TreeStore({
      type: "root",
      children: [el("input", { type: "checkbox", checked: true })],
    } as Node);
    const hast = {
      nameOf: hastNameOf,
      propsOf: hastPropsOf,
      components: hastComponents,
    };
    const view = render(<TreeRenderer tree={store} {...hast} />);
    const box = view.container.querySelector("input")!;
    expect(box.checked).toBe(true);
    act(() =>
      store.apply([
        {
          op: "replace",
          path: ["children", 0, "properties", "checked"],
          value: false,
        },
      ]),
    );
    expect(view.container.querySelector("input")!.checked).toBe(false);
    for (const [op, checked] of [
      [{ op: "replace", value: true }, true],
      [{ op: "remove" }, false],
    ] as const) {
      act(() =>
        store.apply([
          { ...op, path: ["children", 0, "properties", "checked"] },
        ]),
      );
      expect(view.container.querySelector("input")!.checked).toBe(checked);
    }
    expect(
      hastPropsOf(el("li", { ariaExpanded: false, hidden: false })),
    ).toEqual({ "aria-expanded": false });
    expect(hastPropsOf({ type: "element", tagName: "p" } as Node)).toEqual({});
    expect(hastPropsOf(el("td", { align: "right" }))).toEqual({
      align: "right",
    });
  });

  it("draws hostile hast without its handlers, markup, style or script URLs", () => {
    const el = (tagName: string, properties: object, children: Node[] = []) =>
      ({ type: "element", tagName, properties, children }) as Node;
    const view = render(
      <TreeRenderer
        tree={
          {
            type: "root",
            children: [
              el("p", {
                onClick: "alert(1)",
                style: "color:red",
                ref: "x",
                dangerouslySetInnerHTML: { __html: "<b>x</b>" },
              }),
              el("script", {}, [{ type: "text", value: "x" } as Node]),
              el("a", { href: " java\nscript:alert(1)" }),
              el("a", { href: "/docs?a=b:c" }),
              el("img", { src: "data:text/html,x", alt: "a" }),
              el("img", {
                src: "https://a.example/b.png",
                alt: "b",
                referrerPolicy: "unsafe-url",
              }),
            ],
          } as Node
        }
        nameOf={hastNameOf}
        propsOf={hastPropsOf}
        components={hastComponents}
      />,
    );
    // Attributes by name: React 18 and 19 write them in different orders.
    const drawn = [...view.container.children].map((child) => [
      child.tagName.toLowerCase(),
      Object.fromEntries(
        [...child.attributes].map(({ name, value }) => [name, value]),
      ),
    ]);
    const tab = { target: "_blank", rel: "noopener noreferrer" };
    expect(drawn).toEqual([
      ["p", {}],
      ["a", tab],
      ["a", { href: "/docs?a=b:c", ...tab }],
      ["img", { alt: "a", referrerpolicy: "no-referrer" }],
      [
        "img",
        {
          src: "https://a.example/b.png",
          alt: "b",
          referrerpolicy: "no-referrer",
        },
      ],
    ]);
    expect(view.container.textContent).toBe("x");
  });
});
