// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { defineSafeHast } from "./safe-hast-element.ts";
import { safeUrl, type SafeHast, type SafeNode } from "./safe-hast.ts";
import { proseOf } from "./tree/markdown.ts";

const root = (...children: unknown[]) =>
  ({ type: "root", children }) as SafeHast;
const text = (value: string) => ({ type: "text", value }) as const;
const element = (
  tagName: string,
  properties: object = {},
  ...children: unknown[]
) => ({ type: "element", tagName, properties, children }) as SafeNode;
const prose = (markdown: string) => proseOf(markdown) as unknown as SafeHast;

const draw = (tree: SafeHast) => {
  const node = document.createElement("safe-hast");
  document.body.append(node);
  node.tree = tree;
  return node;
};

beforeAll(() => {
  defineSafeHast();
  defineSafeHast();
});
afterEach(() => document.body.replaceChildren());

describe("<safe-hast>", () => {
  it("draws markdown's hast", () => {
    const node = draw(
      prose("Fix **it**\n\n3. one\n4. two\n\n| a |\n| :-: |\n| b |"),
    );
    expect(node.innerHTML).toBe(
      "<p>Fix <strong>it</strong></p>" +
        '<ol start="3"><li>one</li><li>two</li></ol>' +
        '<div style="overflow-x: auto;"><table><thead><tr><th style="text-align: center;">a</th></tr></thead>' +
        '<tbody><tr><td style="text-align: center;">b</td></tr></tbody></table></div>',
    );
  });

  it("makes a table a named stop for the keyboard while it is wider than its box", () => {
    const resized = new Map<Element, () => void>();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        callback: () => void;
        constructor(callback: () => void) {
          this.callback = callback;
        }
        observe(element: Element) {
          resized.set(element, this.callback);
        }
      },
    );
    const node = draw(prose("| a |\n| - |\n| b |"));
    vi.unstubAllGlobals();
    const table = node.querySelector("table")!;
    const box = table.parentElement!;
    const resize = (element: Element, room: number, width: number) => {
      vi.spyOn(box, "clientWidth", "get").mockReturnValue(room);
      vi.spyOn(box, "scrollWidth", "get").mockReturnValue(width);
      resized.get(element)?.();
    };
    resize(table, 320, 480);
    expect(box.tabIndex).toBe(0);
    expect(box.getAttribute("role")).toBe("group");
    expect(box.title).toBe("Table");
    expect(box.hasAttribute("aria-label")).toBe(false);
    expect(table.getAttribute("title")).toBe("");
    resize(box, 480, 481);
    expect(box.tabIndex).toBe(-1);
    expect(box.getAttribute("role")).toBeNull();
    expect(box.title).toBe("");
  });

  it("colors code by its tokens' classes", () => {
    const node = draw(
      root({
        ...element("code", { className: ["language-ts"] }, text("let a")),
        data: { tokens: [0, 3, 2] },
      }),
    );
    const token = node.querySelector<HTMLElement>("code > span")!;
    expect(token.textContent).toBe("let");
    expect(node.textContent).toBe("let a");
  });

  it("reads code left to right on any page and lets prose follow it", () => {
    const node = draw(prose("```ts\nrun();\n```"));
    expect(node.querySelector("pre")!.dir).toBe("ltr");
    expect(node.querySelector("pre")!.style.textAlign).toBe("left");
    node.tree = prose("```text\nجاهز.\n```");
    expect(node.querySelector("pre")!.dir).toBe("");
    node.tree = prose("```\nجاهز.\n```");
    expect(node.querySelector("pre")!.dir).toBe("");
    expect(node.querySelector("pre")!.style.textAlign).toBe("");
  });

  it("draws what it doesn't know as its text, and takes no property but its own", () => {
    const node = draw(
      root(
        element("script", {}, text("alert(1)")),
        element("img", { src: "https://x.example/a.png" }),
        element(
          "p",
          { id: "x", className: ["fixed"], style: "top:0", onClick: "x()" },
          text("<b>words</b>"),
        ),
        { type: "raw", value: "<i>raw</i>" },
        { type: "comment", value: "c" },
      ),
    );
    expect(node.innerHTML).toBe("alert(1)<p>&lt;b&gt;words&lt;/b&gt;</p>");
  });

  it("draws a token class it can't read as plain", () => {
    const code = {
      ...element("code", {}, text("let a")),
      data: { tokens: [0, 3, "length", 1, 1, 999] },
    };
    expect(draw(root(element("pre", {}, code))).textContent).toBe("let a");
  });

  it.each([[[-2, 1, 2]], [[0, 9, 2]], [[2, 1, 2, -2, 2, 3]], [["x", 1, 2]]])(
    "keeps the whole text of code with tokens %j",
    (tokens) => {
      const code = { ...element("code", {}, text("hello")), data: { tokens } };
      expect(draw(root(code)).innerHTML).toBe("<code>hello</code>");
    },
  );

  it("draws what it can of a tree that lacks what hast requires, and again as it grows", () => {
    const broken = (value: unknown) =>
      root(
        null,
        { type: "text", value },
        { type: "element", tagName: "a" },
        { type: "element", tagName: "td", children: "x" },
        { type: "element", tagName: "script" },
        element("p", {}, text("Still here")),
      );
    const node = draw(broken(1));
    node.tree = broken(12);
    expect(node.textContent).toBe("12Still here");
  });

  it("links to an address as it was checked, and shows it", () => {
    const node = draw(
      root(
        element("a", { href: "https:x.example/a" }, text("a")),
        element("a", { href: "\u0001javascript:alert(1)" }, text("b")),
      ),
    );
    const [web, script] = node.querySelectorAll("a");
    expect(web!.getAttribute("href")).toBe("https://x.example/a");
    expect(web!.title).toBe("https://x.example/a");
    expect(web!.rel).toBe("noopener noreferrer");
    expect(script!.hasAttribute("href")).toBe(false);
  });

  it("keeps a selection in unchanged text as its tree grows", () => {
    const first = prose("# Title\n\nOne");
    const node = draw(first);
    const [title, words] = node.children;
    const word = words!.firstChild!;
    const selection = window.getSelection()!;
    selection.setBaseAndExtent(word, 3, word, 0);
    const grown = prose("# Title\n\nOne two\n\n- three");
    node.tree = {
      ...grown,
      children: [first.children[0]!, ...grown.children.slice(1)],
    };
    expect([...node.children].slice(0, 2)).toEqual([title, words]);
    expect(words!.firstChild).toBe(word);
    expect(node.innerHTML).toBe(
      "<h1>Title</h1><p>One two</p><ul><li>three</li></ul>",
    );
    expect(selection.toString()).toBe("One");
    node.tree = prose("# Title\n\nOne two &cop");
    node.tree = prose("# Title\n\nOne two &copy; **three");
    expect(words!.textContent).toBe("One two © **three");
    expect(selection.toString()).toBe("One");
    node.tree = prose("# Title\n\nOne two &copy; **three**");
    expect(node.querySelector("strong")?.textContent).toBe("three");
    expect(selection.toString()).toBe("One");
    node.tree = prose("Other");
    expect(node.innerHTML).toBe("<p>Other</p>");
  });

  it.each(["One two three", "One **two**"])(
    "doesn't throw after the page split its text: %s",
    (next) => {
      const node = draw(prose("One **two"));
      (node.querySelector("p")!.firstChild as Text).splitText(2);
      expect(() => (node.tree = prose(next))).not.toThrow();
    },
  );

  it("keeps a written tree's line breaks, and the page's own white-space for every other", () => {
    const written = { ...prose("One"), data: { written: true } } as SafeHast;
    const node = draw(prose("One"));
    expect(node.getAttribute("style")).toBeNull();
    node.style.whiteSpace = "nowrap";
    node.tree = prose("Two");
    expect(node.style.whiteSpace).toBe("nowrap");
    node.tree = written;
    expect(node.style.whiteSpace).toBe("pre-wrap");
    node.tree = { ...written };
    expect(node.style.whiteSpace).toBe("pre-wrap");
    node.tree = prose("Three");
    expect(node.style.whiteSpace).toBe("nowrap");
  });

  it("takes a tree set before it was in the page's registry, over a server's text", () => {
    const node = document.createElement("safe-hast");
    node.textContent = "from the server";
    Object.defineProperty(node, "tree", {
      value: prose("Hi"),
      configurable: true,
      writable: true,
    });
    document.body.append(node);
    expect(node.innerHTML).toBe("<p>Hi</p>");
  });
});

it("refuses in TypeScript what isn't in SafeHast", () => {
  const children: SafeNode[] = [];
  const nodes: SafeNode[] = [
    { type: "element", tagName: "ol", properties: { start: 3 }, children },
    {
      type: "element",
      tagName: "a",
      // @ts-expect-error A link has no style.
      properties: { href: "", style: "" },
      children,
    },
    // @ts-expect-error A list has no id.
    { type: "element", tagName: "ol", properties: { id: "x" }, children },
    {
      type: "element",
      tagName: "p",
      // @ts-expect-error A paragraph has no class.
      properties: { className: [""] },
      children,
    },
    // @ts-expect-error There are no pictures.
    { type: "element", tagName: "img", properties: {}, children },
  ];
  expect(nodes).toHaveLength(5);
});

describe("safeUrl", () => {
  it.each([
    ["https://a.example/x", "https://a.example/x"],
    ["mailto:a@b.example", "mailto:a@b.example"],
    ["java\nscript:alert(1)", undefined],
    ["data:text/html,x", undefined],
    ["file:///etc/hosts", undefined],
    ["/path", undefined],
    ["https://known.example@other.example/", undefined],
  ])("%j", (url, safe) => {
    expect(safeUrl(url)).toBe(safe);
  });
});
