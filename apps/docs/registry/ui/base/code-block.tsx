"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { CheckIcon, CopyIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

export interface CodeBlockProps extends Omit<
  ComponentProps<"figure">,
  "title"
> {
  /** Label in the header, usually the file name. */
  title?: ReactNode;
  /** Classes for the scrollable code region, e.g. a max height. */
  viewportClassName?: string;
  /** Text for the copy button; defaults to the rendered code's text. */
  copyText?: string;
  /** Called after the copy button writes the clipboard. */
  onCopied?: () => void;
  /** Numbers the lines when the `pre` does not carry `data-line-numbers` itself. */
  lineNumbers?: boolean;
  maxCollapsedLines?: number | undefined;
}

function CopyButton({
  getText,
  onCopied,
  className,
}: {
  getText: () => string;
  onCopied?: (() => void) | undefined;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const unmounted = useRef(false);

  useEffect(() => {
    unmounted.current = false;
    return () => {
      unmounted.current = true;
      clearTimeout(copyTimer.current);
      setCopied(false);
    };
  }, []);

  return (
    <button
      type="button"
      aria-label="Copy code"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(getText());
        } catch {
          return;
        }
        onCopied?.();
        // The write can settle after the button is gone, and a confirmation
        // started then would outlive the cleanup that was meant to cancel it.
        if (unmounted.current) return;
        setCopied(true);
        clearTimeout(copyTimer.current);
        copyTimer.current = setTimeout(() => setCopied(false), 1500);
      }}
      className={cn(
        "text-muted-foreground hover:text-foreground/90 focus-visible:ring-foreground/20 hover:bg-foreground/[0.06] dark:hover:bg-foreground/[0.09] grid size-7 shrink-0 place-items-center rounded-full outline-hidden transition-[background-color,color,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:ring-1 active:scale-[0.96] motion-reduce:transition-none",
        className,
      )}
    >
      {copied ? (
        <CheckIcon className="size-3.5" />
      ) : (
        <CopyIcon className="size-3.5" />
      )}
    </button>
  );
}

/**
 * Chrome for highlighted code: a soft tinted field with an optional title
 * header and a copy button. Children carry the `pre` element; tokens read
 * shiki's inline colors or `--shiki-light`, and in dark mode fall back to
 * `--shiki-dark`. Lines render as blocks on a `w-max` surface so
 * highlighted rows paint past the scroll fold, and `data-line-numbers` on the
 * `pre` (or the `lineNumbers` prop) turns on a CSS counter gutter.
 */
export function CodeBlock({
  title,
  viewportClassName,
  copyText,
  onCopied,
  lineNumbers,
  maxCollapsedLines,
  className,
  children,
  ...props
}: CodeBlockProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const viewportId = useId();
  const [lineCount, setLineCount] = useState(0);
  const [collapsedHeight, setCollapsedHeight] = useState<string>();
  const [expanded, setExpanded] = useState(false);
  const getText = () =>
    copyText ?? viewportRef.current?.querySelector("pre")?.textContent ?? "";
  const collapsedLines = Math.floor(maxCollapsedLines ?? 0);
  const isCollapsible = collapsedLines > 0 && lineCount > collapsedLines;
  const isCollapsed = isCollapsible && !expanded;

  useIsomorphicLayoutEffect(() => {
    const viewport = viewportRef.current;

    if (!viewport || collapsedLines <= 0) {
      setLineCount(0);
      setCollapsedHeight(undefined);
      return;
    }

    const measure = () => {
      const pre = viewport.querySelector("pre");
      if (!pre) {
        setLineCount(0);
        setCollapsedHeight(undefined);
        return;
      }
      const lines = pre.querySelectorAll(".line");
      const nextLineCount =
        lines.length ||
        pre.textContent?.replace(/\n$/, "").split("\n").length ||
        0;
      const line = lines[0];
      const lineHeight =
        line?.getBoundingClientRect().height ||
        Number.parseFloat(getComputedStyle(line ?? pre).lineHeight) ||
        Number.parseFloat(getComputedStyle(viewport).lineHeight);
      const viewportStyle = getComputedStyle(viewport);
      const verticalPadding =
        (Number.parseFloat(viewportStyle.paddingBlockStart) || 0) +
        (Number.parseFloat(viewportStyle.paddingBlockEnd) || 0);

      setLineCount(nextLineCount);
      setCollapsedHeight(
        Number.isFinite(lineHeight) && lineHeight > 0
          ? `${lineHeight * collapsedLines + verticalPadding}px`
          : `calc(${collapsedLines}lh + ${verticalPadding || 0}px)`,
      );
    };

    measure();
    const observer = new MutationObserver(measure);
    observer.observe(viewport, {
      childList: true,
      characterData: true,
      subtree: true,
    });
    return () => observer.disconnect();
  }, [children, collapsedLines]);

  return (
    <figure
      className={cn(
        "not-prose not-fumadocs-codeblock bg-foreground/[0.04] dark:bg-foreground/[0.06] group/code relative my-6 flex min-w-0 flex-col overflow-hidden rounded-2xl forced-colors:border",
        className,
      )}
      {...props}
    >
      {title ? (
        <figcaption className="flex h-10 shrink-0 items-center justify-between gap-2 py-0 ps-4 pe-1.5">
          <span className="text-muted-foreground min-w-0 truncate font-mono text-[11px] tracking-tight">
            {title}
          </span>
          <CopyButton getText={getText} onCopied={onCopied} />
        </figcaption>
      ) : (
        <CopyButton
          getText={getText}
          onCopied={onCopied}
          className="bg-background/80 dark:bg-popover/80 absolute end-1.5 top-1.5 z-10 opacity-0 backdrop-blur-sm transition-[background-color,color,scale,opacity] group-hover/code:opacity-100 focus-visible:opacity-100 [@media(pointer:coarse)]:opacity-100"
        />
      )}
      <div className="relative min-w-0">
        <div
          ref={viewportRef}
          id={isCollapsible ? viewportId : undefined}
          role="region"
          aria-label="Code"
          tabIndex={0}
          style={isCollapsed ? { maxHeight: collapsedHeight } : undefined}
          className={cn(
            "focus-visible:ring-foreground/20 overflow-x-auto py-3 font-mono text-[12.5px] leading-relaxed outline-none [font-variant-ligatures:none] focus-visible:ring-1 focus-visible:ring-inset",
            isCollapsed && "overflow-y-hidden",
            "[&_code]:bg-transparent! [&_pre]:w-max [&_pre]:min-w-full [&_pre]:bg-transparent! [&_pre]:px-4",
            "[&_.line]:inline-block [&_.line]:min-h-[1lh] [&_.line]:w-full",
            "[&_code_span]:[color:var(--shiki-light,inherit)]",
            "dark:[&_code_span]:[color:var(--shiki-dark)]!",
            "[&_.highlighted]:bg-blue-500/8 [&_.highlighted]:shadow-[inset_2px_0_0_var(--color-blue-500)] dark:[&_.highlighted]:bg-blue-500/12",
            "[&_pre[data-line-numbers]]:[counter-reset:line]",
            "[&_pre[data-line-numbers]_.line]:relative [&_pre[data-line-numbers]_.line]:pl-8 [&_pre[data-line-numbers]_.line]:[counter-increment:line]",
            "[&_pre[data-line-numbers]_.line]:before:text-muted-foreground/40 [&_pre[data-line-numbers]_.line]:before:absolute [&_pre[data-line-numbers]_.line]:before:left-0 [&_pre[data-line-numbers]_.line]:before:w-5 [&_pre[data-line-numbers]_.line]:before:text-right [&_pre[data-line-numbers]_.line]:before:tabular-nums [&_pre[data-line-numbers]_.line]:before:[content:counter(line)]",
            lineNumbers &&
              "[&_.line]:before:text-muted-foreground/40 [counter-reset:line] [&_.line]:relative [&_.line]:pl-8 [&_.line]:[counter-increment:line] [&_.line]:before:absolute [&_.line]:before:left-0 [&_.line]:before:w-5 [&_.line]:before:text-right [&_.line]:before:tabular-nums [&_.line]:before:[content:counter(line)]",
            viewportClassName,
          )}
        >
          {children}
        </div>
        {isCollapsed && (
          <div
            aria-hidden="true"
            className="from-foreground/[0.04] dark:from-foreground/[0.06] pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t to-transparent"
          />
        )}
      </div>
      {isCollapsible && (
        <button
          type="button"
          aria-controls={viewportId}
          aria-expanded={!isCollapsed}
          onClick={() => setExpanded((value) => !value)}
          className="text-muted-foreground hover:text-foreground/90 focus-visible:ring-foreground/20 hover:bg-foreground/[0.06] dark:hover:bg-foreground/[0.09] mx-2.5 mb-2.5 h-6 self-start rounded-full px-2.5 text-xs transition-[background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none focus-visible:ring-1 motion-reduce:transition-none"
        >
          {isCollapsed ? `Show all ${lineCount} lines` : "Show less"}
        </button>
      )}
    </figure>
  );
}
