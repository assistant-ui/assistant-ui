import type { Element, ElementContent, Root, RootContent } from "hast";
import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmFromMarkdown } from "mdast-util-gfm";
import { toHast } from "mdast-util-to-hast";
import { gfm } from "micromark-extension-gfm";
import type { Code, Plain, Prose } from "./nodes.ts";

interface MdastNode {
  type: string;
  value?: string;
  children?: MdastNode[];
  [key: string]: unknown;
}

export const countLines = (text: string) =>
  text === "" ? 0 : text.replace(/\n$/, "").split("\n").length;

/** Only absolute http(s) and mailto links: a run's text is someone else's words. */
const safeUrl = (url: string) =>
  /^(?:https?:|mailto:)/i.test(url.trim()) ? url : "";

const MICROMARK = [gfm({ singleTilde: false })];
const MDAST = [gfmFromMarkdown()];

/** mdast as a transcript draws it: no positions, references resolved, raw HTML out, unsafe URLs emptied, code trimmed. */
function tidyMdast(root: MdastNode): MdastNode {
  const definitions = new Map<string, { url: string; title?: string }>();
  const collect = (node: MdastNode) => {
    if (node.type === "definition") {
      const id = String(node["identifier"] ?? "").toLowerCase();
      if (!definitions.has(id))
        definitions.set(id, {
          url: String(node["url"] ?? ""),
          ...(typeof node["title"] === "string" && { title: node["title"] }),
        });
    }
    node.children?.forEach(collect);
  };
  collect(root);
  const walk = (node: MdastNode): MdastNode | undefined => {
    if (node.type === "html" || node.type === "definition") return undefined;
    const { position: _position, ...rest } = node as MdastNode & {
      position?: unknown;
    };
    let out: MdastNode = rest;
    if (node.type === "linkReference" || node.type === "imageReference") {
      const def = definitions.get(
        String(node["identifier"] ?? "").toLowerCase(),
      );
      out =
        node.type === "linkReference"
          ? {
              type: "link",
              url: def?.url ?? "",
              ...(def?.title !== undefined && { title: def.title }),
              children: node.children ?? [],
            }
          : { type: "image", url: def?.url ?? "", alt: node["alt"] ?? "" };
    }
    if (out.type === "link" || out.type === "image") {
      out = { ...out, url: safeUrl(String(out["url"] ?? "")) };
    }
    if (out.type === "code") {
      const lang = /^([\w+#.-]+)/.exec(String(node["lang"] ?? ""))?.[1];
      out = {
        type: "code",
        lang: lang ?? "text",
        value: String(node.value ?? "").trim(),
      };
    }
    if (out.children) {
      out.children = out.children
        .map(walk)
        .filter((child): child is MdastNode => child !== undefined);
    }
    return out;
  };
  return walk(root)!;
}

/** Elements whose children mdast-util-to-hast separates with a newline, which draws nothing between blocks. */
const BLOCKS = new Set([
  "blockquote",
  "li",
  "ol",
  "ul",
  "table",
  "thead",
  "tbody",
  "tr",
  "section",
]);

/** Drops the newlines between blocks, and a code block's last one. */
function tidyHast<T extends Root | Element>(node: T): T {
  const between = node.type === "root" || BLOCKS.has(node.tagName);
  const children: (RootContent | ElementContent)[] = [];
  for (const child of node.children) {
    if (between && child.type === "text" && child.value === "\n") continue;
    if (child.type === "element") {
      if (child.tagName === "code") {
        const last = child.children.at(-1);
        if (last?.type === "text") last.value = last.value.replace(/\n$/, "");
      } else tidyHast(child);
    }
    children.push(child);
  }
  node.children = children as T["children"];
  return node;
}

/** Markdown as hast. */
export function proseOf(text: string): Prose {
  const mdast = tidyMdast(
    fromMarkdown(text, {
      extensions: MICROMARK,
      mdastExtensions: MDAST,
    }) as unknown as MdastNode,
  );
  const hast = tidyHast(
    toHast(mdast as unknown as Parameters<typeof toHast>[0]) as Root,
  );
  return {
    type: "root",
    children: hast.children,
    data: { lines: countLines(text), chars: text.length },
  };
}

/** Text as written, as hast. */
export const plainOf = (text: string): Plain => ({
  type: "root",
  children: text ? [{ type: "text", value: text }] : [],
});

/** A code element in `lang`, or with no language. */
export const codeOf = (value: string, lang?: string): Code => ({
  type: "element",
  tagName: "code",
  properties: lang ? { className: [`language-${lang}`] } : {},
  children: [{ type: "text", value }],
});

/** A code element's language, from its `language-xx` class. */
export function languageOf(node: Element): string | undefined {
  const className = node.properties["className"];
  const classes = Array.isArray(className) ? className : [];
  for (const name of classes) {
    if (typeof name === "string" && name.startsWith("language-"))
      return name.slice("language-".length);
  }
  return undefined;
}
