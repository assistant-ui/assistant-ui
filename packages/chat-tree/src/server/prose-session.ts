import {
  createMarkdownSession,
  type BlockNode,
  type InlineNode,
  type ListItemNode,
  type TableNode,
} from "@assistant-ui/markdown";
import type { Element, ElementContent, Properties } from "hast";
import { highlightCodes, safeUrl } from "./prose.ts";

const h = (
  tagName: string,
  properties: Properties,
  children: ElementContent[] = [],
): Element => ({ type: "element", tagName, properties, children });

const text = (value: string): ElementContent => ({ type: "text", value });

function inline(nodes: readonly InlineNode[]): ElementContent[] {
  return nodes.map((node): ElementContent => {
    switch (node.type) {
      case "text":
      case "htmlInline":
        return text(node.value);
      case "softBreak":
        return text("\n");
      case "hardBreak":
        return h("br", {});
      case "emphasis":
        return h("em", {}, inline(node.children));
      case "strong":
        return h("strong", {}, inline(node.children));
      case "strikethrough":
        return h("del", {}, inline(node.children));
      case "codeSpan":
        return h("code", {}, [text(node.value)]);
      case "mathInline":
        return h("code", { className: ["language-math", "math-inline"] }, [
          text(node.value),
        ]);
      case "link":
        return h(
          "a",
          {
            href: safeUrl(node.url),
            ...(node.title !== undefined && { title: node.title }),
          },
          inline(node.children),
        );
      case "image":
        return h("img", {
          src: safeUrl(node.url),
          alt: node.alt,
          ...(node.title !== undefined && { title: node.title }),
        });
    }
  });
}

function item(node: ListItemNode, tight: boolean): Element {
  const children = node.children.flatMap((child) =>
    tight && child.type === "paragraph"
      ? inline(child.children)
      : [block(child)],
  );
  if (node.checked === undefined) return h("li", {}, children);
  return h("li", { className: ["task-list-item"] }, [
    h("input", { type: "checkbox", checked: node.checked, disabled: true }),
    text(" "),
    ...children,
  ]);
}

function table(node: TableNode): Element {
  const row = (cells: TableNode["children"][number], tag: "th" | "td") =>
    h(
      "tr",
      {},
      cells.children.map((cell, i) =>
        h(
          tag,
          node.align[i] ? { align: node.align[i] } : {},
          inline(cell.children),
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
}

function block(node: BlockNode): ElementContent {
  switch (node.type) {
    case "paragraph":
      return h("p", {}, inline(node.children));
    case "heading":
      return h(`h${node.depth}`, {}, inline(node.children));
    case "thematicBreak":
      return h("hr", {});
    case "blockquote":
      return h("blockquote", {}, node.children.map(block));
    case "list":
      return h(
        node.ordered ? "ol" : "ul",
        node.ordered && node.start !== undefined && node.start !== 1
          ? { start: node.start }
          : {},
        node.children.map((child) => item(child, node.tight)),
      );
    case "codeBlock":
      return h("pre", {}, [
        h("code", node.lang ? { className: [`language-${node.lang}`] } : {}, [
          text(node.value.replace(/\n$/, "")),
        ]),
      ]);
    case "mathBlock":
      return h("pre", {}, [
        h("code", { className: ["language-math", "math-display"] }, [
          text(node.value.replace(/\n$/, "")),
        ]),
      ]);
    case "htmlBlock":
      return h("p", {}, [text(node.value.replace(/\n$/, ""))]);
    case "table":
      return table(node);
  }
}

/**
 * One text's markdown as hast, using `@assistant-ui/markdown`'s session: on
 * each call only the blocks that can still change are parsed again, and a
 * settled block keeps its object, so its hast is made and highlighted once
 * and the diff skips it. Syntax left open at the end (`**bold`) draws closed.
 */
export function proseSession(): (
  markdown: string,
) => Promise<ElementContent[]> {
  const session = createMarkdownSession();
  const made = new WeakMap<BlockNode, ElementContent>();
  return async (markdown) => {
    const fresh: ElementContent[] = [];
    const out = session.update(markdown).children.map((node) => {
      let hast = made.get(node);
      if (!hast) {
        made.set(node, (hast = block(node)));
        fresh.push(hast);
      }
      return hast;
    });
    await highlightCodes(fresh);
    return out;
  };
}
