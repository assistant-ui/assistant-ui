import {
  createHighlighterCore,
  guessEmbeddedLanguages,
  type HighlighterCore,
  type ThemedTokenWithVariants,
} from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import { bundledLanguages } from "shiki/langs";
import { bundledThemes } from "shiki/themes";
import { MUTED, TOKEN_STYLES } from "./atast";
import type { PieceHighlight } from "./from-atif";

/**
 * Colors atast's code: each code block, piece, hunk and terminal gets
 * `data.spans`, its tokens as token classes (atast.ts). Shiki reads the code
 * in github-light and github-dark-dimmed, the themes the transcript draws, and
 * each token's pair of colors names its class. A shell command's pieces also
 * get what used to be drawn on their tokens: plumbing, a heredoc's
 * delimiters and inline code's quotes muted, and a shell variable outside a
 * string in the variable color.
 */

const THEMES = { light: "github-light", dark: "github-dark-dimmed" } as const;

const CLASS_OF = new Map<string, number>();
TOKEN_STYLES.forEach(([light, dark, fontStyle], i) => {
  const key = `${light}|${dark}|${fontStyle}`;
  if (!CLASS_OF.has(key)) CLASS_OF.set(key, i);
});

/**
 * A token's class by its colors and style; one no class has exactly takes
 * the first with both its colors, else with its light color and style, else
 * its light color, else plain.
 */
function classOf(token: ThemedTokenWithVariants): number {
  const light = token.variants["light"];
  const dark = token.variants["dark"];
  const l = light?.color?.toUpperCase() ?? "";
  const d = dark?.color?.toUpperCase() ?? "";
  const fs = Math.max(0, light?.fontStyle ?? 0);
  const exact = CLASS_OF.get(`${l}|${d}|${fs}`);
  if (exact !== undefined) return exact;
  const first = (
    match: (style: readonly [string, string, number]) => boolean,
  ) => {
    const i = TOKEN_STYLES.findIndex(match);
    return i < 0 ? undefined : i;
  };
  return (
    first(([tl, td]) => tl === l && td === d) ??
    first(([tl, , tfs]) => tl === l && tfs === fs) ??
    first(([tl]) => tl === l) ??
    0
  );
}

let core: Promise<HighlighterCore> | undefined;
const failed = new Set<string>();

const highlighter = () =>
  (core ??= createHighlighterCore({
    engine: createJavaScriptRegexEngine(),
    themes: [bundledThemes[THEMES.light](), bundledThemes[THEMES.dark]()],
  }));

/** Loads `langs` (bundled ones, by name or alias); a language that fails to load is left plain. */
async function load(h: HighlighterCore, langs: Iterable<string>) {
  const loaded = new Set(h.getLoadedLanguages());
  const wanted = [...new Set(langs)].filter(
    (lang) =>
      !loaded.has(lang) &&
      !failed.has(lang) &&
      Object.hasOwn(bundledLanguages, lang),
  );
  await Promise.all(
    wanted.map((lang) =>
      h
        .loadLanguage(bundledLanguages[lang as keyof typeof bundledLanguages])
        .catch(() => failed.add(lang)),
    ),
  );
}

interface Token {
  content: string;
  cls: number;
}

function tokensOf(h: HighlighterCore, code: string, lang: string): Token[][] {
  if (!h.getLoadedLanguages().includes(lang)) {
    return code.split("\n").map((line) => [{ content: line, cls: 0 }]);
  }
  try {
    return h
      .codeToTokensWithThemes(code, { lang, themes: THEMES })
      .map((row) => row.map((t) => ({ content: t.content, cls: classOf(t) })));
  } catch {
    return code.split("\n").map((line) => [{ content: line, cls: 0 }]);
  }
}

/** Rows of tokens as spans over their text, the rows joined by newlines. */
function spansOf(rows: Token[][]): number[] {
  const spans: number[] = [];
  let at = 0;
  let end = 0;
  for (const [r, row] of rows.entries()) {
    if (r > 0) at++;
    for (const token of row) {
      const length = token.content.length;
      if (token.cls !== 0 && length > 0) {
        const last = spans.length - 3;
        if (last >= 0 && at === end && spans[last + 2] === token.cls) {
          spans[last + 1]! += length;
        } else {
          spans.push(at - end, length, token.cls);
        }
        end = at + length;
      }
      at += length;
    }
  }
  return spans;
}

/** A line's tokens with the columns `from` to `to` replaced by `insert`. */
function spliceTokens(
  row: Token[],
  from: number,
  to: number,
  insert: Token[],
): Token[] {
  const out: Token[] = [];
  let column = 0;
  let placed = false;
  const place = () => {
    if (placed) return;
    placed = true;
    out.push(...insert);
  };
  for (const token of row) {
    const start = column;
    const end = column + token.content.length;
    column = end;
    if (end <= from) {
      out.push(token);
      continue;
    }
    if (start < from)
      out.push({ ...token, content: token.content.slice(0, from - start) });
    place();
    if (end > to) {
      const cut = Math.max(0, to - start);
      out.push({ ...token, content: token.content.slice(cut) });
    }
  }
  place();
  return out;
}

/** A shell variable's expansion: `$k`, `${k}`, `${k:-x}`, `$1`, `$@`. */
const SHELL_VARIABLE = /\$(?:[A-Za-z_]\w*|\{[^}]+\}|[0-9@#?*!$-])/g;
const VARIABLE = TOKEN_STYLES.findIndex(
  ([light, dark]) => light === "#E36209" && dark === "#F69D50",
);

function withVariables(token: Token): Token[] {
  if (!token.content.includes("$")) return [token];
  const out: Token[] = [];
  let from = 0;
  for (const match of token.content.matchAll(SHELL_VARIABLE)) {
    if (match.index > from)
      out.push({ ...token, content: token.content.slice(from, match.index) });
    out.push({ content: match[0], cls: VARIABLE });
    from = match.index + match[0].length;
  }
  if (from < token.content.length)
    out.push({ ...token, content: token.content.slice(from) });
  return out;
}

interface PieceNode {
  lang: string;
  value: string;
  data: PieceHighlight & { kinds?: string; spans?: number[] };
}

/** A command piece's tokens: inline code in its own language, its quotes the shell's, muted where it only connects. */
function pieceRows(h: HighlighterCore, piece: PieceNode): Token[][] {
  const { parts = [], quote, opens, closes } = piece.data;
  const text = piece.value;
  const rows = tokensOf(h, text, piece.lang);
  if (piece.data.kinds !== undefined) return rows;
  const lines = text.split("\n");
  const starts: number[] = [];
  lines.reduce((at, line) => (starts.push(at), at + line.length + 1), 0);
  // The line an inline script closes on starts inside its quote: the shell after the quote, read on its own.
  if (quote !== undefined && rows[0]) {
    const line = lines[0]!;
    const [tail] = tokensOf(h, line.slice(quote + 1), "bash");
    if (tail) rows[0] = spliceTokens(rows[0], quote + 1, line.length, tail);
  }
  for (const part of parts) {
    if (part.kind !== "code") continue;
    if (!h.getLoadedLanguages().includes(part.language)) continue;
    const embedded = tokensOf(
      h,
      text.slice(part.start, part.end),
      part.language,
    );
    const line = starts.findLastIndex((start) => start <= part.start);
    embedded.forEach((row, k) => {
      const from = k === 0 ? part.start - starts[line]! : 0;
      const to = from + row.reduce((n, t) => n + t.content.length, 0);
      const at = line + k;
      if (rows[at]) rows[at] = spliceTokens(rows[at], from, to, row);
    });
  }
  // The quotes around inline code, muted as a heredoc's delimiters are; each a token of its own.
  const quotes = new Set([
    ...parts.flatMap((part) =>
      part.kind === "code" ? [part.start - 1, part.end] : [],
    ),
    ...(quote === undefined ? [] : [quote]),
  ]);
  for (const at of quotes) {
    const line = starts.findLastIndex((start) => start <= at);
    const column = at - (starts[line] ?? 0);
    const char = lines[line]?.[column];
    if (!rows[line] || (char !== "'" && char !== '"')) continue;
    rows[line] = spliceTokens(rows[line], column, column + 1, [
      { content: char, cls: 0 },
    ]);
  }
  const plumbing = parts.filter((part) => part.kind === "plumbing");
  const isPlumbing = (at: number) =>
    plumbing.some((part) => at >= part.start && at < part.end);
  return rows.map((row, r) => {
    let column = 0;
    return row.flatMap((token) => {
      const t = token.content;
      const offset = (starts[r] ?? 0) + column;
      const col = column;
      column += t.length;
      // Plumbing (`|`, `;`, `2>&1`, `>/dev/null`) only connects what acts: drawn muted.
      const muted =
        (t.trim() !== "" &&
          [...t].every((c, i) => !c.trim() || isPlumbing(offset + i))) ||
        closes === true ||
        (/^['"]$/.test(t) && quotes.has(offset)) ||
        (opens !== undefined &&
          r === lines.length - 1 &&
          t.trim() !== "" &&
          opens.some(
            (open) => col < open.at + open.length && col + t.length > open.at,
          ));
      if (muted) return [{ content: t, cls: token.cls | MUTED }];
      // github-light leaves `$k` in the text color: give a shell variable outside a string the variable color.
      return piece.lang === "bash" && TOKEN_STYLES[token.cls]![0] === "#24292E"
        ? withVariables(token)
        : [token];
    });
  });
}

interface Target {
  node: { value: string; data?: Record<string, unknown> };
  lang: string;
  piece?: true;
}

function targetsOf(tree: unknown): Target[] {
  const out: Target[] = [];
  const visit = (value: unknown, lang: string | undefined) => {
    if (Array.isArray(value)) {
      for (const item of value) visit(item, lang);
      return;
    }
    if (typeof value !== "object" || value === null) return;
    const node = value as Record<string, unknown>;
    const type = node["type"];
    if (type === "code" && typeof node["value"] === "string") {
      out.push({ node: node as Target["node"], lang: String(node["lang"]) });
    } else if (type === "piece") {
      out.push({
        node: node as Target["node"],
        lang: String(node["lang"]),
        piece: true,
      });
    } else if (type === "hunk" && lang) {
      out.push({ node: node as Target["node"], lang });
    } else if (type === "terminal") {
      out.push({ node: node as Target["node"], lang: "bash" });
    }
    const inner = type === "diff" ? String(node["lang"]) : lang;
    for (const [key, child] of Object.entries(node)) {
      if (key !== "type" && key !== "value") visit(child, inner);
    }
  };
  visit(tree, undefined);
  return out;
}

/**
 * Adds spans to every code block, piece, hunk and terminal in `tree` (a
 * root, trajectory or step), loading the languages they need, and takes off
 * what only highlighting needed. Changes `tree`, and returns it.
 */
export async function highlightAtast<T>(tree: T): Promise<T> {
  const targets = targetsOf(tree);
  if (!targets.length) return tree;
  const h = await highlighter();
  const langs = new Set<string>();
  for (const target of targets) {
    langs.add(target.lang);
    if (target.piece) {
      langs.add("bash");
      for (const part of (target.node.data as PieceHighlight).parts ?? [])
        if (part.kind === "code") langs.add(part.language);
    }
  }
  await load(h, langs);
  const embedded = new Set<string>();
  for (const target of targets) {
    if (
      target.lang === "markdown" ||
      target.lang === "md" ||
      target.lang === "html" ||
      target.lang === "mdx" ||
      target.lang === "vue" ||
      target.lang === "svelte"
    )
      for (const lang of guessEmbeddedLanguages(target.node.value, target.lang))
        embedded.add(lang);
  }
  await load(h, embedded);
  for (const target of targets) {
    const node = target.node;
    const rows = target.piece
      ? pieceRows(h, node as unknown as PieceNode)
      : tokensOf(h, node.value, target.lang);
    const spans = spansOf(rows);
    const data = (node.data ??= {}) as Record<string, unknown>;
    if (target.piece) {
      delete data["parts"];
      delete data["quote"];
      delete data["opens"];
      delete data["closes"];
    }
    if (spans.length) data["spans"] = spans;
    else delete data["spans"];
    // A call's own command is its shell pieces' text: sent once, there.
    if (data["shell"] === true) node.value = "";
  }
  return tree;
}
