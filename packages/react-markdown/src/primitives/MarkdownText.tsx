"use client";

import {
  INTERNAL,
  type SmoothOptions,
  useMessagePartText,
} from "@assistant-ui/react";
import {
  type ComponentRef,
  type ElementType,
  type FC,
  forwardRef,
  type ForwardRefExoticComponent,
  type RefAttributes,
  createContext,
  memo,
  useDeferredValue,
  useContext,
  useMemo,
  useRef,
  type ComponentPropsWithoutRef,
  type ComponentType,
  createElement,
} from "react";
import ReactMarkdown, { type Options } from "react-markdown";
import type {
  SyntaxHighlighterProps,
  CodeHeaderProps,
  CodeComponent as MarkdownCodeComponentType,
  PreComponent as MarkdownPreComponentType,
} from "../overrides/types";
import type { ComponentsByLanguage } from "../code-fence";
import { PreOverride } from "../overrides/PreOverride";
import {
  DefaultPre,
  DefaultCode,
  DefaultCodeBlockContent,
  DefaultCodeHeader,
} from "../overrides/defaultComponents";
import {
  CodeOverride,
  type CodeOverrideProps,
} from "../overrides/CodeOverride";
import type { Primitive } from "@radix-ui/react-primitive";
import classNames from "classnames";

const { useSmooth, useSmoothStatus, withSmoothContextProvider } = INTERNAL;

type MarkdownRendererProps = Omit<Options, "children"> & { text: string };

type CodeOverrideContextValue = Pick<
  CodeOverrideProps,
  "components" | "componentsByLanguage"
>;

const CodeOverrideContext = createContext<CodeOverrideContextValue | null>(
  null,
);

const MarkdownCodeOverride: FC<
  ComponentPropsWithoutRef<MarkdownCodeComponentType>
> = (props) => {
  const codeOverrides = useContext(CodeOverrideContext)!;
  return <CodeOverride {...codeOverrides} {...props} />;
};

const MarkdownPreOverride: FC<
  ComponentPropsWithoutRef<MarkdownPreComponentType>
> = (props) => {
  const { components } = useContext(CodeOverrideContext)!;
  return <PreOverride {...props} fallbackPre={components.Pre} />;
};

type MdastNode = {
  type: string;
  value?: string;
  children?: MdastNode[];
  position?: { start: { offset?: number }; end: { offset?: number } };
};

const MAX_NESTING_DEPTH = 100;

// A list item, a table row and a table cell are only valid directly under
// their list, table and row, so they are kept and the cut is made on what is
// inside them.
const LIST_AND_TABLE_PARTS = new Set(["listItem", "tableRow", "tableCell"]);

// What follows parsing recurses once per nesting level: the tree transforms of
// remark plugins, the conversions to hast and to React elements, and React's
// commit. A few kilobytes of `>` nest deeply enough to overflow the stack
// there, so a node nested past the limit is swapped for its source text. The
// limit is a parser transform because no other hook runs ahead of the parser
// transforms that later plugins register, such as remark-gfm's autolinks.
function remarkLimitDepth(this: { data(): object }, source: string) {
  const limitDepth = (tree: MdastNode) => {
    const pending: [node: MdastNode, depth: number][] = [[tree, 0]];
    for (let entry = pending.pop(); entry; entry = pending.pop()) {
      const [node, depth] = entry;
      if (!node.children) continue;
      if (depth > MAX_NESTING_DEPTH && !LIST_AND_TABLE_PARTS.has(node.type)) {
        delete node.children;
        node.type = "text";
        node.value = source.slice(
          node.position?.start.offset ?? 0,
          node.position?.end.offset ?? 0,
        );
        continue;
      }
      for (const child of node.children) pending.push([child, depth + 1]);
    }
  };

  const data: { fromMarkdownExtensions?: unknown[] } = this.data();
  (data.fromMarkdownExtensions ??= []).push({ transforms: [limitDepth] });
}

// react-markdown builds a fresh processor and parses the whole accumulated text
// on every render, so a render that carries text it has already parsed is pure
// waste. The renderer is memoized to make that bail out, which only holds while
// its props keep their identity; useStableProps is what keeps a caller's inline
// plugin array from breaking it.
const MarkdownRenderer: FC<MarkdownRendererProps> = memo(
  ({ text, remarkPlugins, rehypePlugins, ...options }) => (
    <ReactMarkdown
      {...options}
      remarkPlugins={[[remarkLimitDepth, text], ...(remarkPlugins ?? [])]}
      rehypePlugins={[...(rehypePlugins ?? []), rehypeContainerDir]}
    >
      {text}
    </ReactMarkdown>
  ),
);
MarkdownRenderer.displayName = "MarkdownRenderer";

// `useDeferredValue` schedules a second render pass whenever its input changes,
// so the deferred path lives in its own component and `defer={false}` never
// mounts it. The urgent pass of that pair carries the previous text, which the
// memoized renderer above turns into a bail-out rather than a second parse.
const DeferredMarkdownRenderer: FC<MarkdownRendererProps> = ({
  text,
  ...options
}) => {
  const deferredText = useDeferredValue(text);
  return <MarkdownRenderer text={deferredText} {...options} />;
};

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Compares two values structurally to `depth` levels, then by identity. One
 * level covers an inline `remarkPlugins={[remarkGfm]}`; two covers an inline
 * `componentsByLanguage={{ mermaid: { SyntaxHighlighter } }}`, which is the
 * shape the guides teach.
 */
const isShallowEqual = (a: unknown, b: unknown, depth = 1): boolean => {
  if (Object.is(a, b)) return true;
  if (depth <= 0) return false;

  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!isShallowEqual(a[i], b[i], depth - 1)) return false;
    }
    return true;
  }

  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = Object.keys(a);
    return (
      keys.length === Object.keys(b).length &&
      keys.every(
        (key) =>
          Object.hasOwn(b, key) && isShallowEqual(a[key], b[key], depth - 1),
      )
    );
  }

  return false;
};

/** Keeps the identity of a value whose contents are unchanged to `depth`. */
function useStableValue<T>(value: T, depth: number): T {
  const previous = useRef(value);
  if (!isShallowEqual(value, previous.current, depth)) previous.current = value;
  return previous.current;
}

/**
 * Keeps the object identity of props whose values did not change, comparing one
 * array level so that an inline `remarkPlugins={[remarkGfm]}` still hits the
 * renderer's memo. A plugin array mutated in place keeps the old identity and is
 * not observed.
 */
function useStableProps<T extends object>(props: T): T {
  const previous = useRef(props);
  const read = (source: T, key: string) =>
    (source as Record<string, unknown>)[key];
  const keys = Object.keys(props);
  const previousKeys = Object.keys(previous.current);

  const unchanged =
    keys.length === previousKeys.length &&
    keys.every(
      (key) =>
        Object.hasOwn(previous.current, key) &&
        isShallowEqual(read(props, key), read(previous.current, key)),
    );

  if (!unchanged) previous.current = props;
  return previous.current;
}

type MarkdownTextPrimitiveElement = ComponentRef<typeof Primitive.div>;
type PrimitiveDivProps = ComponentPropsWithoutRef<typeof Primitive.div>;

export type MarkdownTextPrimitiveProps = Omit<
  Options,
  "components" | "children"
> & {
  className?: string | undefined;
  containerProps?: Omit<PrimitiveDivProps, "children" | "asChild"> | undefined;
  containerComponent?: ElementType | undefined;
  components?:
    | (NonNullable<Options["components"]> & {
        SyntaxHighlighter?: ComponentType<SyntaxHighlighterProps> | undefined;
        CodeHeader?: ComponentType<CodeHeaderProps> | undefined;
      })
    | undefined;
  /**
   * Language-specific component overrides.
   * @example { mermaid: { SyntaxHighlighter: MermaidDiagram } }
   */
  componentsByLanguage?: ComponentsByLanguage | undefined;
  /**
   * Whether to enable smooth text streaming animation.
   * When enabled, text appears with a typing effect as it streams in.
   * Pass a `SmoothOptions` object to tune the reveal rate.
   * Auto-disables under `prefers-reduced-motion: reduce`.
   * @default true
   */
  smooth?: boolean | SmoothOptions | undefined;
  /**
   * Defers markdown parsing and rendering to a lower priority via React's
   * `useDeferredValue`, so urgent work (typing, scrolling) is not blocked by
   * re-parsing the growing message on every streamed token. Intermediate
   * streaming states may be skipped under load; the final text always renders.
   *
   * Must stay constant for the lifetime of the component: the deferred path is
   * a separate component, so toggling this remounts the rendered markdown.
   *
   * @default false
   */
  defer?: boolean | undefined;
  /**
   * Function to transform text before markdown processing.
   */
  preprocess?: (text: string) => string;
};

// Prose blocks take their base direction from their first strong character,
// so an RTL paragraph, list item, quote or heading is not laid out on an
// inherited LTR base. Spread before the caller's components, so a caller
// component for the same tag replaces the default entirely.
const autoDirBlock =
  <
    Tag extends
      | "p"
      | "li"
      | "blockquote"
      | "h1"
      | "h2"
      | "h3"
      | "h4"
      | "h5"
      | "h6",
  >(
    tag: Tag,
  ) =>
  ({
    node: _node,
    dir = "auto",
    ...props
  }: ComponentPropsWithoutRef<Tag> & { node?: unknown }) =>
    createElement(tag, { dir, ...props });

// `dir="auto"` resolves from the first strong character but skips descendants
// that carry their own `dir`, so a loose list item or quote whose paragraph
// has `dir="auto"` would itself fall back to the inherited direction (marker
// and quote border on the wrong side). Those two containers instead resolve
// their direction from their text directly.
const RTL_STRONG =
  /[\u0590-\u05FF\u0600-\u06FF\u0700-\u074F\u0750-\u077F\u0780-\u07BF\u07C0-\u07FF\u0800-\u089F\u08A0-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF\u{10800}-\u{10FFF}\u{1E800}-\u{1EFFF}]/u;
const LETTER = /\p{L}/u;
// Non-letters in those blocks whose bidi class is still R/AL (strong), e.g.
// U+05BE HEBREW PUNCTUATION MAQAF and the NKo digits; the rest (Arabic-Indic
// digits are AN, most punctuation is neutral) must not decide direction.
const RTL_STRONG_NON_LETTER =
  /[\u05BE\u05C0\u05C3\u05C6\u05F3\u05F4\u0608\u060B\u060D\u061B-\u061F\u066D\u06D4\u06FD\u06FE\u0700-\u070D\u070F\u07C0-\u07C9\u07FE\u07FF\uFBB2-\uFBC2\uFDFC\u0830-\u083e\u085e\u061c\u200f\u{1e950}-\u{1e959}]/u;

type HastNode = {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
};

const firstStrongDir = (
  node: HastNode,
  includeCode = false,
): "ltr" | "rtl" | undefined => {
  if (node.type === "text") {
    for (const char of node.value ?? "") {
      if (RTL_STRONG_NON_LETTER.test(char)) return "rtl";
      // Arabic-Indic and European numbers are weak, unlike Indic decimal digits.
      if (
        char === "\u200e" ||
        (/\p{Nd}/u.test(char) &&
          !/[0-9\u0660-\u0669\u06f0-\u06f9\uff10-\uff19\u{1d7ce}-\u{1d7ff}\u{1fbf0}-\u{1fbf9}]/u.test(
            char,
          ))
      )
        return "ltr";
      if (!LETTER.test(char)) continue;
      return RTL_STRONG.test(char) ? "rtl" : "ltr";
    }
    return undefined;
  }
  for (const child of node.children ?? []) {
    if (child.properties?.dir != null) continue;
    // Prose skips inline code with its own dir. A fence or a code-only
    // tight item has no separate paragraph to align with.
    if (
      !includeCode &&
      child.tagName === "code" &&
      node.tagName !== "pre" &&
      !(node.tagName === "li" && node.children?.length === 1)
    )
      continue;
    const dir = firstStrongDir(child, includeCode);
    if (dir) return dir;
  }
  return undefined;
};

// Set on the tree rather than in the default components, so a caller's own
// `li` or `blockquote` receives it as a prop too.
const rehypeContainerDir = () => (tree: HastNode) => {
  const visit = (node: HastNode) => {
    if (node.tagName === "li" || node.tagName === "blockquote") {
      // A container holding only inline code still follows that code.
      const dir = firstStrongDir(node) ?? firstStrongDir(node, true);
      if (dir) node.properties = { dir, ...node.properties };
    }
    node.children?.forEach(visit);
    // Native list padding follows the list, while markers follow individual items.
    if (node.tagName === "ul" || node.tagName === "ol") {
      const items = node.children?.filter((child) => child.tagName === "li");
      const dir = items?.[0]?.properties?.dir;
      if (
        (dir === "rtl" || dir === "ltr") &&
        items?.every((item) => item.properties?.dir === dir)
      ) {
        node.properties = { dir, ...node.properties };
      }
    }
  };
  visit(tree);
};

const AUTO_DIR_BLOCKS = {
  p: autoDirBlock("p"),
  li: autoDirBlock("li"),
  blockquote: autoDirBlock("blockquote"),
  h1: autoDirBlock("h1"),
  h2: autoDirBlock("h2"),
  h3: autoDirBlock("h3"),
  h4: autoDirBlock("h4"),
  h5: autoDirBlock("h5"),
  h6: autoDirBlock("h6"),
};

const MarkdownTextInner: FC<MarkdownTextPrimitiveProps> = ({
  components: userComponents,
  componentsByLanguage,
  smooth = true,
  defer = false,
  preprocess,
  ...rest
}) => {
  const messagePartText = useMessagePartText();

  const { text: revealedText } = useSmooth(messagePartText, smooth);

  // Smoothing tracks what it has already revealed and restarts from empty when
  // the text it receives stops extending that prefix. A preprocess rewrite
  // fires on a closing token and so rewrites already-revealed characters, so it
  // runs on the revealed text rather than ahead of the reveal.
  const text = useMemo(
    () => (preprocess ? preprocess(revealedText) : revealedText),
    [preprocess, revealedText],
  );

  const {
    pre = DefaultPre,
    code = DefaultCode,
    SyntaxHighlighter = DefaultCodeBlockContent,
    CodeHeader = DefaultCodeHeader,
  } = userComponents ?? {};
  const useCodeOverrideComponents = useMemo(() => {
    return {
      Pre: pre,
      Code: code,
      SyntaxHighlighter,
      CodeHeader,
    };
  }, [pre, code, SyntaxHighlighter, CodeHeader]);

  const codeOverrideContextValue = useStableValue(
    useMemo(
      () => ({
        components:
          useCodeOverrideComponents as CodeOverrideContextValue["components"],
        componentsByLanguage,
      }),
      [useCodeOverrideComponents, componentsByLanguage],
    ),
    3,
  );

  // An inline `components={{ h1: MyH1 }}` is a fresh object on every render, so
  // the merged map is stabilized here; without it the renderer sees a new prop
  // identity every render and its memo never bails out.
  const components: Options["components"] = useStableProps(
    useMemo(() => {
      const { pre, code, SyntaxHighlighter, CodeHeader, ...componentsRest } =
        userComponents ?? {};
      return {
        ...AUTO_DIR_BLOCKS,
        ...componentsRest,
        pre: MarkdownPreOverride,
        code: MarkdownCodeOverride,
      };
    }, [userComponents]),
  );

  const Renderer = defer ? DeferredMarkdownRenderer : MarkdownRenderer;
  const stableRest = useStableProps(rest);

  return (
    <CodeOverrideContext.Provider value={codeOverrideContextValue}>
      <Renderer text={text} components={components} {...stableRest} />
    </CodeOverrideContext.Provider>
  );
};

const MarkdownTextPrimitiveImpl: ForwardRefExoticComponent<MarkdownTextPrimitiveProps> &
  RefAttributes<MarkdownTextPrimitiveElement> = forwardRef<
  MarkdownTextPrimitiveElement,
  MarkdownTextPrimitiveProps
>(
  (
    {
      className,
      containerProps,
      containerComponent: Container = "div",
      ...rest
    },
    forwardedRef,
  ) => {
    const status = useSmoothStatus();
    return (
      <Container
        data-status={status.type}
        {...containerProps}
        className={classNames(className, containerProps?.className)}
        ref={forwardedRef}
      >
        <MarkdownTextInner {...rest}></MarkdownTextInner>
      </Container>
    );
  },
);

MarkdownTextPrimitiveImpl.displayName = "MarkdownTextPrimitive";

export const MarkdownTextPrimitive = withSmoothContextProvider(
  MarkdownTextPrimitiveImpl,
);
