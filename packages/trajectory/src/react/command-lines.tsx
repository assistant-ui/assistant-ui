"use client";

import {
  Fragment,
  type ClipboardEvent,
  type CSSProperties,
  type ReactNode,
} from "react";
import type { Line } from "../tree/nodes.ts";
import { forClipboard, glued, plain, shortRuns } from "./command-text.ts";
import { cn, TokenSpan, type Token } from "./content.tsx";

/** A path, which may wrap after each of its separators. */
const wrapPath = (path: string) =>
  path.split(/(?<=[\\/])/).map((part, i) => (
    <Fragment key={i}>
      {i > 0 ? <wbr /> : null}
      {part}
    </Fragment>
  ));

/**
 * A row's path, drawn short as a command's are (a session's scratchpad as
 * `…`, the home directory as `~`), the whole path on hover and in a copy.
 */
export function ShortPaths({ text, whole }: { text: string; whole?: boolean }) {
  // What isn't one path, such as a search's pattern, has slashes that separate nothing.
  const draw = (part: string) => (whole ? wrapPath(part) : part);
  return (
    <span onCopy={(event) => copyExact(event, text)}>
      {shortRuns(text, text, 0, whole).map((run) =>
        "path" in run ? (
          <span
            key={run.at}
            title={run.path.title}
            data-short={run.path.shown}
            className="before:content-[attr(data-short)]"
          >
            <span style={{ display: "none" }}>{run.path.hidden}</span>
            {draw(run.rest)}
          </span>
        ) : (
          draw(run.text)
        ),
      )}
    </span>
  );
}

/** A token's text glued so it wraps at spaces only, a long scratchpad or home prefix drawn short when `short`. */
export function tidy(token: Token, line: string, short: boolean): ReactNode {
  const before = (i: number) => line[token.column + i - 1] ?? " ";
  if (!short) return glued(token.text, before(0));
  const runs = shortRuns(token.text, line, token.column);
  if (runs.length === 1 && !("path" in runs[0]!))
    return glued(token.text, before(0));
  return runs.map((run) => {
    if (!("path" in run)) return glued(run.text, before(run.at));
    const rest = run.at + run.path.hidden.length;
    return (
      <span
        key={run.at}
        title={run.path.title}
        data-short={run.path.shown}
        className="before:content-[attr(data-short)]"
      >
        <span style={{ display: "none" }}>{run.path.hidden}</span>
        {glued(run.rest, before(rest))}
      </span>
    );
  });
}

/**
 * Copies a command exactly: the original when all its text is selected (and
 * an original is given), else the selected text with its hidden prefixes and
 * no wrap hints. What a terminal would obey is left out, but not of a `file`.
 */
export function copyExact(
  event: ClipboardEvent<HTMLElement>,
  original?: string,
  file = false,
) {
  const selection = window.getSelection();
  if (!selection?.rangeCount) return;
  const range = selection.getRangeAt(0);
  const whole = document.createRange();
  whole.selectNodeContents(event.currentTarget);
  const text = selectedText(range);
  const copied =
    original !== undefined && text === selectedText(whole) ? original : text;
  event.clipboardData.setData(
    "text/plain",
    file ? copied : forClipboard(copied),
  );
  event.preventDefault();
}

const LINE = "[data-command-line],[data-diff-line],[data-code-line],.line";

/** A selection's text, a line apiece (a blank one too), hidden text in; deleted diff lines and controls out. */
function selectedText(range: Range): string {
  const fragment = range.cloneContents();
  const walker = document.createTreeWalker(
    fragment,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
  );
  let out = "";
  let current: Element | null | undefined;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const element = node instanceof Element ? node : node.parentElement;
    if (node instanceof Element && !node.matches(LINE)) continue;
    if (element?.closest("[data-no-copy]")) continue;
    const line = element?.closest(LINE) ?? null;
    if (line?.getAttribute("data-diff-line") === "del") continue;
    if (!line && node.textContent === "\n") continue;
    if (current !== undefined && line !== current) out += "\n";
    current = line;
    if (!(node instanceof Element)) out += node.textContent ?? "";
  }
  return plain(out);
}

export function CommandCode({ children }: { children: ReactNode }) {
  return (
    <span className="aui-shiki-base relative z-[1] block [&_.line]:px-0!">
      <code
        className="shiki shiki-themes github-light github-dark-dimmed m-0! block overflow-visible! rounded-none! border-0! bg-transparent! p-0! font-mono text-[12.5px]! leading-5! [overflow-wrap:anywhere] [word-break:normal] [hyphens:none] whitespace-pre-wrap!"
        style={{ color: "light-dark(#24292e, #adbac7)" }}
      >
        {children}
      </code>
    </span>
  );
}

export const GUIDE = "pointer-events-none absolute w-px bg-muted-foreground/20";

const DIFF_BG = {
  "+": "bg-emerald-600/[0.14] dark:bg-emerald-400/[0.16]",
  "-": "bg-red-600/[0.14] dark:bg-red-400/[0.16]",
} as Record<string, string>;
const DIFF_GUIDE = {
  "+": "bg-emerald-600 dark:bg-emerald-400",
  "-": "bg-red-600 dark:bg-red-400",
} as Record<string, string>;

const MAX_COLUMN = 200;

/** A column or a width in columns, never one that draws a line over the rest of the page: from `least` on. */
export const columns = (value: number, least = 0) =>
  Number.isFinite(value)
    ? Math.min(Math.max(Math.trunc(value), least), MAX_COLUMN)
    : 0;

/** `count` columns across, and no more than `share` of the row's width: a narrow row keeps room for its text. */
export const across = (count: number, share = "50%") =>
  `min(${count}ch, ${share})`;

/** What most lines sit in by, at most. Up to here they do so in any row: working out a share of it slows the drawing of a long transcript. */
const SHALLOW = 6;
/** Where a deeper line starts at least, so that it stays right of those and of their guides. */
const DEEPER = `${SHALLOW + 1}ch`;

/**
 * Where a line starts and how far its wrapped rows hang. Its first row can
 * start left of its box by no more than the spaces `text` begins with, so
 * nothing one can see is drawn there. Where a narrow row hangs the others
 * less far, it stays where it is, and never starts right of them.
 */
export function hangOf([start, hang]: Line, text: string): CSSProperties {
  const from = columns(start);
  const first = Math.max(from - columns(hang), -widthOf(text));
  if (from <= SHALLOW)
    return {
      paddingInlineStart: `${from}ch`,
      textIndent: `${Math.min(first - from, 0)}ch`,
    };
  return {
    paddingInlineStart: `max(${DEEPER}, ${across(from)})`,
    // A percentage here is of what the padding leaves, which is the padding itself where that is half the row.
    textIndent: `min(calc(${first}ch - max(${DEEPER}, ${across(from, "100%")})), 0px)`,
  };
}

/**
 * Where a guide at `column` stands: a column left of where a narrow row
 * hangs its lines at most, so it never crosses their text, and left of the
 * line by no more than `edge`, which a body's line has at the command's left
 * edge. That edge is the line's width and the body's four columns away where
 * a narrow row moves the body in less far.
 */
export const guideAt = (column: number, edge = 0) => {
  const at = columns(column, edge);
  if (at >= 0 && at <= SHALLOW) return `${at}ch`;
  return at < 0
    ? `calc(-1 * ${across(-at, "100% + 4ch")})`
    : `max(${SHALLOW}ch, ${across(at, "50% - 1ch")})`;
};

/** The columns a tab steps to, as a `<pre>` draws it (CSS `tab-size`'s default). */
export const TAB_SIZE = 8;

/** How many columns a line's leading spaces and tabs take. */
export function widthOf(line: string): number {
  let width = 0;
  for (const c of line) {
    if (c === " ") width++;
    else if (c === "\t") width += TAB_SIZE - (width % TAB_SIZE);
    else break;
  }
  return width;
}

/** A diff's line: coloured by its kind, its green or red guide at column 0, its text glued to wrap at spaces. */
export function DiffLineRow({
  tokens,
  line,
  kind,
  text,
  edge = 0,
}: {
  tokens: Token[];
  line: Line;
  kind: string;
  text: string;
  /** The command's left edge, counted from the block the line is in: where its outermost guide can be. */
  edge?: number;
}) {
  const [, , guides] = line;
  return (
    <span
      data-diff-line={kind === "+" ? "add" : kind === "-" ? "del" : "context"}
      className={DIFF_BG[kind]}
      style={{
        display: "block",
        position: "relative",
        minHeight: "1lh",
        ...hangOf(line, text),
      }}
    >
      {tokens.map((token, j) => (
        <TokenSpan key={j} token={token}>
          {glued(token.text, text[token.column - 1] ?? " ")}
        </TokenSpan>
      ))}
      {guides.map(([column], g) => (
        <span
          key={g}
          aria-hidden="true"
          className={GUIDE}
          style={{ left: guideAt(column, edge), top: 0, bottom: 0 }}
        />
      ))}
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute w-px",
          DIFF_GUIDE[kind] ?? "bg-muted-foreground/20",
        )}
        style={{ left: 0, top: 0, bottom: 0 }}
      />
    </span>
  );
}
