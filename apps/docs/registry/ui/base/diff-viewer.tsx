"use client";

import { type ComponentProps, useId, useMemo, useState } from "react";
import type { SyntaxHighlighterProps } from "@assistant-ui/react-markdown";
import { cva, type VariantProps } from "class-variance-authority";
import { CheckIcon, CopyIcon } from "lucide-react";

import {
  computeDiff,
  parsePatch,
  type ParsedFile,
  type ParsedLine,
  type SplitLinePair,
} from "@/components/ui/diff-viewer";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { cn } from "@/lib/utils";

function formatDiffLine(line: ParsedLine): string {
  if (line.type === "marker") return line.content;
  const indicator = line.type === "add" ? "+" : line.type === "del" ? "-" : " ";
  return `${indicator}${line.content}`;
}

function formatDiffFileName(name: string | undefined, prefix: "a" | "b") {
  return name === "/dev/null" ? name : `${prefix}/${name ?? "file"}`;
}

function formatUnifiedDiff(file: ParsedFile): string {
  return [
    `--- ${formatDiffFileName(file.oldName, "a")}`,
    `+++ ${formatDiffFileName(file.newName, "b")}`,
    ...file.hunks.flatMap((hunk) => [
      hunk.header,
      ...hunk.lines.map(formatDiffLine),
    ]),
  ].join("\n");
}

function pairLinesForSplit(lines: ParsedLine[]): SplitLinePair[] {
  const pairs: SplitLinePair[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i]!;
    if (line.type === "normal") {
      pairs.push({ left: line, right: line });
      i++;
    } else if (line.type === "del") {
      const deletions: ParsedLine[] = [];
      while (i < lines.length && lines[i]!.type === "del") {
        deletions.push(lines[i]!);
        i++;
      }
      const additions: ParsedLine[] = [];
      while (i < lines.length && lines[i]!.type === "add") {
        additions.push(lines[i]!);
        i++;
      }
      const maxLen = Math.max(deletions.length, additions.length);
      for (let j = 0; j < maxLen; j++) {
        pairs.push({
          left: deletions[j] ?? null,
          right: additions[j] ?? null,
        });
      }
    } else {
      pairs.push({ left: null, right: line });
      i++;
    }
  }
  return pairs;
}

const diffViewerVariants = cva(
  "aui-diff-viewer overflow-hidden rounded-2xl font-mono leading-relaxed [font-variant-ligatures:none]",
  {
    variants: {
      variant: {
        default:
          "bg-foreground/[0.04] dark:bg-foreground/[0.06] forced-colors:border",
        ghost: "bg-transparent",
        muted:
          "bg-foreground/[0.07] dark:bg-foreground/[0.1] forced-colors:border",
      },
      size: {
        sm: "text-[11px]",
        default: "text-[12.5px]",
        lg: "text-[13.5px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

const diffLineVariants = cva("flex", {
  variants: {
    type: {
      add: "bg-[var(--diff-add-bg,var(--_diff-add-bg))] shadow-[inset_2px_0_0_var(--diff-add-rule,transparent)] [--_diff-add-bg:color-mix(in_oklab,var(--color-green-500)_10%,transparent)] dark:[--_diff-add-bg:color-mix(in_oklab,var(--color-green-500)_12%,transparent)]",
      del: "bg-[var(--diff-del-bg,var(--_diff-del-bg))] shadow-[inset_2px_0_0_var(--diff-del-rule,transparent)] [--_diff-del-bg:color-mix(in_oklab,var(--color-red-500)_10%,transparent)] dark:[--_diff-del-bg:color-mix(in_oklab,var(--color-red-500)_12%,transparent)]",
      normal: "",
      marker: "",
      empty: "",
    },
  },
  defaultVariants: {
    type: "normal",
  },
});

const diffLineTextVariants = cva("", {
  variants: {
    type: {
      add: "text-[var(--diff-add-text,var(--color-green-700))] dark:text-[var(--diff-add-text-dark,var(--color-green-300))]",
      del: "text-[var(--diff-del-text,var(--color-red-700))] dark:text-[var(--diff-del-text-dark,var(--color-red-300))]",
      normal: "",
      marker: "",
      empty: "",
    },
  },
  defaultVariants: {
    type: "normal",
  },
});

function getFileExtension(filename?: string | undefined): string {
  const ext = filename?.split(".").pop()?.toLowerCase();
  if (!ext) return "";
  return ext.toUpperCase();
}

function DiffViewerFileBadge({ filename }: { filename?: string | undefined }) {
  const ext = getFileExtension(filename);
  if (!ext) return null;

  return (
    <span
      data-slot="diff-viewer-file-badge"
      className="bg-foreground/[0.06] text-muted-foreground dark:bg-foreground/[0.09] inline-flex h-4 shrink-0 items-center rounded-full px-1.5 text-[9px] leading-none font-medium tracking-tight"
    >
      {ext}
    </span>
  );
}

function DiffViewerStats({
  additions,
  deletions,
}: {
  additions: number;
  deletions: number;
}) {
  return (
    <span
      data-slot="diff-viewer-stats"
      className="flex shrink-0 gap-1.5 text-[11px] tracking-tight tabular-nums"
    >
      <span className="text-green-600 dark:text-green-400">+{additions}</span>
      <span className="text-red-600 dark:text-red-400">−{deletions}</span>
    </span>
  );
}

function DiffViewerFile({ className, ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="diff-viewer-file" className={cn(className)} {...props} />
  );
}

function DiffViewerContent({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="diff-viewer-content"
      className={cn("overflow-x-auto", className)}
      {...props}
    />
  );
}

interface DiffViewerHeaderProps extends ComponentProps<"div"> {
  oldName?: string | undefined;
  newName?: string | undefined;
  additions?: number | undefined;
  deletions?: number | undefined;
  showIcon?: boolean | undefined;
  showStats?: boolean | undefined;
  copyText?: string | undefined;
  copyable?: boolean | undefined;
}

function DiffViewerHeader({
  oldName,
  newName,
  additions = 0,
  deletions = 0,
  showIcon = false,
  showStats = true,
  copyText,
  copyable = true,
  className,
  ...props
}: DiffViewerHeaderProps) {
  const { isCopied, copyToClipboard } = useCopyToClipboard({
    copiedDuration: 1500,
  });

  if (!oldName && !newName) return null;

  const displayName = newName || oldName;

  return (
    <div
      data-slot="diff-viewer-header"
      className={cn(
        "text-muted-foreground flex h-10 items-center gap-2 ps-4 pe-1.5 font-mono text-[11px] tracking-tight",
        className,
      )}
      {...props}
    >
      {showIcon && <DiffViewerFileBadge filename={displayName} />}
      <span className="min-w-0 flex-1 truncate">
        {oldName && newName && oldName !== newName ? (
          <>
            <span className="text-muted-foreground/70">{oldName}</span>
            <span className="text-muted-foreground/50">{" → "}</span>
            <span className="text-foreground/90">{newName}</span>
          </>
        ) : (
          displayName
        )}
      </span>
      {showStats && (additions > 0 || deletions > 0) && (
        <DiffViewerStats additions={additions} deletions={deletions} />
      )}
      {copyable && copyText && (
        <button
          type="button"
          aria-label={`Copy diff of ${displayName}`}
          onClick={() => copyToClipboard(copyText)}
          className="text-muted-foreground hover:text-foreground/90 focus-visible:ring-foreground/20 hover:bg-foreground/[0.06] dark:hover:bg-foreground/[0.09] grid size-7 shrink-0 place-items-center rounded-full outline-hidden transition-[background-color,color,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:ring-1 active:scale-[0.96] motion-reduce:transition-none"
        >
          {isCopied ? (
            <CheckIcon className="size-3.5" />
          ) : (
            <CopyIcon className="size-3.5" />
          )}
        </button>
      )}
    </div>
  );
}

interface DiffViewerLineProps extends ComponentProps<"div"> {
  line: ParsedLine;
  showLineNumbers?: boolean | undefined;
}

function DiffViewerLine({
  line,
  showLineNumbers = true,
  className,
  ...props
}: DiffViewerLineProps) {
  const indicator =
    line.type === "add"
      ? "+"
      : line.type === "del"
        ? "-"
        : line.type === "marker"
          ? ""
          : " ";

  return (
    <div
      data-slot="diff-viewer-line"
      data-type={line.type}
      className={cn(diffLineVariants({ type: line.type }), className)}
      {...props}
    >
      {showLineNumbers && (
        <span
          data-slot="diff-viewer-line-number"
          className="text-muted-foreground/50 w-10 shrink-0 px-2 text-end tabular-nums select-none"
        >
          {line.type === "marker"
            ? ""
            : line.type === "del"
              ? line.oldLineNumber
              : line.type === "add"
                ? line.newLineNumber
                : line.oldLineNumber}
        </span>
      )}
      <span
        data-slot="diff-viewer-indicator"
        className={cn(
          "w-4 shrink-0 text-center select-none",
          diffLineTextVariants({ type: line.type }),
        )}
      >
        {indicator}
      </span>
      <span
        data-slot="diff-viewer-content"
        className="flex-1 pe-4 break-all whitespace-pre-wrap"
      >
        {line.content}
      </span>
    </div>
  );
}

interface DiffViewerSplitLineProps extends ComponentProps<"div"> {
  pair: SplitLinePair;
  showLineNumbers?: boolean | undefined;
}

function DiffViewerSplitLine({
  pair,
  showLineNumbers = true,
  className,
  ...props
}: DiffViewerSplitLineProps) {
  const { left, right } = pair;

  return (
    <div
      data-slot="diff-viewer-split-line"
      className={cn("flex", className)}
      {...props}
    >
      <div
        data-slot="diff-viewer-split-left"
        data-type={left?.type ?? "empty"}
        className={cn(
          "border-border/60 flex w-1/2 border-e",
          diffLineVariants({ type: left?.type ?? "empty" }),
        )}
      >
        {showLineNumbers && (
          <span className="text-muted-foreground/50 w-10 shrink-0 px-2 text-end tabular-nums select-none">
            {left?.oldLineNumber ?? ""}
          </span>
        )}
        <span
          className={cn(
            "w-4 shrink-0 text-center select-none",
            diffLineTextVariants({ type: left?.type ?? "empty" }),
          )}
        >
          {left
            ? left.type === "del"
              ? "-"
              : left.type === "marker"
                ? ""
                : " "
            : ""}
        </span>
        <span className="flex-1 pe-4 break-all whitespace-pre-wrap">
          {left?.content ?? ""}
        </span>
      </div>
      <div
        data-slot="diff-viewer-split-right"
        data-type={right?.type ?? "empty"}
        className={cn(
          "flex w-1/2",
          diffLineVariants({ type: right?.type ?? "empty" }),
        )}
      >
        {showLineNumbers && (
          <span className="text-muted-foreground/50 w-10 shrink-0 px-2 text-end tabular-nums select-none">
            {right?.newLineNumber ?? ""}
          </span>
        )}
        <span
          className={cn(
            "w-4 shrink-0 text-center select-none",
            diffLineTextVariants({ type: right?.type ?? "empty" }),
          )}
        >
          {right
            ? right.type === "add"
              ? "+"
              : right.type === "marker"
                ? ""
                : " "
            : ""}
        </span>
        <span className="flex-1 pe-4 break-all whitespace-pre-wrap">
          {right?.content ?? ""}
        </span>
      </div>
    </div>
  );
}

interface DiffViewerFileContentProps {
  file: ParsedFile;
  splitLinePairs: SplitLinePair[];
  viewMode: "split" | "unified";
  showLineNumbers: boolean;
  showIcon: boolean;
  showStats: boolean;
  copyable: boolean;
  maxCollapsedLines: number | undefined;
}

function DiffViewerFileContent({
  file,
  splitLinePairs,
  viewMode,
  showLineNumbers,
  showIcon,
  showStats,
  copyable,
  maxCollapsedLines,
}: DiffViewerFileContentProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const contentId = useId();
  const renderedLineCount =
    viewMode === "split" ? splitLinePairs.length : file.lines.length;
  const isCollapsible =
    maxCollapsedLines !== undefined &&
    maxCollapsedLines >= 0 &&
    renderedLineCount > maxCollapsedLines;
  const isCollapsed = isCollapsible && !isExpanded;
  const visibleLineCount = isCollapsed ? maxCollapsedLines : renderedLineCount;

  return (
    <DiffViewerFile className="border-border/60 [contain-intrinsic-size:auto_240px] [content-visibility:auto] not-first:border-t">
      <DiffViewerHeader
        oldName={file.oldName}
        newName={file.newName}
        additions={file.additions}
        deletions={file.deletions}
        showIcon={showIcon}
        showStats={showStats}
        copyText={formatUnifiedDiff(file)}
        copyable={copyable}
      />
      <DiffViewerContent id={contentId} className="py-2">
        {viewMode === "split"
          ? splitLinePairs
              .slice(0, visibleLineCount)
              .map((pair, pairIndex) => (
                <DiffViewerSplitLine
                  key={pairIndex}
                  pair={pair}
                  showLineNumbers={showLineNumbers}
                />
              ))
          : file.lines
              .slice(0, visibleLineCount)
              .map((line, lineIndex) => (
                <DiffViewerLine
                  key={lineIndex}
                  line={line}
                  showLineNumbers={showLineNumbers}
                />
              ))}
      </DiffViewerContent>
      {isCollapsible && (
        <div className="flex px-2.5 pb-2.5">
          <button
            type="button"
            aria-expanded={!isCollapsed}
            aria-controls={contentId}
            onClick={() => setIsExpanded((expanded) => !expanded)}
            className="text-muted-foreground hover:text-foreground/90 focus-visible:ring-foreground/20 hover:bg-foreground/[0.06] dark:hover:bg-foreground/[0.09] h-6 rounded-full px-2.5 font-sans text-xs transition-[background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none focus-visible:ring-1 motion-reduce:transition-none"
          >
            {isCollapsed ? `Show all ${renderedLineCount} lines` : "Show less"}
          </button>
        </div>
      )}
    </DiffViewerFile>
  );
}

export type DiffViewerProps = Partial<SyntaxHighlighterProps> &
  VariantProps<typeof diffViewerVariants> & {
    patch?: string | undefined;
    oldFile?: { content: string; name?: string | undefined } | undefined;
    newFile?: { content: string; name?: string | undefined } | undefined;
    viewMode?: "split" | "unified" | undefined;
    showLineNumbers?: boolean | undefined;
    showIcon?: boolean | undefined;
    showStats?: boolean | undefined;
    copyable?: boolean | undefined;
    maxCollapsedLines?: number | undefined;
    className?: string | undefined;
  };

function DiffViewer({
  code,
  patch,
  oldFile,
  newFile,
  viewMode = "unified",
  showLineNumbers = true,
  showIcon = false,
  showStats = true,
  copyable = true,
  maxCollapsedLines,
  variant,
  size,
  className,
}: DiffViewerProps) {
  const diffPatch = patch ?? code;
  const oldContent = oldFile?.content;
  const oldName = oldFile?.name;
  const newContent = newFile?.content;
  const newName = newFile?.name;

  const parsedFiles = useMemo<ParsedFile[]>(() => {
    if (diffPatch) {
      return parsePatch(diffPatch);
    }
    if (oldContent !== undefined && newContent !== undefined) {
      const { lines, hunks, additions, deletions } = computeDiff(
        oldContent,
        newContent,
      );
      return [
        {
          oldName,
          newName,
          lines,
          hunks,
          additions,
          deletions,
        },
      ];
    }
    return [];
  }, [diffPatch, oldContent, oldName, newContent, newName]);

  const splitLinePairs = useMemo<SplitLinePair[][]>(() => {
    if (viewMode !== "split") return [];
    return parsedFiles.map((file) => pairLinesForSplit(file.lines));
  }, [parsedFiles, viewMode]);

  if (parsedFiles.length === 0) {
    return (
      <pre
        data-slot="diff-viewer"
        className={cn(
          "bg-foreground/[0.04] text-muted-foreground dark:bg-foreground/[0.06] rounded-2xl px-4 py-3 font-mono text-xs forced-colors:border",
          className,
        )}
      >
        No diff content provided
      </pre>
    );
  }

  return (
    <div
      data-slot="diff-viewer"
      data-view-mode={viewMode}
      data-variant={variant ?? "default"}
      data-size={size ?? "default"}
      className={cn(diffViewerVariants({ variant, size }), className)}
    >
      {parsedFiles.map((file, fileIndex) => (
        <DiffViewerFileContent
          key={fileIndex}
          file={file}
          splitLinePairs={splitLinePairs[fileIndex] ?? []}
          viewMode={viewMode}
          showLineNumbers={showLineNumbers}
          showIcon={showIcon}
          showStats={showStats}
          copyable={copyable}
          maxCollapsedLines={maxCollapsedLines}
        />
      ))}
    </div>
  );
}

DiffViewer.displayName = "DiffViewer";

export type { ParsedLine, ParsedFile, SplitLinePair };

export {
  DiffViewer,
  DiffViewerFile,
  DiffViewerHeader,
  DiffViewerContent,
  DiffViewerLine,
  DiffViewerSplitLine,
  DiffViewerFileBadge,
  DiffViewerStats,
  diffViewerVariants,
  diffLineVariants,
  diffLineTextVariants,
  parsePatch,
  computeDiff,
};
