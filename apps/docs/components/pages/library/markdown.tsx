import { type ComponentProps, isValidElement } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { DeferredHighlight } from "@/components/shared/deferred-highlight";
import { CodeBlock } from "@/components/ui/code-block";
import { cn } from "@/lib/utils";

const heading = "text-foreground scroll-mt-6 font-medium text-balance";

function Pre({ children }: ComponentProps<"pre">) {
  const code = isValidElement<ComponentProps<"code">>(children)
    ? children.props
    : null;
  const language = /language-([\w-]+)/.exec(code?.className ?? "")?.[1];
  return (
    <CodeBlock className="my-5">
      <DeferredHighlight
        language={language ?? "plaintext"}
        theme={{ light: "github-light", dark: "github-dark" }}
        className="code-cascade"
        addDefaultStyles={false}
        showLanguage={false}
      >
        {String(code?.children ?? "").replace(/\n$/, "")}
      </DeferredHighlight>
    </CodeBlock>
  );
}

const components: Components = {
  h1: ({ node: _, className, ...props }) => (
    <h1
      className={cn(
        heading,
        "font-display tracking-section text-2xl font-[550]",
        className,
      )}
      {...props}
    />
  ),
  h2: ({ node: _, className, ...props }) => (
    <h2
      className={cn(
        heading,
        "border-foreground/10 mt-10 border-t pt-6 text-base",
        className,
      )}
      {...props}
    />
  ),
  h3: ({ node: _, className, ...props }) => (
    <h3 className={cn(heading, "mt-8 text-sm", className)} {...props} />
  ),
  h4: ({ node: _, className, ...props }) => (
    <h4 className={cn(heading, "mt-6 text-[13px]", className)} {...props} />
  ),
  p: ({ node: _, className, ...props }) => (
    <p className={cn("mt-4 first:mt-0", className)} {...props} />
  ),
  a: ({ node: _, className, ...props }) => (
    <a
      className={cn(
        "text-foreground decoration-foreground/30 hover:decoration-foreground focus-visible:ring-ring/50 rounded-sm font-medium underline underline-offset-4 transition-colors outline-none focus-visible:ring-1",
        className,
      )}
      {...props}
    />
  ),
  strong: ({ node: _, className, ...props }) => (
    <strong
      className={cn("text-foreground font-medium", className)}
      {...props}
    />
  ),
  ul: ({ node: _, className, ...props }) => (
    <ul
      className={cn(
        "marker:text-foreground/30 mt-4 flex list-disc flex-col gap-1.5 ps-5",
        className,
      )}
      {...props}
    />
  ),
  ol: ({ node: _, className, ...props }) => (
    <ol
      className={cn(
        "marker:text-muted-foreground mt-4 flex list-decimal flex-col gap-1.5 ps-5 marker:tabular-nums",
        className,
      )}
      {...props}
    />
  ),
  li: ({ node: _, className, ...props }) => (
    <li
      className={cn("ps-1 [&>ol]:mt-1.5 [&>ul]:mt-1.5", className)}
      {...props}
    />
  ),
  blockquote: ({ node: _, className, ...props }) => (
    <blockquote
      className={cn("border-foreground/15 mt-4 border-s-2 ps-4", className)}
      {...props}
    />
  ),
  hr: ({ node: _, className, ...props }) => (
    <hr className={cn("border-foreground/10 my-8", className)} {...props} />
  ),
  code: ({ node: _, className, ...props }) => (
    <code
      className={cn(
        "bg-foreground/[0.06] text-foreground rounded-sm px-1 py-0.5 font-mono text-[0.9em]",
        className,
      )}
      {...props}
    />
  ),
  pre: ({ node: _, ...props }) => <Pre {...props} />,
  table: ({ node: _, className, ...props }) => (
    <div className="border-foreground/10 mt-5 overflow-x-auto rounded-[var(--lib-field,12px)] border">
      <table
        className={cn(
          "w-full border-collapse text-left text-[13px]",
          className,
        )}
        {...props}
      />
    </div>
  ),
  th: ({ node: _, className, ...props }) => (
    <th
      className={cn(
        "border-foreground/10 text-foreground border-b px-3 py-2 text-xs font-medium whitespace-nowrap",
        className,
      )}
      {...props}
    />
  ),
  td: ({ node: _, className, ...props }) => (
    <td
      className={cn(
        "border-foreground/10 border-t px-3 py-2 align-top [tr:first-child>&]:border-t-0",
        className,
      )}
      {...props}
    />
  ),
};

/** A Markdown file drawn as a page in the Library's own type: its headings, lists, tables and highlighted code. */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="text-foreground/75 mx-auto max-w-3xl text-sm leading-relaxed">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
