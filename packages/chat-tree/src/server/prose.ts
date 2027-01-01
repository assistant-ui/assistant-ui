import { markdownToHast } from "@assistant-ui/markdown/hast";
import type { Element, ElementContent, RootContent } from "hast";
import { highlight, textOf } from "@assistant-ui/trajectory/tree";

/** Only absolute http(s), mailto and same-page links: a model's text is not the app's. */
export const isSafeUrl = (url: unknown): boolean =>
  typeof url === "string" && /^(?:https?:|mailto:|#)/i.test(url.trim());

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
/** The code the cache may hold, in characters: a block that streams adds an entry per frame. */
const TOKENS_LIMIT = 1_000_000;
let tokensSize = 0;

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
    if (!TOKENS.has(key)) tokensSize += key.length;
    TOKENS.set(key, code.data?.tokens ?? null);
    for (const oldest of TOKENS.keys()) {
      if (tokensSize <= TOKENS_LIMIT) break;
      TOKENS.delete(oldest);
      tokensSize -= oldest.length;
    }
  }
}

/** Starts the footnote ids of the text at `id` (its path in the tree), so two texts on a page never share one. */
export const idPrefixOf = (id: string) => `user-content-${id}-`;

/** A whole text's markdown as hast, its code highlighted: what a prose or reasoning node holds. `id` scopes its footnote ids. */
export async function proseOf(
  markdown: string,
  id = "",
): Promise<ElementContent[]> {
  const hast = markdownToHast(markdown, {
    allowUrl: isSafeUrl,
    ...(id && { idPrefix: idPrefixOf(id) }),
  });
  await highlightCodes(hast);
  return hast;
}
