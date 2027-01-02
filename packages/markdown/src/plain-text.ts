import type { InlineNode } from "./ast";

/**
 * The text inline nodes show, an image as its `alt`. Raw HTML counts as text unless `html` is false.
 *
 * Experimental: any release can change it.
 */
export const plainText = (
  nodes: readonly InlineNode[],
  options: { html?: boolean } = {},
): string =>
  nodes
    .map((node) => {
      switch (node.type) {
        case "text":
        case "codeSpan":
        case "mathInline":
          return node.value;
        case "htmlInline":
          return options.html === false ? "" : node.value;
        case "image":
          return node.alt;
        case "softBreak":
        case "hardBreak":
          return "\n";
        default:
          return plainText(node.children, options);
      }
    })
    .join("");
