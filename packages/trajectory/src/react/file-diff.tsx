"use client";

import { useMemo, useState, type ReactNode } from "react";
import { plural } from "../format.ts";
import {
  DIFF_COLLAPSE_AT,
  DIFF_PREVIEW_LINES,
  textOf,
  tokenRuns,
  type Code,
  type Hunk,
} from "../tree/nodes.ts";
import { COMMAND_CODE, copyExact, DiffLineRow } from "./command-lines.tsx";
import { glued } from "./command-text.ts";
import {
  CodeBlock,
  CodeView,
  linesOf,
  TokenSpan,
  type Token,
} from "./content.tsx";

function InlineDiffHunk({ hunk }: { hunk: Hunk }) {
  const text = textOf(hunk.code);
  const lines = useMemo(
    () => linesOf(text, hunk.code.data?.tokens),
    [text, hunk],
  );
  const texts = text.split("\n");
  return (
    <CodeBlock className={COMMAND_CODE} tabStop={false}>
      {lines.map((tokens, i) => (
        <DiffLineRow
          key={i}
          tokens={tokens}
          line={hunk.lines[i] ?? [0, 4, []]}
          kind={hunk.kinds[i] ?? " "}
          text={texts[i] ?? ""}
        />
      ))}
    </CodeBlock>
  );
}

/**
 * An inline frameless diff under an Edit or Write row, matching the 1px
 * green and red guides of heredoc diffs, a long one collapsed behind a
 * toggle.
 */
export function InlineDiff({ hunks }: { hunks: Hunk[] }) {
  const [expanded, setExpanded] = useState(false);
  const totalLines = hunks.reduce((sum, hunk) => sum + hunk.kinds.length, 0);
  const collapsible = totalLines > DIFF_COLLAPSE_AT;
  const shownHunks = useMemo(() => {
    if (!collapsible || expanded) return hunks;
    const out: Hunk[] = [];
    let left = DIFF_PREVIEW_LINES;
    for (const hunk of hunks) {
      if (left <= 0) break;
      const length = hunk.kinds.length;
      if (length <= left) {
        out.push(hunk);
        left -= length;
      } else {
        out.push(sliceHunk(hunk, left));
        left = 0;
      }
    }
    return out;
  }, [hunks, collapsible, expanded]);
  const hiddenLines = totalLines - DIFF_PREVIEW_LINES;

  return (
    <div
      data-slot="trajectory-transcript-diff"
      onCopy={(event) => copyExact(event)}
      className="ms-[26px] mt-0.5 mb-1 min-w-0"
    >
      {shownHunks.map((hunk, index) => (
        <div key={index}>
          {index > 0 ? (
            <div
              aria-hidden
              data-no-copy
              className="text-muted-foreground/70 relative ps-[2ch] font-mono text-[12.5px] leading-5 select-none"
            >
              <span className="bg-muted-foreground/20 pointer-events-none absolute top-0 bottom-0 left-0 w-px" />
              …
            </div>
          ) : null}
          <InlineDiffHunk hunk={hunk} />
        </div>
      ))}
      {collapsible ? (
        <button
          type="button"
          data-no-copy
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring relative block w-full ps-[2ch] text-start font-mono text-xs leading-5 transition-colors outline-none focus-visible:ring-1"
        >
          <span
            aria-hidden
            className="bg-muted-foreground/20 pointer-events-none absolute top-0 bottom-0 left-0 w-px"
          />
          {expanded ? "Show less" : `Show ${plural(hiddenLines, "more line")}`}
        </button>
      ) : null}
    </div>
  );
}

/** A hunk's first `count` lines, its tokens cut where its text is. */
function sliceHunk(hunk: Hunk, count: number): Hunk {
  const value = textOf(hunk.code).split("\n").slice(0, count).join("\n");
  const tokens: number[] = [];
  let end = 0;
  for (const [start, stop, cls] of tokenRuns(hunk.code.data?.tokens)) {
    if (start >= value.length) break;
    tokens.push(start - end, Math.min(stop, value.length) - start, cls);
    end = Math.min(stop, value.length);
  }
  return {
    code: {
      ...hunk.code,
      children: [{ type: "text", value }],
      data: { tokens },
    },
    kinds: hunk.kinds.slice(0, count),
    lines: hunk.preview ?? hunk.lines.slice(0, count),
  };
}

/** The columns a tab steps to, as a `<pre>` draws it (CSS `tab-size`'s default). */
const TAB_SIZE = 8;

/** How many columns a line's leading spaces and tabs take. */
function widthOf(line: string): number {
  let width = 0;
  for (const c of line) {
    if (c === " ") width++;
    else if (c === "\t") width += TAB_SIZE - (width % TAB_SIZE);
    else break;
  }
  return width;
}

/** Past this many characters a line (a minified bundle, say) leaves its view scrolling sideways, where wrapped it would fill screens. */
const WRAP_LIMIT = 1_000;

const WRAPPED_CODE =
  "[&_pre]:rounded-md! [&_pre]:border-t! [&_pre]:px-3! [&_pre]:py-2.5! [&_pre]:text-[12.5px]! [&_pre]:whitespace-pre-wrap! [&_pre]:[overflow-wrap:anywhere] [&_pre]:[word-break:normal] [&_pre]:[hyphens:none]";

/**
 * A token of a wrapped line, glued to wrap at spaces only, each tab in the
 * line's indentation (its first `indent` characters) drawn as wide as it
 * steps from where it sits: CSS counts tab stops from the padded edge, which
 * the hang moves.
 */
function wrappedText(
  token: Token,
  text: string,
  lead: string,
  indent: number,
): ReactNode {
  const out: ReactNode[] = [];
  let run = "";
  let runAt = token.column;
  const flush = () => {
    if (run) out.push(glued(run, text[runAt - 1] ?? " "));
    run = "";
  };
  [...token.text].forEach((c, k) => {
    const at = token.column + k;
    if (at < indent && c === "\t") {
      flush();
      const width = TAB_SIZE - (widthOf(lead.slice(0, at)) % TAB_SIZE);
      out.push(
        <span
          key={at}
          style={{
            display: "inline-block",
            width: `${width}ch`,
            overflow: "hidden",
            textIndent: 0,
            verticalAlign: "top",
          }}
        >
          {c}
        </span>,
      );
      return;
    }
    if (!run) runAt = at;
    run += c;
  });
  flush();
  return out;
}

/** The lines to draw of a file or a diff: from its first line with text through its last, else its first. */
function drawnRows(texts: readonly string[]): [from: number, to: number] {
  const from = texts.findIndex((text) => text.trim());
  return from < 0
    ? [0, 1]
    : [from, texts.findLastIndex((text) => text.trim()) + 1];
}

/**
 * A file's content or a diff in a response, wrapped to the popover's width:
 * each line on its own row, wrapped at spaces, its later rows hanging 4
 * columns in from its text, past its indentation and past a diff line's
 * `+`, `-` or space. Blank lines before and after its text aren't drawn;
 * copying it all gives it as written. A line past WRAP_LIMIT leaves it
 * scrolling.
 */
export function WrappedCode({
  code,
  diff = false,
}: {
  code: Code;
  diff?: boolean;
}) {
  const value = textOf(code);
  const lines = useMemo(() => linesOf(value, code.data?.tokens), [value, code]);
  const texts = value.split("\n");
  const rows = drawnRows(texts);
  if (texts.some((line) => line.length > WRAP_LIMIT))
    return (
      <div onCopy={(event) => copyExact(event, value)}>
        <CodeView code={code} rows={rows} />
      </div>
    );
  return (
    <div onCopy={(event) => copyExact(event, value)}>
      <CodeBlock className={WRAPPED_CODE} tabStop={false}>
        {lines.slice(...rows).map((tokens, k) => {
          const i = rows[0] + k;
          const text = texts[i] ?? "";
          // A diff's marker takes a column, as a space would.
          const lead = diff && /^[+-]/.test(text) ? ` ${text.slice(1)}` : text;
          const hang = widthOf(lead) + 4;
          const indent = lead.length - lead.trimStart().length;
          return (
            <span
              key={i}
              data-code-line={i + 1}
              style={{
                display: "block",
                minHeight: "1lh",
                paddingInlineStart: `${hang}ch`,
                textIndent: `-${hang}ch`,
              }}
            >
              {tokens.map((token, j) => (
                <TokenSpan key={j} token={token}>
                  {wrappedText(token, text, lead, indent)}
                </TokenSpan>
              ))}
            </span>
          );
        })}
      </CodeBlock>
    </div>
  );
}
