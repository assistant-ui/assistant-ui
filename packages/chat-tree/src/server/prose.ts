import type { Element, ElementContent, Root, RootContent } from "hast";
import { highlight, textOf } from "@assistant-ui/trajectory/tree";
import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmFromMarkdown } from "mdast-util-gfm";
import { toHast } from "mdast-util-to-hast";
import { gfm } from "micromark-extension-gfm";

const MICROMARK = [gfm({ singleTilde: false })];
const MDAST = [gfmFromMarkdown()];

/** Only absolute http(s) and mailto links: a model's text is not the app's. */
export const safeUrl = (url: unknown) =>
  typeof url === "string" && /^(?:https?:|mailto:)/i.test(url.trim())
    ? url
    : "";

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

/** Drops positions, the newlines between blocks and a code block's last newline, and empties unsafe URLs. */
function tidy(node: Root | Element): void {
  const between = node.type === "root" || BLOCKS.has(node.tagName);
  const children: (RootContent | ElementContent)[] = [];
  for (const child of node.children) {
    delete child.position;
    if (between && child.type === "text" && child.value === "\n") continue;
    if (child.type === "element") {
      if (child.tagName === "a")
        child.properties["href"] = safeUrl(child.properties["href"]);
      if (child.tagName === "img")
        child.properties["src"] = safeUrl(child.properties["src"]);
      if (child.tagName === "code") {
        const last = child.children.at(-1);
        if (last?.type === "text") {
          delete last.position;
          last.value = last.value.replace(/\n$/, "");
        }
      } else tidy(child);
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

/** Tokens by language and code: a block that is done streaming is highlighted once. */
const TOKENS = new Map<string, number[]>();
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
    if (tokens) (code.data ??= {}).tokens = tokens;
    else fresh.push({ code, key });
  }
  if (!fresh.length) return;
  await highlight({ type: "root", children: fresh.map((f) => f.code) });
  for (const { code, key } of fresh) {
    if (TOKENS.size >= TOKENS_LIMIT) TOKENS.delete(TOKENS.keys().next().value!);
    TOKENS.set(key, code.data?.tokens ?? []);
  }
}

/** Markdown as hast, its code highlighted: what a prose or reasoning node holds. */
export async function proseOf(markdown: string): Promise<ElementContent[]> {
  const mdast = fromMarkdown(markdown, {
    extensions: MICROMARK,
    mdastExtensions: MDAST,
  });
  const hast = toHast(mdast) as Root;
  tidy(hast);
  await highlightCodes(hast.children);
  return hast.children as ElementContent[];
}
