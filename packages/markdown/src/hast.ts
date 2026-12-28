import type { Element, ElementContent, Properties } from "hast";
import type {
  BlockNode,
  FootnoteDefinitionNode,
  InlineNode,
  ListItemNode,
  ListNode,
  RootNode,
  TableNode,
} from "./ast";
import { plainText } from "./plain-text";
import { createSession, type MarkdownSessionUpdateOptions } from "./session";
import { createMarkdownItTokenizer } from "./tokenizer/markdown-it";
import type { Tokenizer } from "./tokenizer/types";

/** Experimental: any release can change it. */
export type MarkdownHastOptions = {
  /** Whether a link or image may point at `url`, after the parser's own URL check; one it may not draws as plain text, as written. */
  allowUrl?: (url: string) => boolean;
  /** Starts the ids footnotes link between; give each text drawn on one page its own, or their `[^1]`s link to the first. Defaults to `user-content-`. */
  idPrefix?: string;
};

/** Experimental: any release can change it. */
export type MarkdownHastUpdate = {
  /** The text's blocks as hast; a settled block keeps its objects from the update before, unless the text has reference or footnote definitions, which are parsed whole. */
  children: ElementContent[];
  /** The blocks in `children` made by this update, for work done once per block, such as highlighting code. */
  fresh: ElementContent[];
};

/** Experimental: any release can change it. */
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

const tokenizers = new WeakMap<(url: string) => boolean, Tokenizer>();
const markdownTokenizer = createMarkdownItTokenizer({
  extensions: true,
  footnotes: true,
});

const tokenizerOf = ({ allowUrl }: MarkdownHastOptions): Tokenizer => {
  if (!allowUrl) return markdownTokenizer;
  let tokenizer = tokenizers.get(allowUrl);
  if (!tokenizer)
    tokenizers.set(
      allowUrl,
      (tokenizer = createMarkdownItTokenizer({
        extensions: true,
        footnotes: true,
        allowUrl,
      })),
    );
  return tokenizer;
};

const inline = (
  nodes: readonly InlineNode[],
  prefix: string,
): ElementContent[] => {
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
        out.push(h("em", {}, inline(node.children, prefix)));
        break;
      case "strong":
        out.push(h("strong", {}, inline(node.children, prefix)));
        break;
      case "strikethrough":
        out.push(h("del", {}, inline(node.children, prefix)));
        break;
      case "codeSpan":
        out.push(h("code", {}, [text(node.value)]));
        break;
      case "mathInline":
        out.push(
          h("code", { className: ["language-math", "math-inline"] }, [
            text(node.value),
          ]),
        );
        break;
      case "link":
        if (node.footnote) {
          const { id, number, occurrence } = node.footnote;
          out.push(
            h("sup", {}, [
              h(
                "a",
                {
                  href: `#${prefix}fn-${id}`,
                  id: `${prefix}fnref-${id}${occurrence > 1 ? `-${occurrence}` : ""}`,
                  dataFootnoteRef: true,
                  ariaDescribedBy: [`${prefix}footnote-label`],
                },
                [text(String(number))],
              ),
            ]),
          );
          break;
        }
        out.push(
          h(
            "a",
            {
              href: node.url,
              ...(node.title !== undefined && { title: node.title }),
            },
            inline(node.children, prefix),
          ),
        );
        break;
      case "image":
        out.push(
          h("img", {
            src: node.url,
            alt: node.alt,
            ...(node.title !== undefined && { title: node.title }),
          }),
        );
        break;
    }
  }
  return out;
};

const item = (node: ListItemNode, tight: boolean, prefix: string): Element => {
  const children = node.children.flatMap((child) => block(child, prefix));
  if (node.checked !== undefined) {
    const [first] = node.children;
    const label =
      first?.type === "paragraph" && plainText(first.children, { html: false });
    let paragraph = children[0];
    if (paragraph?.type !== "element" || paragraph.tagName !== "p")
      children.unshift((paragraph = h("p")));
    if (paragraph.children.length) paragraph.children.unshift(text(" "));
    paragraph.children.unshift(
      h("input", {
        type: "checkbox",
        checked: node.checked,
        disabled: true,
        ...(label && { ariaLabel: label }),
      }),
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

const list = (node: ListNode, prefix: string): Element => {
  const properties: Properties = {};
  if (node.start !== undefined && node.start !== 1)
    properties["start"] = node.start;
  if (node.children.some((child) => child.checked !== undefined))
    properties["className"] = ["contains-task-list"];
  return h(
    node.ordered ? "ol" : "ul",
    properties,
    node.children.map((child) => item(child, node.tight, prefix)),
  );
};

const table = (node: TableNode, prefix: string): Element => {
  const row = (cells: TableNode["children"][number], tag: "th" | "td") =>
    h(
      "tr",
      {},
      node.align.map((align, i) =>
        h(
          tag,
          align ? { align } : {},
          inline(cells.children[i]?.children ?? [], prefix),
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

/** The shape mdast-util-to-hast gives, without the newlines it puts between blocks, and with raw HTML left out. */
const block = (node: BlockNode, prefix: string): ElementContent[] => {
  switch (node.type) {
    case "paragraph":
      return [h("p", {}, inline(node.children, prefix))];
    case "heading":
      return [h(`h${node.depth}`, {}, inline(node.children, prefix))];
    case "thematicBreak":
      return [h("hr")];
    case "blockquote":
      return [
        h(
          "blockquote",
          {},
          node.children.flatMap((child) => block(child, prefix)),
        ),
      ];
    case "list":
      return [list(node, prefix)];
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
      return [table(node, prefix)];
  }
};

/** GFM's footnote section, as mdast-util-to-hast draws it: each note, then links back to its references. */
const footnoteSection = (
  notes: FootnoteDefinitionNode[],
  prefix: string,
): Element =>
  h("section", { dataFootnotes: true, className: ["footnotes"] }, [
    h("h2", { className: ["sr-only"], id: `${prefix}footnote-label` }, [
      text("Footnotes"),
    ]),
    h(
      "ol",
      {},
      notes.map((note, index) => {
        const children = note.children.flatMap((child) => block(child, prefix));
        const backReferences: ElementContent[] = [];
        for (let n = 1; n <= note.references; n++) {
          const suffix = n > 1 ? `-${n}` : "";
          if (n > 1) backReferences.push(text(" "));
          backReferences.push(
            h(
              "a",
              {
                href: `#${prefix}fnref-${note.id}${suffix}`,
                dataFootnoteBackref: "",
                ariaLabel: `Back to reference ${index + 1}${suffix}`,
                className: ["data-footnote-backref"],
              },
              [text("↩"), ...(n > 1 ? [h("sup", {}, [text(String(n))])] : [])],
            ),
          );
        }
        const last = children.at(-1);
        if (last?.type === "element" && last.tagName === "p") {
          const tail = last.children.at(-1);
          if (tail?.type === "text") tail.value += " ";
          else last.children.push(text(" "));
          last.children.push(...backReferences);
        } else children.push(...backReferences);
        return h("li", { id: `${prefix}fn-${note.id}` }, children);
      }),
    ),
  ]);

/**
 * Markdown as hast elements, in the shape mdast-util-to-hast gives without the newlines between blocks. Raw HTML is left out.
 *
 * Experimental: any release can change it.
 */
export const markdownToHast = (
  text: string,
  options: MarkdownHastOptions = {},
): ElementContent[] => {
  const prefix = options.idPrefix ?? "user-content-";
  const { blocks, footnotes } = tokenizerOf(options).parse(text);
  return [
    ...blocks.flatMap((node) => block(node, prefix)),
    ...(footnotes ? [footnoteSection(footnotes, prefix)] : []),
  ];
};

/**
 * A streaming message as hast: each update parses with a `MarkdownSession`
 * and converts only the blocks it did not convert before, so a settled block
 * keeps its hast objects and a diff of two updates skips it.
 *
 * Experimental: any release can change it.
 */
export const createMarkdownHastSession = (
  options: MarkdownHastOptions = {},
): MarkdownHastSession => {
  const prefix = options.idPrefix ?? "user-content-";
  const session = createSession(tokenizerOf(options));
  const made = new WeakMap<BlockNode, ElementContent[]>();
  let notes: { of: RootNode["footnotes"]; hast: Element } | undefined;
  return {
    update(markdown, updateOptions) {
      const root = session.update(markdown, updateOptions);
      const fresh: ElementContent[] = [];
      const children = root.children.flatMap((node) => {
        let hast = made.get(node);
        if (!hast) {
          made.set(node, (hast = block(node, prefix)));
          fresh.push(...hast);
        }
        return hast;
      });
      if (root.footnotes) {
        if (notes?.of !== root.footnotes) {
          notes = {
            of: root.footnotes,
            hast: footnoteSection(root.footnotes, prefix),
          };
          fresh.push(notes.hast);
        }
        children.push(notes.hast);
      }
      return { children, fresh };
    },
  };
};
