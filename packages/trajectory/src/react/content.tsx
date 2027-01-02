"use client";

import {
  createElement,
  Fragment,
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type CSSProperties,
  type ReactNode,
} from "react";
import type { Element } from "hast";
import { isLeftToRight, type SafeHast, type SafeNode } from "../safe-hast.ts";
import { defineSafeHast, type SafeHastElement } from "../safe-hast-element.ts";
import { forClipboard } from "./command-text.ts";
import { tokenColor } from "../token-color.ts";
import { textOf, tokenRuns, type Code } from "../tree/nodes.ts";

/** Classes joined, the falsy ones left out. */
export const cn = (...classes: (string | false | null | undefined)[]) =>
  classes.filter(Boolean).join(" ");

export interface Token {
  text: string;
  /** Its column in its line. */
  column: number;
  cls: number;
  muted: boolean;
}

/** `value`'s lines, each as its tokens: `tokens` colors them, `muted` (`[gap, length]` pairs) mutes them. */
export function linesOf(
  value: string,
  tokens: readonly number[] | undefined,
  muted?: readonly number[],
): Token[][] {
  const runs = tokenRuns(tokens);
  const quiet = tokenRuns(muted, 2);
  const lines: Token[][] = [];
  let r = 0;
  let q = 0;
  let at = 0;
  for (const line of value.split("\n")) {
    const end = at + line.length;
    const out: Token[] = [];
    let i = at;
    while (i < end) {
      while (r < runs.length && runs[r]![1] <= i) r++;
      while (q < quiet.length && quiet[q]![1] <= i) q++;
      const run = runs[r];
      const mute = quiet[q];
      const inRun = run !== undefined && run[0] <= i;
      const inMute = mute !== undefined && mute[0] <= i;
      let to = end;
      if (run) to = Math.min(to, inRun ? run[1] : run[0]);
      if (mute) to = Math.min(to, inMute ? mute[1] : mute[0]);
      out.push({
        text: value.slice(i, to),
        column: i - at,
        cls: inRun ? run[2] : 0,
        muted: inMute,
      });
      i = to;
    }
    // Spaces a muted range leaves out of its token go with what follows them, as one run of text.
    for (let k = out.length - 2; k >= 0; k--) {
      const [space, next] = [out[k]!, out[k + 1]!];
      if (space.cls === next.cls && !space.muted && !/\S/.test(space.text)) {
        out.splice(k, 2, {
          ...next,
          text: space.text + next.text,
          column: space.column,
        });
      }
    }
    lines.push(out);
    at = end + 1;
  }
  return lines;
}

export function TokenSpan({
  token,
  children,
  style,
}: {
  token: Token;
  children: ReactNode;
  style?: CSSProperties;
}) {
  if (token.cls === 0 && !token.muted && !style) return children;
  return (
    <span
      className={token.muted ? "text-muted-foreground!" : undefined}
      style={{
        ...(token.cls !== 0 || token.muted
          ? { color: tokenColor(token.cls) }
          : {}),
        ...style,
      }}
    >
      {children}
    </span>
  );
}

const CONTAINER =
  "aui-shiki-base [&_pre]:border-border/50 [&_pre]:bg-muted/30! [&_.line]:px-0! [&_pre]:overflow-x-auto [&_pre]:rounded-t-none [&_pre]:rounded-b-xl [&_pre]:border [&_pre]:border-t-0 [&_pre]:p-3.5 [&_pre]:text-[13px] [&_pre]:leading-relaxed";

const PRE_STYLE: CSSProperties = {
  backgroundColor: "light-dark(#fff, #22272e)",
  color: "light-dark(#24292e, #adbac7)",
};

/** A code block: a `pre` of `code`'s lines, each its tokens. */
export function CodeBlock({
  code,
  className,
  tabStop = true,
  children,
}: {
  code: Code | Element;
  className: string;
  tabStop?: boolean;
  children: ReactNode;
}) {
  const ltr = isLeftToRight(code);
  return (
    <div className={cn(CONTAINER, className)}>
      <pre
        className="shiki shiki-themes github-light github-dark-dimmed"
        dir={ltr ? "ltr" : undefined}
        style={ltr ? { ...PRE_STYLE, textAlign: "left" } : PRE_STYLE}
        {...(tabStop && { tabIndex: 0 })}
      >
        <code>{children}</code>
      </pre>
    </div>
  );
}

const BOXED_CODE =
  "[&_pre]:rounded-md! [&_pre]:border-t! [&_pre]:px-3! [&_pre]:py-2.5! [&_pre]:text-[12.5px]!";

/** A code element in a popover: boxed, its lines as written (those from `rows[0]` up to `rows[1]` when given). */
export function CodeView({
  code,
  rows,
}: {
  code: Code | Element;
  rows?: readonly [from: number, to: number];
}) {
  const lines = useMemo(() => linesOf(textOf(code), code.data?.tokens), [code]);
  return (
    <CodeBlock code={code} className={BOXED_CODE}>
      {(rows ? lines.slice(...rows) : lines).map((tokens, i) => (
        <Fragment key={i}>
          {i > 0 ? "\n" : null}
          <span className="line">
            {tokens.map((token, j) => (
              <TokenSpan key={j} token={token}>
                {token.text}
              </TokenSpan>
            ))}
          </span>
        </Fragment>
      ))}
    </CodeBlock>
  );
}

const MARKDOWN =
  "block min-w-0 [&_pre]:border-border/50 [&_pre]:bg-muted/30 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:border [&_pre]:px-3 [&_pre]:py-2.5 [&_pre]:font-mono [&_pre]:text-[12.5px] [&_pre]:leading-relaxed [&_table]:w-max [&_table]:min-w-full [&_table]:border-collapse [&_table]:text-[13px] [&_td]:max-w-[14rem] [&_td]:border-b [&_td]:py-1 [&_td]:pe-3 [&_td]:align-top [&_th]:max-w-[14rem] [&_th]:border-b [&_th]:py-1 [&_th]:pe-3 [&_th]:text-start [&_th]:font-medium break-words [&_a]:underline [&_a]:underline-offset-2 [&_blockquote]:border-s-2 [&_blockquote]:ps-3 [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_hr]:border-border [&_li+li]:mt-1 [&_ol]:list-decimal [&_ol]:ps-5 [&_ul]:list-disc [&_ul]:ps-5 [&>*+*]:mt-2.5 [&_:not(pre)>code]:bg-foreground/[0.06] [&_:not(pre)>code]:rounded-sm [&_:not(pre)>code]:px-1 [&_:not(pre)>code]:py-px [&_:not(pre)>code]:font-mono [&_:not(pre)>code]:text-[0.9em]";

// React warns about a layout effect on a server, where neither runs.
const useBrowserLayoutEffect =
  typeof document === "undefined" ? useEffect : useLayoutEffect;

const LINES = new Set(["p", "li", "tr", "pre", "hr", "br", "blockquote"]);

/** Prose's text, its blocks, table cells and breaks apart. */
function writtenOut(node: SafeHast | SafeNode): string {
  if (node.type === "text") return node.value;
  const text = node.children.map(writtenOut).join("");
  if (node.type === "root") return text;
  const { tagName } = node;
  if (tagName === "td" || tagName === "th") return `${text} `;
  return LINES.has(tagName) || /^h\d$/.test(tagName) ? `${text}\n` : text;
}

/** Copies what is selected without what a terminal would obey; the browser's own copy when there is none of it. */
function copyClean(event: ClipboardEvent<HTMLElement>) {
  const text = window.getSelection()?.toString() ?? "";
  const clean = forClipboard(text);
  if (clean === text) return;
  event.clipboardData.setData("text/plain", clean);
  event.preventDefault();
}

/**
 * Prose: hast from markdown, drawn by `<safe-hast>`. A server renders its text
 * alone, which the element replaces as it is given the tree: React holds that
 * first text for good, so it never touches what the element drew.
 */
export const Prose = memo(function Prose({
  root,
}: {
  root: SafeHast & { data?: { written?: true } };
}) {
  const ref = useRef<SafeHastElement>(null);
  const written = root.data?.written;
  // As written, only the line break that ends its paragraph goes.
  const [text] = useState(() =>
    written ? writtenOut(root).replace(/\n$/, "") : writtenOut(root).trim(),
  );
  useBrowserLayoutEffect(() => {
    defineSafeHast();
    ref.current!.tree = root;
  }, [root]);
  // `class`: React 18 passes a custom element's props on as they are named.
  return createElement(
    "safe-hast",
    {
      ref,
      class: cn(MARKDOWN, written && "whitespace-pre-wrap"),
      onCopy: copyClean,
    },
    // Its blocks each on a line of their own, until the element draws them.
    createElement("span", { style: { whiteSpace: "pre-wrap" } }, text),
  );
});
