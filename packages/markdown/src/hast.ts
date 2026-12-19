import type { Element, ElementContent, Properties } from "hast";
import type {
  BlockNode,
  InlineNode,
  ListItemNode,
  ListNode,
  TableNode,
} from "./ast";
import { parseMarkdown } from "./parse";
import {
  createMarkdownSession,
  type MarkdownSessionUpdateOptions,
} from "./session";

export type MarkdownHastOptions = {
  /** Rewrites each link `href` and image `src`, after the parser's own URL check. */
  url?: (url: string) => string;
};

export type MarkdownHastUpdate = {
  /** The text's blocks as hast; a settled block keeps its objects from the update before. */
  children: ElementContent[];
  /** The blocks in `children` made by this update, for work done once per block, such as highlighting code. */
  fresh: ElementContent[];
};

export type MarkdownHastSession = {
  /** The full text of a message as hast, parsed as `MarkdownSession.update` parses it. */
  update(
    text: string,
    options?: MarkdownSessionUpdateOptions,
  ): MarkdownHastUpdate;
};

const h = (
  tagName: string,
  properties: Properties = {},
  children: ElementContent[] = [],
): Element => ({ type: "element", tagName, properties, children });

const text = (value: string): ElementContent => ({ type: "text", value });

/** The shape mdast-util-to-hast gives, without the newlines it puts between blocks, and with raw HTML left out. */
const converter = ({ url = (u) => u }: MarkdownHastOptions) => {
  const inline = (nodes: readonly InlineNode[]): ElementContent[] => {
    const out: ElementContent[] = [];
    // Adjacent text, a soft break's newline included, is one text node, as in mdast; a hard break's newline and raw HTML end one.
    let split = true;
    const push = (value: string) => {
      const last = out.at(-1);
      if (!split && last?.type === "text") last.value += value;
      else out.push(text(value));
      split = false;
    };
    for (const node of nodes) {
      switch (node.type) {
        case "text":
          push(node.value);
          break;
        case "softBreak":
          push("\n");
          break;
        case "hardBreak":
          out.push(h("br"), text("\n"));
          split = true;
          break;
        case "htmlInline":
          split = true;
          break;
        case "emphasis":
          out.push(h("em", {}, inline(node.children)));
          break;
        case "strong":
          out.push(h("strong", {}, inline(node.children)));
          break;
        case "strikethrough":
          out.push(h("del", {}, inline(node.children)));
          break;
        case "codeSpan":
          out.push(h("code", {}, [text(node.value)]));
          break;
        case "mathInline":
          out.push(
            h(
              "code",
              {
                className: [
                  "language-math",
                  node.display ? "math-display" : "math-inline",
                ],
              },
              [text(node.value)],
            ),
          );
          break;
        case "link":
          out.push(
            h(
              "a",
              {
                href: url(node.url),
                ...(node.title !== undefined && { title: node.title }),
              },
              inline(node.children),
            ),
          );
          break;
        case "image":
          out.push(
            h("img", {
              src: url(node.url),
              alt: node.alt,
              ...(node.title !== undefined && { title: node.title }),
            }),
          );
          break;
      }
    }
    return out;
  };

  const item = (node: ListItemNode, tight: boolean): Element => {
    const children = node.children.flatMap(block);
    if (node.checked !== undefined) {
      let paragraph = children[0];
      if (paragraph?.type !== "element" || paragraph.tagName !== "p")
        children.unshift((paragraph = h("p")));
      if (paragraph.children.length) paragraph.children.unshift(text(" "));
      paragraph.children.unshift(
        h("input", { type: "checkbox", checked: node.checked, disabled: true }),
      );
    }
    return h(
      "li",
      node.checked === undefined ? {} : { className: ["task-list-item"] },
      tight
        ? children.flatMap((child) =>
            child.type === "element" && child.tagName === "p"
              ? child.children
              : [child],
          )
        : children,
    );
  };

  const list = (node: ListNode): Element => {
    const properties: Properties = {};
    if (node.start !== undefined && node.start !== 1)
      properties["start"] = node.start;
    if (node.children.some((child) => child.checked !== undefined))
      properties["className"] = ["contains-task-list"];
    return h(
      node.ordered ? "ol" : "ul",
      properties,
      node.children.map((child) => item(child, node.tight)),
    );
  };

  const table = (node: TableNode): Element => {
    const row = (cells: TableNode["children"][number], tag: "th" | "td") =>
      h(
        "tr",
        {},
        node.align.map((align, i) =>
          h(
            tag,
            align ? { align } : {},
            inline(cells.children[i]?.children ?? []),
          ),
        ),
      );
    const [head, ...body] = node.children;
    return h("table", {}, [
      ...(head ? [h("thead", {}, [row(head, "th")])] : []),
      ...(body.length
        ? [
            h(
              "tbody",
              {},
              body.map((r) => row(r, "td")),
            ),
          ]
        : []),
    ]);
  };

  const block = (node: BlockNode): ElementContent[] => {
    switch (node.type) {
      case "paragraph":
        return [h("p", {}, inline(node.children))];
      case "heading":
        return [h(`h${node.depth}`, {}, inline(node.children))];
      case "thematicBreak":
        return [h("hr")];
      case "blockquote":
        return [h("blockquote", {}, node.children.flatMap(block))];
      case "list":
        return [list(node)];
      case "codeBlock": {
        const code = h(
          "code",
          node.lang ? { className: [`language-${node.lang}`] } : {},
          [text(node.value.replace(/\n$/, ""))],
        );
        if (node.meta) code.data = { meta: node.meta };
        return [h("pre", {}, [code])];
      }
      case "mathBlock":
        return [
          h("pre", {}, [
            h("code", { className: ["language-math", "math-display"] }, [
              text(node.value.replace(/\n$/, "")),
            ]),
          ]),
        ];
      case "htmlBlock":
        return [];
      case "table":
        return [table(node)];
    }
  };

  return block;
};

/** Markdown as hast elements, in the shape mdast-util-to-hast gives without the newlines between blocks. Raw HTML is left out. */
export const markdownToHast = (
  text: string,
  options: MarkdownHastOptions = {},
): ElementContent[] => parseMarkdown(text).children.flatMap(converter(options));

/**
 * A streaming message as hast: each update parses with a `MarkdownSession`
 * and converts only the blocks it did not convert before, so a settled block
 * keeps its hast objects and a diff of two updates skips it.
 */
export const createMarkdownHastSession = (
  options: MarkdownHastOptions = {},
): MarkdownHastSession => {
  const session = createMarkdownSession();
  const toHast = converter(options);
  const made = new WeakMap<BlockNode, ElementContent[]>();
  return {
    update(markdown, updateOptions) {
      const fresh: ElementContent[] = [];
      const children = session
        .update(markdown, updateOptions)
        .children.flatMap((node) => {
          let hast = made.get(node);
          if (!hast) {
            made.set(node, (hast = toHast(node)));
            fresh.push(...hast);
          }
          return hast;
        });
      return { children, fresh };
    },
  };
};
