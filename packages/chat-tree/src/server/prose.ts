import type { Element, ElementContent, Root, RootContent, Text } from "hast";
import { highlight, textOf } from "@assistant-ui/trajectory/tree";
import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmFromMarkdown } from "mdast-util-gfm";
import { mathFromMarkdown } from "mdast-util-math";
import { toHast } from "mdast-util-to-hast";
import { gfm } from "micromark-extension-gfm";
import { math } from "micromark-extension-math";

const MICROMARK = [gfm({ singleTilde: false }), math()];
const MDAST = [gfmFromMarkdown(), mathFromMarkdown()];

/** Only absolute http(s), mailto and same-page links: a model's text is not the app's. */
export const isSafeUrl = (url: unknown): boolean =>
  typeof url === "string" && /^(?:https?:|mailto:|#)/i.test(url.trim());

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

/** A link or image as its markdown was written, keeping a link's parsed label, as markdown-it leaves a link it refuses. */
function asWritten(element: Element, markdown: string): ElementContent[] {
  const start = element.position?.start.offset ?? 0;
  const end = element.position?.end.offset ?? start;
  const label = element.children.at(-1)?.position?.end.offset;
  if (
    element.tagName === "img" ||
    markdown[start] !== "[" ||
    label === undefined
  )
    return [{ type: "text", value: markdown.slice(start, end) }];
  return [
    { type: "text", value: "[" },
    ...element.children,
    { type: "text", value: markdown.slice(label, end) },
  ];
}

const isUnsafe = (node: RootContent | ElementContent): node is Element =>
  node.type === "element" &&
  ((node.tagName === "a" && !isSafeUrl(node.properties["href"])) ||
    (node.tagName === "img" && !isSafeUrl(node.properties["src"])));

const isBreak = (node: RootContent | ElementContent | undefined) =>
  node?.type === "element" && node.tagName === "br";

/** Drops positions, the newlines between blocks and a code block's last newline; a link or image to an unsafe URL draws as written. */
function tidy(node: Root | Element, markdown: string): void {
  const between = node.type === "root" || BLOCKS.has(node.tagName);
  const children: (RootContent | ElementContent)[] = [];
  const queue = [...node.children];
  // Text drawn as written joins the text beside it, as markdown-it's text does.
  const written = new Set<Text>();
  for (let child = queue.shift(); child; child = queue.shift()) {
    if (isUnsafe(child)) {
      const parts = asWritten(child, markdown);
      for (const part of parts) if (part.type === "text") written.add(part);
      queue.unshift(...parts);
      continue;
    }
    delete child.position;
    if (between && child.type === "text" && child.value === "\n") continue;
    const previous = children.at(-1);
    if (
      child.type === "text" &&
      previous?.type === "text" &&
      (written.has(child) || written.has(previous)) &&
      !isBreak(children.at(-2))
    ) {
      previous.value += child.value;
      written.add(previous);
      continue;
    }
    if (child.type === "element") {
      if (child.tagName === "code") {
        const last = child.children.at(-1);
        if (last?.type === "text") {
          delete last.position;
          last.value = last.value.replace(/\n$/, "");
        }
      } else tidy(child, markdown);
    }
    children.push(child);
  }
  node.children = children as typeof node.children;
}

const languageOf = (code: Element): string | undefined => {
  const className = code.properties["className"];
  if (!Array.isArray(className)) return undefined;
  const name = className.find(
    (c): c is string => typeof c === "string" && c.startsWith("language-"),
  );
  return name?.slice("language-".length);
};

/** Tokens by language and code (null for a language the highlighter leaves alone): a block that is done streaming is highlighted once. */
const TOKENS = new Map<string, number[] | null>();
const TOKENS_LIMIT = 1000;

function codesOf(nodes: readonly (RootContent | ElementContent)[]): Element[] {
  const out: Element[] = [];
  for (const node of nodes) {
    if (node.type !== "element") continue;
    if (node.tagName === "code" && languageOf(node)) out.push(node);
    else out.push(...codesOf(node.children));
  }
  return out;
}

/** Colors the code blocks in `nodes`: `data.tokens` on each code element with a language. */
export async function highlightCodes(
  nodes: readonly (RootContent | ElementContent)[],
): Promise<void> {
  const fresh: { code: Element; key: string }[] = [];
  for (const code of codesOf(nodes)) {
    const key = `${languageOf(code)}\0${textOf(code)}`;
    const tokens = TOKENS.get(key);
    if (tokens === undefined) fresh.push({ code, key });
    else if (tokens) (code.data ??= {}).tokens = tokens;
  }
  if (!fresh.length) return;
  await highlight({ type: "root", children: fresh.map((f) => f.code) });
  for (const { code, key } of fresh) {
    if (TOKENS.size >= TOKENS_LIMIT) TOKENS.delete(TOKENS.keys().next().value!);
    TOKENS.set(key, code.data?.tokens ?? null);
  }
}

/** Markdown as hast, its code highlighted: what a prose or reasoning node holds. */
export async function proseOf(markdown: string): Promise<ElementContent[]> {
  const mdast = fromMarkdown(markdown, {
    extensions: MICROMARK,
    mdastExtensions: MDAST,
  });
  const hast = toHast(mdast) as Root;
  tidy(hast, markdown);
  await highlightCodes(hast.children);
  return hast.children as ElementContent[];
}
