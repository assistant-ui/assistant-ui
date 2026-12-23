"use client";

import {
  createContext,
  createElement,
  Fragment,
  memo,
  useContext,
  useMemo,
  type CSSProperties,
  type ReactNode,
} from "react";
import type { Element, ElementContent, Root } from "hast";
import { textOf, tokenRuns, TOKEN_CLASSES, type Code } from "../tree/nodes.ts";

/** Classes joined, the falsy ones left out. */
export const cn = (...classes: (string | false | null | undefined)[]) =>
  classes.filter(Boolean).join(" ");

/** A token class's color: github-light's and github-dark-dimmed's, unless the page sets `--aui-tok-<class>`. */
const tokenStyle = (cls: number): CSSProperties => {
  const [name, light, dark] = TOKEN_CLASSES[cls] ?? TOKEN_CLASSES[0]!;
  return {
    color: `var(--aui-tok-${name}, light-dark(${light}, ${dark}))`,
  };
};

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
        ...(token.cls !== 0 || token.muted ? tokenStyle(token.cls) : {}),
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

/** A code block: a `pre` of lines, each its tokens. */
export function CodeBlock({
  className,
  tabStop = true,
  children,
}: {
  className: string;
  tabStop?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cn(CONTAINER, className)}>
      <pre
        className="shiki shiki-themes github-light github-dark-dimmed"
        style={PRE_STYLE}
        {...(tabStop && { tabIndex: 0 })}
      >
        <code>{children}</code>
      </pre>
    </div>
  );
}

const BOXED_CODE =
  "[&_pre]:rounded-md! [&_pre]:border-t! [&_pre]:px-3! [&_pre]:py-2.5! [&_pre]:text-[12.5px]!";

/** A code element in a popover or in prose: boxed, its lines as written (those from `rows[0]` up to `rows[1]` when given). */
export function CodeView({
  code,
  rows,
}: {
  code: Code | Element;
  rows?: readonly [from: number, to: number];
}) {
  const lines = useMemo(() => linesOf(textOf(code), code.data?.tokens), [code]);
  return (
    <CodeBlock className={BOXED_CODE}>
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
  "min-w-0 break-words [&_a]:underline [&_a]:underline-offset-2 [&_blockquote]:border-s-2 [&_blockquote]:ps-3 [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_hr]:border-border [&_li+li]:mt-1 [&_ol]:list-decimal [&_ol]:ps-5 [&_ul]:list-disc [&_ul]:ps-5 [&>*+*]:mt-2.5 [&_:not(pre)>code]:bg-foreground/[0.06] [&_:not(pre)>code]:rounded-sm [&_:not(pre)>code]:px-1 [&_:not(pre)>code]:py-px [&_:not(pre)>code]:font-mono [&_:not(pre)>code]:text-[0.9em]";

/** Whether an element sits inside a link, where an image can't be another one. */
const InLink = createContext(false);

/** A remote image would tell the run's author who opened it: a link instead, or text inside a link. */
function Image({ src, alt }: { src: string; alt: string }) {
  const inLink = useContext(InLink);
  return src && !inLink ? (
    <a href={src} target="_blank" rel="noopener noreferrer">
      {alt || src}
    </a>
  ) : (
    <span>{alt || (inLink ? "image" : "")}</span>
  );
}

/** The elements prose holds (mdast-util-to-hast's output): any other is drawn as its children. */
const TAGS = new Set([
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "blockquote",
  "ol",
  "ul",
  "li",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "pre",
  "code",
  "em",
  "strong",
  "del",
  "br",
  "sup",
  "sub",
  "section",
  "span",
  "div",
]);

const PROPS: Record<string, string> = {
  className: "className",
  id: "id",
  start: "start",
  title: "title",
  dataFootnotes: "data-footnotes",
  dataFootnoteRef: "data-footnote-ref",
  dataFootnoteBackref: "data-footnote-backref",
  ariaDescribedBy: "aria-describedby",
  ariaLabel: "aria-label",
};

function propsOf(element: Element): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(element.properties)) {
    const name = PROPS[key];
    if (name === undefined || value === undefined || value === null) continue;
    out[name] = Array.isArray(value) ? value.join(" ") : value;
  }
  const align = element.properties["align"];
  if (typeof align === "string") out["style"] = { textAlign: align };
  return out;
}

function nodesOf(nodes: readonly ElementContent[]): ReactNode {
  return nodes.map((node, i) => <HastNode key={i} node={node} />);
}

/** A hast node of prose, drawn as react-markdown draws it. */
function HastNode({ node }: { node: ElementContent }): ReactNode {
  if (node.type === "text") return node.value;
  if (node.type !== "element") return null;
  const children = () => nodesOf(node.children);
  switch (node.tagName) {
    case "pre": {
      const code = node.children.find(
        (child): child is Element =>
          child.type === "element" && child.tagName === "code",
      );
      return code ? <CodeView code={code} /> : <pre>{children()}</pre>;
    }
    case "a": {
      const href = node.properties["href"];
      return typeof href === "string" && href ? (
        <a href={href} target="_blank" rel="noopener noreferrer">
          <InLink.Provider value>{children()}</InLink.Provider>
        </a>
      ) : (
        <span>{children()}</span>
      );
    }
    case "img":
      return (
        <Image
          src={String(node.properties["src"] ?? "")}
          alt={String(node.properties["alt"] ?? "")}
        />
      );
    case "input":
      return (
        <input
          type="checkbox"
          checked={node.properties["checked"] === true}
          disabled
          readOnly
        />
      );
    case "table":
      return (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[13px] [&_td]:border-b [&_td]:py-1 [&_td]:pe-3 [&_td]:align-top [&_th]:border-b [&_th]:py-1 [&_th]:pe-3 [&_th]:text-start [&_th]:font-medium">
            {children()}
          </table>
        </div>
      );
    default:
      return TAGS.has(node.tagName) ? (
        createElement(
          node.tagName,
          propsOf(node),
          ...(node.children.length ? [children()] : []),
        )
      ) : (
        <>{children()}</>
      );
  }
}

/** Prose: hast from markdown, drawn as a transcript's markdown. */
export const Prose = memo(function Prose({ root }: { root: Root }) {
  return (
    <div className={MARKDOWN}>{nodesOf(root.children as ElementContent[])}</div>
  );
});
