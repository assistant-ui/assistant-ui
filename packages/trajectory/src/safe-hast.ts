import type { Data, Element, Properties, Root, Text } from "hast";

/**
 * The part of hast a transcript's prose and code are made of. A log's words
 * can be a stranger's, so this is closed: no raw HTML, no picture, no style,
 * id or handler, and a link only to the web or a mail address. It is ordinary
 * hast on a wire; what isn't in it is made into it where the hast is made.
 */
export interface SafeHast extends Root {
  children: SafeNode[];
}

export type SafeNode = Text | SafeElement;

export type SafeElement =
  | SafeElementOf<PlainTag, NoProperties>
  | SafeElementOf<"ol", { start?: number }>
  | SafeElementOf<"th" | "td", { align?: "left" | "center" | "right" }>
  /** `href`: as safeUrl gives it. */
  | SafeElementOf<"a", { href: string }>
  | SafeCode;

/** Code, its language as a `language-xx` class and its colors in `data.tokens` (tree/nodes.ts). */
export interface SafeCode extends SafeElementOf<
  "code",
  { className?: [`language-${string}`] }
> {
  data?: Data & { tokens?: number[] };
}

interface SafeElementOf<
  Tag extends string,
  Properties extends Element["properties"],
> extends Element {
  tagName: Tag;
  properties: Properties;
  children: SafeNode[];
}

type NoProperties = Record<string, never>;

const PLAIN_TAGS = [
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "br",
  "blockquote",
  "ul",
  "li",
  "table",
  "thead",
  "tbody",
  "tr",
  "pre",
  "em",
  "strong",
  "del",
  "sup",
  "sub",
] as const;
type PlainTag = (typeof PLAIN_TAGS)[number];

export type SafeTag = SafeElement["tagName"];

/** Every element SafeHast has. */
export const SAFE_TAGS: ReadonlySet<string> = new Set<SafeTag>([
  ...PLAIN_TAGS,
  "ol",
  "th",
  "td",
  "a",
  "code",
]);

const SAFE_PROTOCOLS = new Set(["http:", "https:", "mailto:"]);

/**
 * An absolute http, https or mailto address as the URL parser writes it, which
 * is what to link to: as written, `https:x` is a path on the page that shows
 * it. Undefined for any other, and for one with a user name or password, which
 * reads as another site's (`https://known.example@other.example`).
 */
export function safeUrl(url: string): string | undefined {
  try {
    const { protocol, username, password, href } = new URL(url);
    return SAFE_PROTOCOLS.has(protocol) && !username && !password
      ? href
      : undefined;
  } catch {
    return undefined;
  }
}

const PROSE = /^language-(text|txt|plain|plaintext|markdown|md)$/i;

/** Whether a code element names a language other than prose: code reads left to right on a right-to-left page too. */
export function isLeftToRight(code: { properties?: Properties }): boolean {
  const name = code.properties?.["className"];
  return Array.isArray(name) && name.length > 0 && !PROSE.test(String(name[0]));
}
