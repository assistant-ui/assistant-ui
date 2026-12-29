import type { Element } from "hast";
import {
  createHighlighterCore,
  guessEmbeddedLanguages,
  type HighlighterCore,
  type ThemedTokenWithVariants,
} from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import { bundledLanguages } from "shiki/langs";
import { bundledThemes } from "shiki/themes";
import { languageOf } from "./markdown.ts";
import {
  textOf,
  tokenRuns,
  TOKEN_CLASSES,
  type Code,
  type Piece,
} from "./nodes.ts";
import { rangesOf } from "./shell.ts";

/**
 * Colors a tree's code: each code element with a language gets
 * `data.tokens`, its tokens as token classes (nodes.ts). Shiki reads the code
 * in github-light and github-dark-dimmed, the themes the transcript draws, and
 * each token's pair of colors names its class. A shell command's pieces also
 * get their inline scripts in the scripts' languages, and a shell variable
 * outside a string in the variable color.
 */

const THEMES = { light: "github-light", dark: "github-dark-dimmed" } as const;

const CLASS_OF = new Map<string, number>();
TOKEN_CLASSES.forEach(([, light, dark, fontStyle], i) => {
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
    const i = TOKEN_CLASSES.findIndex(([, light, dark, fs]) =>
      match([light, dark, fs]),
    );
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

/** Longer code, and longer lines in it, stay plain. */
const MAX_CODE = 50_000;
const LIMITS = { tokenizeMaxLineLength: 2_000 };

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

/** `code`'s rows of tokens; `spaces`: each run of spaces joined to the token after it, as Shiki draws a block in HTML. */
function tokensOf(
  h: HighlighterCore,
  code: string,
  lang: string,
  spaces = true,
): Token[][] {
  if (!h.getLoadedLanguages().includes(lang)) {
    return code.split("\n").map((line) => [{ content: line, cls: 0 }]);
  }
  try {
    return h
      .codeToTokensWithThemes(code, { lang, themes: THEMES, ...LIMITS })
      .map((row) => {
        const tokens = row.map((t) => ({
          content: t.content,
          cls: classOf(t),
        }));
        return spaces ? withLeadingSpaces(tokens) : tokens;
      });
  } catch {
    return code.split("\n").map((line) => [{ content: line, cls: 0 }]);
  }
}

/** A row's tokens with each run of spaces joined to the token after it, as Shiki draws them in HTML. */
function withLeadingSpaces(row: Token[]): Token[] {
  const out: Token[] = [];
  let spaces = "";
  row.forEach((token, i) => {
    if (/^\s+$/.test(token.content) && row[i + 1]) spaces += token.content;
    else {
      out.push(spaces ? { ...token, content: spaces + token.content } : token);
      spaces = "";
    }
  });
  return out;
}

/** Rows of tokens as `data.tokens` over their text, the rows joined by newlines. */
function tokensOfRows(rows: Token[][]): number[] {
  const spans: number[] = [];
  let at = 0;
  let end = 0;
  for (const [r, row] of rows.entries()) {
    if (r > 0) at++;
    for (const token of row) {
      const length = token.content.length;
      // Each token apart, neighbours of one class too: a page draws each as its own run of text.
      if (token.cls !== 0 && length > 0) {
        spans.push(at - end, length, token.cls);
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
const UNBRACED_VARIABLE = /\$(?:[A-Za-z_]\w*|[0-9@#?*!$-])/g;
const VARIABLE = TOKEN_CLASSES.findIndex(([name]) => name === "variable");

function withVariables(token: Token): Token[] {
  if (!token.content.includes("$")) return [token];
  const out: Token[] = [];
  let from = 0;
  // After the last `}` no `${` closes: looking for its end from each one would read the rest again and again.
  const braced = token.content.lastIndexOf("}") + 1;
  const parts = [
    [0, token.content.slice(0, braced), SHELL_VARIABLE],
    [braced, token.content.slice(braced), UNBRACED_VARIABLE],
  ] as const;
  for (const [at, text, variable] of parts)
    for (const match of text.matchAll(variable)) {
      const start = at + match.index;
      if (start > from)
        out.push({ ...token, content: token.content.slice(from, start) });
      out.push({ content: match[0], cls: VARIABLE });
      from = start + match[0].length;
    }
  if (from < token.content.length)
    out.push({ ...token, content: token.content.slice(from) });
  return out;
}

/** A code element's own text and, for each code element inside it, where its text sits. */
function innerCodes(code: Element): { at: number; code: Element }[] {
  const out: { at: number; code: Element }[] = [];
  let at = 0;
  for (const child of code.children) {
    if (child.type === "text") at += child.value.length;
    else if (child.type === "element") {
      if (child.tagName === "code") out.push({ at, code: child });
      at += textOf(child).length;
    }
  }
  return out;
}

/** A shell piece's tokens: inline scripts in their own languages, their quotes the shell's, shell variables marked. */
function pieceRows(h: HighlighterCore, piece: Piece): Token[][] {
  const text = textOf(piece.code);
  const lang = languageOf(piece.code) ?? "text";
  const rows = tokensOf(h, text, lang);
  if (piece.kinds !== undefined) return rows;
  const lines = text.split("\n");
  const starts: number[] = [];
  lines.reduce((at, line) => (starts.push(at), at + line.length + 1), 0);
  const scripts = innerCodes(piece.code).map(({ at, code }) => ({
    start: at,
    end: at + textOf(code).length,
    lang: languageOf(code) ?? "text",
  }));
  // A piece that starts inside a script's quote closes it on its first line: the shell after the quote, read on its own.
  const quote = scripts[0]?.start === 0 ? scripts[0].end : undefined;
  if (quote !== undefined && rows[0]) {
    const line = lines[0]!;
    // Spliced in as read, spaces apart, as are scripts.
    const [tail] = tokensOf(h, line.slice(quote + 1), "bash", false);
    if (tail) rows[0] = spliceTokens(rows[0], quote + 1, line.length, tail);
  }
  for (const script of scripts) {
    if (!h.getLoadedLanguages().includes(script.lang)) continue;
    const embedded = tokensOf(
      h,
      text.slice(script.start, script.end),
      script.lang,
      false,
    );
    const line = starts.findLastIndex((start) => start <= script.start);
    embedded.forEach((row, k) => {
      const from = k === 0 ? script.start - starts[line]! : 0;
      const to = from + row.reduce((n, t) => n + t.content.length, 0);
      const at = line + k;
      if (rows[at]) rows[at] = spliceTokens(rows[at], from, to, row);
    });
  }
  // The quotes around a script, each a plain token of its own.
  const quotes = new Set(
    scripts.flatMap((script) => [script.start - 1, script.end]),
  );
  for (const at of quotes) {
    const line = starts.findLastIndex((start) => start <= at);
    const column = at - (starts[line] ?? 0);
    const char = lines[line]?.[column];
    if (at < 0 || !rows[line] || (char !== "'" && char !== '"')) continue;
    rows[line] = spliceTokens(rows[line], column, column + 1, [
      { content: char, cls: 0 },
    ]);
  }
  // What only connects mutes each token that is nothing else; the rest of a bash piece gets its variables marked.
  const connects = new Set<number>();
  for (const [start, end] of tokenRuns(piece.muted, 2))
    for (let i = start; i < end; i++) connects.add(i);
  const muted: [number, number][] = [];
  const out = rows.map((row, r) => {
    let at = starts[r] ?? 0;
    return row.flatMap((token) => {
      const from = at;
      at += token.content.length;
      const quiet =
        token.content.trim() !== "" &&
        [...token.content].every((c, i) => !c.trim() || connects.has(from + i));
      if (quiet) {
        muted.push([from, at]);
        return [token];
      }
      // github-light leaves `$k` in the text color: give a shell variable outside a string the variable color.
      return lang === "bash" && TOKEN_CLASSES[token.cls]![1] === "#24292E"
        ? withVariables(token)
        : [token];
    });
  });
  const ranges = rangesOf(muted);
  if (ranges) piece.muted = ranges;
  else delete piece.muted;
  return out;
}

interface Target {
  code: Code;
  lang: string;
  piece?: Piece;
}

const EMBEDS = new Set(["markdown", "md", "html", "mdx", "vue", "svelte"]);

/** Every code element with a language in `tree`, a shell call's pieces as pieces. */
function targetsOf(tree: unknown): Target[] {
  const out: Target[] = [];
  const visit = (value: unknown) => {
    if (Array.isArray(value)) {
      for (const item of value) visit(item);
      return;
    }
    if (typeof value !== "object" || value === null) return;
    const node = value as Record<string, unknown>;
    if (node["type"] === "element" && node["tagName"] === "code") {
      const lang = languageOf(node as unknown as Element);
      if (lang) out.push({ code: node as unknown as Code, lang });
      return;
    }
    if (node["type"] === "call" && node["shell"]) {
      for (const piece of (node["shell"] as { pieces: Piece[] }).pieces) {
        const lang = languageOf(piece.code);
        if (lang) out.push({ code: piece.code, lang, piece });
      }
    }
    for (const [key, child] of Object.entries(node)) {
      if (key !== "shell" && key !== "data") visit(child);
    }
  };
  visit(tree);
  return out;
}

/**
 * Adds `data.tokens` to every code element in `tree` (a trajectory, a step,
 * or any part of one), loading the languages it needs. Changes `tree`, and
 * returns it. `except`: a code element that stays plain, such as one that is
 * still being written.
 */
export async function highlight<T>(tree: T, except?: Code): Promise<T> {
  const targets = targetsOf(tree).filter(({ code }) => {
    const isPlain = code === except || textOf(code).length > MAX_CODE;
    if (isPlain) delete code.data?.tokens;
    return !isPlain;
  });
  if (!targets.length) return tree;
  const h = await highlighter();
  const langs = new Set<string>();
  for (const target of targets) {
    langs.add(target.lang);
    if (target.piece) {
      langs.add("bash");
      for (const { code } of innerCodes(target.code))
        langs.add(languageOf(code) ?? "text");
    }
  }
  await load(h, langs);
  const embedded = new Set<string>();
  for (const target of targets) {
    if (EMBEDS.has(target.lang))
      for (const lang of guessEmbeddedLanguages(
        textOf(target.code),
        target.lang,
      ))
        embedded.add(lang);
  }
  await load(h, embedded);
  for (const target of targets) {
    const rows = target.piece
      ? pieceRows(h, target.piece)
      : tokensOf(h, textOf(target.code), target.lang);
    const tokens = tokensOfRows(rows);
    if (tokens.length) (target.code.data ??= {}).tokens = tokens;
    else if (target.code.data) delete target.code.data.tokens;
  }
  return tree;
}
