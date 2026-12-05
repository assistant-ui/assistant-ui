import type { ComponentProps, ReactNode } from "react";
import { cn } from "./utils";

export function DocsPageShell({
  toc,
  footer,
  children,
  mainProps,
}: {
  /**
   * The page's table of contents. Pass it only when it renders something, for
   * `DocsTableOfContents` when `items` is not empty: any `toc` reserves the
   * column from the first paint, so an empty one leaves that column blank.
   */
  toc?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  mainProps?: Omit<ComponentProps<"main">, "children">;
}) {
  return (
    // The TOC follows <main>, so a column keyed only on `:has(.docs-toc)` appears mid-parse and shifts the article.
    <div className="docs-layout" data-toc={toc ? "" : undefined}>
      <main
        {...mainProps}
        className={cn(
          "mx-auto w-full max-w-(--docs-article-width) justify-self-center px-4 pt-4 pb-10 md:px-6",
          mainProps?.className,
        )}
      >
        {children}
      </main>
      {toc}
      {footer && (
        <footer className="mx-auto w-full max-w-(--docs-article-width) justify-self-center px-4 pb-10 md:px-6">
          <div className="border-t pt-6">{footer}</div>
        </footer>
      )}
    </div>
  );
}

export function DocsBody({ className, ...props }: ComponentProps<"article">) {
  return <article {...props} className={cn("docs-prose prose", className)} />;
}
