"use client";

import "@assistant-ui/react-markdown/styles/dot.css";
import "katex/dist/katex.min.css";

import {
  MarkdownTextPrimitive,
  memoizeMarkdownComponents,
  useIsMarkdownCodeBlock,
} from "@assistant-ui/react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { useAuiState } from "@assistant-ui/react";
import {
  type ComponentProps,
  memo,
  Suspense,
  useEffect,
  useRef,
  useState,
} from "react";
import type { PluggableList } from "unified";
import dynamic from "@/lib/dynamic";

import type { HighlighterProps } from "@/components/assistant-ui/elements/shiki-highlighter.aui";
import { CheckIcon, CopyIcon } from "lucide-react";
import { CodeBlock } from "@/components/ui/code-block";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { preprocessMath } from "@/lib/markdown-math";
import { cn } from "@/lib/utils";
import { guardLazy, lazyComponent } from "@/lib/lazy-component";

// The diagram engine only loads once a mermaid fence arrives, so every other
// route that renders markdown keeps it out of its initial chunk.
// If its chunk fails to load, the fence shows its plain code.
const LazyMermaidDiagram = guardLazy(
  dynamic(
    () =>
      import("@/components/assistant-ui/elements/mermaid-diagram.aui").then(
        (mod) => mod.MermaidDiagram,
      ),
    {
      ssr: false,
      loading: () => (
        <div
          aria-hidden
          className="aui-mermaid-skeleton bg-muted rounded-b-document h-32 animate-pulse"
        />
      ),
    },
  ),
  ({ code }) => <PlainCodeSheet code={code} />,
);

// Shiki and its grammars load with the first code fence. Until then the fence
// shows the same plain code the highlighter renders while a part streams, in
// the same container, so highlighting arrives as a color change only, and
// keeps it if the chunk fails to load.
const SHIKI_CONTAINER =
  "aui-shiki-base [&_pre]:border-border/50 [&_pre]:bg-muted/30! [&_.line]:px-0! [&_pre]:overflow-x-auto [&_pre]:rounded-t-none [&_pre]:rounded-b-xl [&_pre]:border [&_pre]:border-t-0 [&_pre]:p-3.5 [&_pre]:text-[13px] [&_pre]:leading-relaxed";

const ShikiSyntaxHighlighter = lazyComponent(
  () =>
    import("@/components/assistant-ui/elements/shiki-highlighter.aui").then(
      (mod) => mod.SyntaxHighlighter,
    ),
  ({ code }) => <PlainCodeSheet code={code} />,
);

// A table is printed matter like a code sheet, so it gets the same figure: a
// hairline sheet that scrolls on its own rather than pushing the column wide,
// and one action that takes the table with you. Copy reads the rendered rows,
// which is the only place the cell text exists: the memoized markdown
// components are handed rendered children with the hast node stripped, so
// there is no stable per-row key to sort on either.
function MarkdownTable({
  className,
  children,
  ...props
}: ComponentProps<"table">) {
  const ref = useRef<HTMLTableElement>(null);
  const { isCopied, copyToClipboard } = useCopyToClipboard();

  const copy = () => {
    const table = ref.current;
    if (!table) return;

    const rows = [...table.querySelectorAll("tr")].map((row) =>
      [...row.querySelectorAll("th, td")].map((cell) =>
        (cell.textContent ?? "")
          .replace(/\s+/g, " ")
          .trim()
          // The backslash goes first: escaping the pipe alone would turn a cell's
          // own backslash into the escape for it.
          .replace(/[\\|]/g, "\\$&"),
      ),
    );
    if (rows.length === 0) return;

    const width = Math.max(...rows.map((row) => row.length));
    const pad = (row: string[]) =>
      `| ${Array.from({ length: width }, (_, i) => row[i] ?? "").join(" | ")} |`;
    const [header, ...body] = rows;
    copyToClipboard(
      [
        pad(header!),
        `| ${Array.from({ length: width }, () => "---").join(" | ")} |`,
        ...body.map(pad),
      ].join("\n"),
    );
  };

  return (
    <figure className="border-foreground/10 rounded-document my-3 border">
      <div className="border-foreground/10 bg-foreground/[0.025] dark:bg-foreground/[0.04] rounded-t-document flex h-9 items-center justify-between border-b px-3">
        <span className="text-muted-foreground font-mono text-[11px] [font-variant-ligatures:none]">
          table
        </span>
        <button
          type="button"
          onClick={copy}
          aria-label="Copy table as markdown"
          className="text-muted-foreground hover:text-foreground rounded-control grid size-6 place-items-center transition-colors"
        >
          {isCopied ? (
            <CheckIcon className="size-3.5" />
          ) : (
            <CopyIcon className="size-3.5" />
          )}
        </button>
      </div>
      <div className="overflow-x-auto">
        <table
          ref={ref}
          className={cn(
            "aui-md-table w-full border-separate border-spacing-0 text-[13px]",
            className,
          )}
          {...props}
        >
          {children}
        </table>
      </div>
    </figure>
  );
}

// Fenced code and mermaid fences render inside the site's CodeBlock, the same
// code sheet the docs pages use, so the kit highlighter only supplies tokens
// and its own chrome is reset.
const codeSheetReset =
  "[&_pre]:rounded-none [&_pre]:border-0 [&_pre]:bg-transparent! [&_pre]:px-3.5 [&_pre]:py-0 [&_pre]:text-[12.5px] [&_pre]:overflow-visible";

const PlainCodeSheet = ({ code }: { code: string }) => (
  <div className={cn(SHIKI_CONTAINER, codeSheetReset)}>
    <pre>
      <code>{code.trim()}</code>
    </pre>
  </div>
);

const SyntaxHighlighter = (props: HighlighterProps) => (
  <CodeBlock
    title={props.language || undefined}
    copyText={props.code}
    className="my-3"
  >
    <Suspense fallback={<PlainCodeSheet code={props.code} />}>
      <ShikiSyntaxHighlighter {...props} className={codeSheetReset} />
    </Suspense>
  </CodeBlock>
);

const MermaidDiagram = (props: ComponentProps<typeof LazyMermaidDiagram>) => (
  <CodeBlock title="mermaid" copyText={props.code} className="my-3">
    <LazyMermaidDiagram
      {...props}
      className="-my-1.5 rounded-none bg-transparent"
    />
  </CodeBlock>
);

const NoCodeHeader = () => null;

const remarkPlugins = [remarkGfm, remarkMath];

// KaTeX is about 80 kB gzipped and most replies have no math, so rehype-katex
// loads the first time a message looks like it contains some. Until then the
// math renders as remark-math's plain code fallback.
const NO_REHYPE_PLUGINS: PluggableList = [];
let katexPlugins: PluggableList | null = null;
let katexLoad: Promise<PluggableList> | null = null;
export const loadKatexPlugins = () => {
  katexLoad ??= import("rehype-katex").then(
    (mod) => {
      katexPlugins = [mod.default];
      return katexPlugins;
    },
    (error: unknown) => {
      katexLoad = null;
      throw error;
    },
  );
  return katexLoad;
};

// Cheap pre-check for every math syntax preprocessMath understands; only text
// that passes it is normalized and checked for a real, unescaped `$` outside
// code, so currency like `$5` (escaped by preprocessMath) and dollars in code
// spans or fences don't load KaTeX.
const MATH_SYNTAX = /\$|\\\(|\\\[|\[\/math\]|\[\/inline\]/;
const CODE = /(`{3,}|~{3,})[\s\S]*?(?:\1|$)|(`+)[^\n]*?(?<!`)\2(?!`)/g;
const UNESCAPED_DOLLAR = /(?:^|[^\\])\$/;
export const hasMath = (text: string) =>
  MATH_SYNTAX.test(text) &&
  UNESCAPED_DOLLAR.test(preprocessMath(text).replace(CODE, ""));

const useRehypePlugins = () => {
  const needsKatex = useAuiState((s) => {
    if (katexPlugins) return true;
    if (s.part.type !== "text" && s.part.type !== "reasoning") return false;
    return hasMath(s.part.text);
  });
  const [plugins, setPlugins] = useState(katexPlugins);

  useEffect(() => {
    if (!needsKatex || plugins) return;
    let live = true;
    // On failure the math keeps its plain fallback; the next message part
    // that mounts tries again.
    loadKatexPlugins().then(
      (loaded) => {
        if (live) setPlugins(loaded);
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [needsKatex, plugins]);

  return plugins ?? NO_REHYPE_PLUGINS;
};
const componentsByLanguage = {
  mermaid: { SyntaxHighlighter: MermaidDiagram },
};

const MarkdownTextImpl = () => {
  const rehypePlugins = useRehypePlugins();
  return (
    <MarkdownTextPrimitive
      remarkPlugins={remarkPlugins}
      rehypePlugins={rehypePlugins}
      componentsByLanguage={componentsByLanguage}
      preprocess={preprocessMath}
      className="aui-md [&_.katex-display]:overflow-x-auto [&_.katex-display]:overflow-y-hidden [&_.katex-display]:py-1"
      components={defaultComponents}
      defer
    />
  );
};

export const MarkdownText = memo(MarkdownTextImpl);

const defaultComponents = memoizeMarkdownComponents({
  SyntaxHighlighter,
  CodeHeader: NoCodeHeader,
  h1: ({ className, ...props }) => (
    <h1
      dir="auto"
      className={cn(
        "aui-md-h1 mt-5 mb-2 scroll-m-20 text-xl font-semibold first:mt-0 last:mb-0",
        className,
      )}
      {...props}
    />
  ),
  h2: ({ className, ...props }) => (
    <h2
      dir="auto"
      className={cn(
        "aui-md-h2 mt-5 mb-2 scroll-m-20 text-lg font-semibold first:mt-0 last:mb-0",
        className,
      )}
      {...props}
    />
  ),
  h3: ({ className, ...props }) => (
    <h3
      dir="auto"
      className={cn(
        "aui-md-h3 mt-4 mb-1.5 scroll-m-20 text-base font-semibold first:mt-0 last:mb-0",
        className,
      )}
      {...props}
    />
  ),
  h4: ({ className, ...props }) => (
    <h4
      dir="auto"
      className={cn(
        "aui-md-h4 mt-3.5 mb-1 scroll-m-20 text-base font-medium first:mt-0 last:mb-0",
        className,
      )}
      {...props}
    />
  ),
  h5: ({ className, ...props }) => (
    <h5
      dir="auto"
      className={cn(
        "aui-md-h5 mt-3 mb-1 text-sm font-semibold first:mt-0 last:mb-0",
        className,
      )}
      {...props}
    />
  ),
  h6: ({ className, ...props }) => (
    <h6
      dir="auto"
      className={cn(
        "aui-md-h6 mt-3 mb-1 text-sm font-medium first:mt-0 last:mb-0",
        className,
      )}
      {...props}
    />
  ),
  p: ({ className, ...props }) => (
    <p
      dir="auto"
      className={cn(
        "aui-md-p my-3 leading-relaxed first:mt-0 last:mb-0",
        className,
      )}
      {...props}
    />
  ),
  a: ({ className, ...props }) => (
    <a
      className={cn(
        "aui-md-a text-primary hover:text-primary/80 underline underline-offset-2",
        className,
      )}
      {...props}
    />
  ),
  blockquote: ({ className, ...props }) => (
    <blockquote
      dir="auto"
      className={cn(
        "aui-md-blockquote border-muted-foreground/30 text-muted-foreground my-3 border-s-2 ps-4",
        className,
      )}
      {...props}
    />
  ),
  ul: ({ className, ...props }) => (
    <ul
      className={cn(
        "aui-md-ul marker:text-muted-foreground my-3 list-disc [&>li]:mt-1",
        className,
      )}
      {...props}
    />
  ),
  ol: ({ className, ...props }) => (
    <ol
      className={cn(
        "aui-md-ol marker:text-muted-foreground my-3 list-decimal [&>li]:mt-1",
        className,
      )}
      {...props}
    />
  ),
  hr: ({ className, ...props }) => (
    <hr
      className={cn("aui-md-hr border-muted-foreground/20 my-3", className)}
      {...props}
    />
  ),
  table: ({ className, ...props }) => (
    <MarkdownTable className={className} {...props} />
  ),
  th: ({ className, ...props }) => (
    <th
      className={cn(
        "aui-md-th border-foreground/10 border-b px-3 py-1.5 text-start font-medium [[align=center]]:text-center [[align=right]]:text-right",
        className,
      )}
      {...props}
    />
  ),
  td: ({ className, ...props }) => (
    <td
      className={cn(
        "aui-md-td border-foreground/10 border-b px-3 py-1.5 text-start [[align=center]]:text-center [[align=right]]:text-right",
        className,
      )}
      {...props}
    />
  ),
  tr: ({ className, ...props }) => (
    <tr className={cn("aui-md-tr m-0 p-0", className)} {...props} />
  ),
  li: ({ className, ...props }) => (
    <li
      dir="auto"
      className={cn("aui-md-li ms-5 text-start leading-relaxed", className)}
      {...props}
    />
  ),
  strong: ({ className, ...props }) => (
    <strong
      className={cn("aui-md-strong font-semibold", className)}
      {...props}
    />
  ),
  sup: ({ className, ...props }) => (
    <sup
      className={cn("aui-md-sup [&>a]:text-xs [&>a]:no-underline", className)}
      {...props}
    />
  ),
  pre: ({ className, ...props }) => (
    <pre
      className={cn(
        "aui-md-pre border-border/50 bg-muted/30 overflow-x-auto rounded-t-none rounded-b-xl border border-t-0 p-3.5 text-[13px] leading-relaxed",
        className,
      )}
      {...props}
    />
  ),
  code: function Code({ className, ...props }) {
    const isCodeBlock = useIsMarkdownCodeBlock();
    return (
      <code
        className={cn(
          !isCodeBlock &&
            "aui-md-inline-code bg-muted rounded-md px-1.5 py-0.5 font-mono text-[0.85em]",
          className,
        )}
        {...props}
      />
    );
  },
});
