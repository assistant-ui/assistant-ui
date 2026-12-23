"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  File as FileIcon,
  Folder,
  FolderOpen,
} from "lucide-react";
import ShikiHighlighter from "react-shiki";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { cn } from "@/lib/utils";
import type { FileTreeNode, VirtualArchive } from "@/lib/xulux/virtual-archive";

const LANG_MAP: Record<string, string> = {
  ts: "typescript",
  tsx: "tsx",
  js: "javascript",
  jsx: "jsx",
  mjs: "javascript",
  cjs: "javascript",
  json: "json",
  md: "markdown",
  mdx: "markdown",
  css: "css",
  scss: "scss",
  html: "html",
  xml: "xml",
  svg: "xml",
  yml: "yaml",
  yaml: "yaml",
  toml: "toml",
  env: "bash",
};

const DEFAULT_FILE_CANDIDATES = [
  "app/page.tsx",
  "src/app/page.tsx",
  "README.md",
  "package.json",
];

function langFromPath(path: string): string | null {
  const ext = path.includes(".") ? path.split(".").pop()!.toLowerCase() : "";
  return LANG_MAP[ext] ?? null;
}

function pickDefaultFile(archive: VirtualArchive): string | null {
  const textPaths = archive.entries
    .map((entry) => entry.path)
    .filter((path) => archive.isText(path));
  return (
    DEFAULT_FILE_CANDIDATES.find((path) => textPaths.includes(path)) ??
    textPaths[0] ??
    null
  );
}

function ancestorDirs(path: string): string[] {
  const parts = path.split("/").slice(0, -1);
  return parts.map((_, index) => parts.slice(0, index + 1).join("/"));
}

type Props = {
  archive: VirtualArchive;
  selectedPath?: string | null;
  onSelectedPathChange?: (path: string) => void;
  fileStatuses?: ReadonlyMap<
    string,
    "added" | "modified" | "deleted" | "unchanged"
  >;
  renderSelectedFile?: (path: string) => ReactNode;
};

export function XuluxFileBrowser({
  archive,
  selectedPath: controlledSelectedPath,
  onSelectedPathChange,
  fileStatuses,
  renderSelectedFile,
}: Props) {
  const [internalSelectedPath, setInternalSelectedPath] = useState<
    string | null
  >(() =>
    controlledSelectedPath === undefined ? pickDefaultFile(archive) : null,
  );
  const initialSelectedPath = controlledSelectedPath ?? internalSelectedPath;
  const [expanded, setExpanded] = useState<Set<string>>(
    () =>
      new Set([
        ...archive.tree
          .filter((node) => node.type === "directory")
          .map((node) => node.path),
        ...(initialSelectedPath ? ancestorDirs(initialSelectedPath) : []),
      ]),
  );
  const [showTreeWhenNarrow, setShowTreeWhenNarrow] = useState(false);
  const treePaneRef = useRef<HTMLDivElement>(null);
  const filesButtonRef = useRef<HTMLButtonElement>(null);
  const pendingFocusTargetRef = useRef<"tree" | "file" | null>(null);
  const selectedPath = controlledSelectedPath ?? internalSelectedPath;

  useEffect(() => {
    const target = pendingFocusTargetRef.current;
    if (!target) return;
    pendingFocusTargetRef.current = null;
    const filesButton = filesButtonRef.current;
    if (target === "tree") {
      // Only shift focus when the narrow single-pane toggle is active.
      if (filesButton && filesButton.offsetParent === null) {
        const tree = treePaneRef.current;
        const selectedButton =
          tree?.querySelector<HTMLElement>('[data-selected="true"]') ??
          tree?.querySelector<HTMLElement>("button");
        selectedButton?.focus();
      }
      return;
    }
    if (filesButton && filesButton.offsetParent !== null) {
      filesButton.focus();
    }
  }, [showTreeWhenNarrow, selectedPath]);

  const toggleDir = useCallback((path: string) => {
    setExpanded((s) => {
      const next = new Set(s);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }, []);

  const openFile = useCallback(
    (path: string) => {
      pendingFocusTargetRef.current = "file";
      setInternalSelectedPath(path);
      setShowTreeWhenNarrow(false);
      onSelectedPathChange?.(path);
    },
    [onSelectedPathChange],
  );

  const fileContent = useMemo(() => {
    if (!selectedPath) return null;
    if (!archive.isText(selectedPath)) return null;
    return archive.readText(selectedPath);
  }, [archive, selectedPath]);

  const singlePaneWhenNarrow = !renderSelectedFile;
  const hideTreeWhenNarrow =
    singlePaneWhenNarrow && selectedPath !== null && !showTreeWhenNarrow;
  const hideFileWhenNarrow = singlePaneWhenNarrow && !hideTreeWhenNarrow;

  const renderNode = (node: FileTreeNode, depth: number) => {
    const isDir = node.type === "directory";
    const isOpen = expanded.has(node.path);
    const isSelected = selectedPath === node.path;
    const fileStatus = isDir ? undefined : fileStatuses?.get(node.path);

    return (
      <div key={node.path}>
        <button
          type="button"
          data-selected={isSelected && !isDir ? "true" : undefined}
          onClick={() => (isDir ? toggleDir(node.path) : openFile(node.path))}
          className={cn(
            "hover:bg-foreground/[0.04] flex w-full items-center gap-1.5 rounded-sm py-1 pr-2 text-left text-xs transition-colors @max-xl:py-2",
            isSelected && !isDir
              ? "bg-foreground/[0.07] text-foreground"
              : "text-foreground/80",
          )}
          style={{ paddingLeft: `${depth * 12 + 8}px` }}
        >
          {isDir ? (
            isOpen ? (
              <ChevronDown className="text-muted-foreground size-3.5 shrink-0" />
            ) : (
              <ChevronRight className="text-muted-foreground size-3.5 shrink-0" />
            )
          ) : (
            <span className="inline-block size-3.5 shrink-0" />
          )}
          {isDir ? (
            isOpen ? (
              <FolderOpen className="text-muted-foreground size-3.5 shrink-0" />
            ) : (
              <Folder className="text-muted-foreground size-3.5 shrink-0" />
            )
          ) : (
            <FileIcon className="text-muted-foreground size-3.5 shrink-0" />
          )}
          <span className="truncate">{node.name}</span>
          {fileStatus && fileStatus !== "unchanged" ? (
            <span
              className={cn(
                "ml-auto size-2 shrink-0 rounded-full",
                fileStatus === "added" && "bg-green-500",
                fileStatus === "modified" && "bg-amber-500",
                fileStatus === "deleted" && "bg-red-500",
              )}
              aria-label={fileStatus}
            />
          ) : null}
        </button>
        {isDir && isOpen && node.children?.map((c) => renderNode(c, depth + 1))}
      </div>
    );
  };

  return (
    <div className="@container flex h-full min-h-0">
      <div
        className={cn(
          "flex min-h-0 flex-col",
          singlePaneWhenNarrow
            ? "w-full @xl:w-1/3 @xl:max-w-[320px] @xl:min-w-[180px] @xl:border-r"
            : "w-1/3 max-w-[320px] min-w-[180px] border-r",
          hideTreeWhenNarrow && "@max-xl:hidden",
        )}
      >
        <div className="flex h-9 shrink-0 items-center border-b px-3">
          <span className="text-muted-foreground text-xs tabular-nums">
            {archive.fileCount} files
          </span>
        </div>
        <div ref={treePaneRef} className="min-h-0 flex-1 overflow-auto p-1">
          {archive.tree.map((n) => renderNode(n, 0))}
        </div>
      </div>

      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col",
          hideFileWhenNarrow && "@max-xl:hidden",
        )}
      >
        {selectedPath ? (
          renderSelectedFile ? (
            renderSelectedFile(selectedPath)
          ) : (
            <>
              <div className="flex h-9 shrink-0 items-center gap-2 border-b pr-1.5 pl-3">
                <button
                  ref={filesButtonRef}
                  type="button"
                  onClick={() => {
                    pendingFocusTargetRef.current = "tree";
                    setShowTreeWhenNarrow(true);
                  }}
                  className="text-muted-foreground hover:text-foreground -ml-1.5 flex h-7 shrink-0 items-center gap-0.5 rounded-md pr-2 pl-1 text-xs transition-colors @xl:hidden"
                >
                  <ChevronLeft className="size-3.5" />
                  Files
                </button>
                <span
                  className="flex min-w-0 flex-1 font-mono text-xs"
                  title={selectedPath}
                >
                  {selectedPath.includes("/") ? (
                    <span className="text-muted-foreground truncate">
                      {selectedPath.slice(0, selectedPath.lastIndexOf("/") + 1)}
                    </span>
                  ) : null}
                  <span className="text-foreground shrink-0">
                    {selectedPath.slice(selectedPath.lastIndexOf("/") + 1)}
                  </span>
                </span>
                {fileContent !== null ? (
                  <CopyFileButton key={selectedPath} content={fileContent} />
                ) : null}
              </div>
              <div className="min-h-0 flex-1 overflow-auto">
                {archive.isText(selectedPath) && fileContent !== null ? (
                  <XuluxSourceCode path={selectedPath} content={fileContent} />
                ) : (
                  <div className="text-muted-foreground flex h-full items-center justify-center p-6 text-sm">
                    Binary files have no preview.
                  </div>
                )}
              </div>
            </>
          )
        ) : (
          <div className="text-muted-foreground flex h-full items-center justify-center p-6 text-center text-sm">
            Select a file to view its contents.
          </div>
        )}
      </div>
    </div>
  );
}

function CopyFileButton({ content }: { content: string }) {
  const { isCopied, copyToClipboard } = useCopyToClipboard({
    copiedDuration: 2000,
  });
  const isEmpty = content.length === 0;
  return (
    <button
      type="button"
      disabled={isEmpty}
      onClick={() => copyToClipboard(content)}
      className="text-muted-foreground hover:text-foreground flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs transition-colors disabled:pointer-events-none disabled:opacity-40"
    >
      {isCopied ? (
        <Check className="size-3.5" />
      ) : (
        <Copy className="size-3.5" />
      )}
      <span className="grid">
        <span
          className={cn("col-start-1 row-start-1", isCopied && "invisible")}
        >
          Copy
        </span>
        <span
          className={cn("col-start-1 row-start-1", !isCopied && "invisible")}
        >
          Copied
        </span>
      </span>
    </button>
  );
}

export function XuluxSourceCode({
  path,
  content,
}: {
  path: string;
  content: string;
}) {
  const language = langFromPath(path);
  const lineDigits = String(content.split("\n").length).length;
  return language ? (
    <div
      className="[--rs-line-numbers-foreground:var(--muted-foreground)] [--rs-line-numbers-opacity:0.6] [&_.line:last-child:empty]:hidden [&_code]:!text-xs [&_pre]:!bg-transparent [&_pre]:!p-4 [&_pre]:!text-xs [&_pre]:!leading-relaxed"
      style={{ "--rs-line-numbers-width": `${lineDigits}ch` } as CSSProperties}
    >
      <ShikiHighlighter
        language={language}
        engine="javascript"
        theme={{
          dark: "github-dark-default",
          light: "github-light-default",
        }}
        addDefaultStyles={false}
        showLanguage={false}
        defaultColor="light-dark()"
        showLineNumbers
      >
        {content}
      </ShikiHighlighter>
    </div>
  ) : (
    <pre className="p-4 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap">
      {content}
    </pre>
  );
}
