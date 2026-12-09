"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUpRightIcon,
  CheckIcon,
  ChevronRightIcon,
  CopyIcon,
  DownloadIcon,
  FileIcon,
  FolderDownIcon,
  FullscreenIcon,
  FolderIcon,
} from "lucide-react";
import { field } from "@/components/assistant-ui/elements/surfaces";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { DeferredHighlight } from "@/components/shared/deferred-highlight";
import { CodeBlock } from "@/components/ui/code-block";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  capsule,
  control,
  PreviewStage,
  SaveButton,
  type PreviewExample,
  type PreviewItem,
  VIEWPORTS,
} from "@/components/pages/library/preview-stage";
import type { InstallBuild } from "@/components/pages/library/install";
import {
  ChecksPanel,
  ChecksRing,
  countChecks,
  DemoCardProbe,
  useViewResults,
  viewHost,
  type CardSpan,
  type ViewResult,
} from "@/components/pages/library/checks/checks-panel";
import { RenderedFiles } from "@/components/pages/library/rendered-files";
import { RelatedList } from "@/components/pages/library/related-list";
import type { CheckGroup } from "@/components/pages/library/checks/element-checks";
import { InstallMenu } from "@/components/pages/library/install-menu";
import type { FileTree, RegistryItemWithFiles } from "@/lib/registry";
import { cn } from "@/lib/utils";

const viewTab =
  "text-muted-foreground hover:text-foreground/70 data-active:bg-background data-active:text-foreground/90! dark:text-muted-foreground dark:hover:text-foreground/70 dark:data-active:bg-background h-7 rounded-[var(--lib-press,9999px)] border-0 px-3 text-xs transition-[background-color,color,scale] duration-150 active:scale-[0.97]";

type View = "preview" | "demo" | "code" | "css" | "related" | "checks";

export type RelatedGroup = {
  label: string;
  items: { title: string; href: string }[];
};

export type BlockViewerExample = PreviewExample;

export type BlockViewerItem = {
  item: RegistryItemWithFiles;
  /** Whether the demo's Library card spans its row, which the card check measures. */
  cardSpan?: CardSpan;
  /** Each build the item installs as. Empty when no command installs it. */
  builds: readonly InstallBuild[];
  /** A page elsewhere on the site that says more about the item. */
  link?: { label: string; href: string };
  /** Each file drawn as a page, by its target. Shown in place of a demo. */
  rendered?: Record<string, ReactNode>;
  /** Where the rendered files fill the window. */
  fullHref?: string;
  /** A demo of an item whose preview is its rendered files, shown under a tab of its own. */
  demo?: ReactNode;
  /** The CSS the item adds to a project, shown under a tab of its own. */
  css?: string | null;
  /** What the item uses and where it is used, shown under a tab of its own. */
  related?: readonly RelatedGroup[];
  /** What the element's source passes and fails, shown under a tab of its own. */
  checks?: readonly CheckGroup[];
  tree: FileTree[];
};

type BlockViewerContext = {
  item: RegistryItemWithFiles;
  /** What the bars copy, save and link to. */
  preview: PreviewItem;
  link: { label: string; href: string } | null;
  rendered: Record<string, ReactNode> | null;
  fullHref: string | null;
  demo: ReactNode;
  tree: FileTree[];
  examples: readonly BlockViewerExample[];
  css: string | null;
  related: readonly RelatedGroup[];
  checks: readonly CheckGroup[];
  /** How the demo fits each width, or null while it is measured. */
  views: readonly ViewResult[] | null;
  view: View;
  setView: (view: View) => void;
  /** The preview frame's width. */
  viewport: string;
  setViewport: (viewport: string) => void;
  /** Where the preview draws its replay, save and new-tab buttons. */
  actionsSlot: HTMLElement | null;
  setActionsSlot: (slot: HTMLElement | null) => void;
  activeFile: string | null;
  setActiveFile: (file: string) => void;
};

const BlockViewerContext = createContext<BlockViewerContext | null>(null);

function useBlockViewer() {
  const context = useContext(BlockViewerContext);
  if (!context) {
    throw new Error(
      "useBlockViewer must be used within a BlockViewerProvider.",
    );
  }
  return context;
}

const LANGUAGES: Record<string, string> = {
  ts: "typescript",
  md: "markdown",
  mdx: "mdx",
  js: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  jsx: "jsx",
  mts: "typescript",
  vue: "vue",
  svelte: "svelte",
  py: "python",
  html: "html",
  toml: "toml",
  yaml: "yaml",
  yml: "yaml",
  tsx: "tsx",
  css: "css",
  json: "json",
};

const treeRow =
  "hover:bg-foreground/[0.06] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring flex h-8 w-full items-center gap-2 pe-3 text-left text-sm whitespace-nowrap transition-colors motion-reduce:transition-none [&_svg]:size-4 [&_svg]:shrink-0";

function BlockViewerProvider({
  examples,
  item: current,
  children,
}: {
  examples: readonly BlockViewerExample[];
  item: BlockViewerItem;
  children: ReactNode;
}) {
  const [view, setView] = useState<View>(
    examples.length > 0 || current.rendered ? "preview" : "code",
  );
  const [viewport, setViewport] = useState<string>(VIEWPORTS[0].size);
  const [actionsSlot, setActionsSlot] = useState<HTMLElement | null>(null);
  const [chosenFile, setChosenFile] = useState<string | null>(null);
  const href = usePathname();
  const example = examples[0];
  const checked = !!current.checks?.length && !!example;
  const { hostRef, views: pageViews } = useViewResults(
    checked ? `/view/${example.name}` : null,
  );
  const [card, setCard] = useState<{
    demo: string;
    result: ViewResult;
  } | null>(null);
  const cardResult =
    example && card?.demo === example.name ? card.result : null;
  const views = [...(pageViews ?? []), ...(cardResult ? [cardResult] : [])];

  const activeFile =
    current.item.files.find((file) => file.target === chosenFile)?.target ??
    current.item.files[0]?.target ??
    null;

  return (
    <BlockViewerContext.Provider
      value={{
        item: current.item,
        preview: {
          title: current.item.title ?? current.item.name,
          href,
          builds: current.builds,
        },
        link: current.link ?? null,
        rendered: current.rendered ?? null,
        fullHref: current.fullHref ?? null,
        demo: current.demo ?? null,
        css: current.css ?? null,
        related: current.related ?? [],
        checks: current.checks ?? [],
        views,
        tree: current.tree,
        examples,
        view,
        setView,
        viewport,
        setViewport,
        actionsSlot,
        setActionsSlot,
        activeFile,
        setActiveFile: setChosenFile,
      }}
    >
      <div
        id={current.item.name}
        data-view={view}
        className="group/block-view-wrapper flex min-w-0 scroll-mt-24 flex-col items-stretch gap-4"
        style={
          {
            "--height":
              "clamp(420px, calc(100svh - var(--viewer-offset, 19rem)), 760px)",
          } as CSSProperties
        }
      >
        {children}
        <div ref={hostRef} aria-hidden className={viewHost} />
        {checked && (
          <DemoCardProbe
            demo={example.name}
            span={current.cardSpan ?? 1}
            onMeasure={(result) => setCard({ demo: example.name, result })}
          />
        )}
      </div>
    </BlockViewerContext.Provider>
  );
}

function BlockViewerToolbar({
  pager,
  pagerSide,
}: {
  pager: ReactNode;
  pagerSide: "start" | "end";
}) {
  const {
    preview,
    link,
    rendered,
    fullHref,
    demo,
    examples,
    view,
    setView,
    viewport,
    setViewport,
    setActionsSlot,
    css,
    related,
    item,
    checks,
    views,
  } = useBlockViewer();
  const hasPreview = examples.length > 0;
  const count = countChecks(views, checks);

  return (
    <div className="flex w-full flex-wrap items-center gap-2 md:pe-3">
      <Tabs value={view} onValueChange={(value) => setView(value as View)}>
        <TabsList
          className={cn(
            field,
            "gap-0.5 rounded-[var(--lib-press,9999px)] p-0.5 group-data-[orientation=horizontal]/tabs:h-8",
          )}
        >
          <TabsTrigger
            value="preview"
            disabled={!hasPreview && !rendered}
            className={viewTab}
          >
            Preview
          </TabsTrigger>
          {demo && (
            <TabsTrigger value="demo" className={viewTab}>
              Demo
            </TabsTrigger>
          )}
          {item.files.length > 0 && (
            <TabsTrigger value="code" className={viewTab}>
              Code
            </TabsTrigger>
          )}
          {css && (
            <TabsTrigger value="css" className={viewTab}>
              CSS
            </TabsTrigger>
          )}
          {related.length > 0 && (
            <TabsTrigger value="related" className={viewTab}>
              Related
            </TabsTrigger>
          )}
          {checks.length > 0 && (
            <TabsTrigger
              value="checks"
              aria-label={`Checks: ${count.passed} of ${count.total} pass${count.measuring ? ", still measuring" : ""}`}
              className={cn(viewTab, "gap-1.5 ps-2 tabular-nums")}
            >
              <ChecksRing {...count} />
              {count.passed}/{count.total}
            </TabsTrigger>
          )}
        </TabsList>
      </Tabs>
      {pager && pagerSide === "start" && <div className={capsule}>{pager}</div>}
      <div className="ms-auto flex flex-wrap items-center gap-2">
        {pager && pagerSide === "end" && <div className={capsule}>{pager}</div>}
        {hasPreview && view === "preview" && (
          <div
            role="group"
            aria-label="Preview width"
            className={cn(capsule, "hidden md:flex")}
          >
            {VIEWPORTS.map((entry) => (
              <TooltipIconButton
                key={entry.label}
                tooltip={entry.label}
                side="bottom"
                aria-pressed={viewport === entry.size}
                onClick={() => setViewport(entry.size)}
                className={cn(
                  control,
                  viewport === entry.size && "bg-foreground/[0.06]",
                )}
              >
                <entry.icon />
              </TooltipIconButton>
            ))}
          </div>
        )}
        <div className={capsule}>
          {hasPreview && <div ref={setActionsSlot} className="contents" />}
          {link && (
            <TooltipIconButton
              tooltip={link.label}
              side="bottom"
              nativeButton={false}
              render={<Link href={link.href} />}
              className={control}
            >
              <ArrowUpRightIcon />
            </TooltipIconButton>
          )}
          {fullHref && view === "preview" && (
            <TooltipIconButton
              tooltip="Open in a new tab"
              side="bottom"
              nativeButton={false}
              render={<a href={fullHref} target="_blank" rel="noreferrer" />}
              className={control}
            >
              <FullscreenIcon />
            </TooltipIconButton>
          )}
          {rendered && item.files.length > 0 && (
            <TooltipIconButton
              tooltip="Download zip"
              side="bottom"
              onClick={() => downloadZip(item)}
              className={control}
            >
              <FolderDownIcon />
            </TooltipIconButton>
          )}
          {(preview.builds.length > 0 || !hasPreview) && (
            <InstallMenu item={preview} />
          )}
          {/* An item with a live preview has Save on the preview's own bar. */}
          {!hasPreview && <SaveButton item={preview} side="bottom" />}
        </div>
      </div>
    </div>
  );
}

function BlockViewerRendered() {
  const { activeFile, setActiveFile, rendered } = useBlockViewer();
  if (!rendered) return null;

  return (
    <RenderedFiles
      rendered={rendered}
      activeFile={activeFile}
      onActiveFile={setActiveFile}
      className="group-data-[view=checks]/block-view-wrapper:hidden group-data-[view=code]/block-view-wrapper:hidden group-data-[view=css]/block-view-wrapper:hidden group-data-[view=demo]/block-view-wrapper:hidden group-data-[view=related]/block-view-wrapper:hidden md:me-3 md:h-(--height)"
    />
  );
}

function BlockViewerDemo() {
  const { demo, view } = useBlockViewer();
  if (!demo || view !== "demo") return null;

  return (
    <div className="border-foreground/10 bg-background h-[min(70vh,560px)] overflow-hidden rounded-[var(--lib-frame,12px)] border p-4 md:me-3 md:h-(--height)">
      {demo}
    </div>
  );
}

function BlockViewerView() {
  const { preview, examples, rendered, viewport, setViewport, actionsSlot } =
    useBlockViewer();
  if (rendered) return <BlockViewerRendered />;
  const [first, ...rest] = examples;
  if (!first) return null;

  return (
    <PreviewStage
      examples={[first, ...rest]}
      item={preview}
      viewport={viewport}
      onViewportChange={setViewport}
      actionsSlot={actionsSlot}
      className="h-[min(70vh,560px)] group-data-[view=checks]/block-view-wrapper:hidden group-data-[view=code]/block-view-wrapper:hidden group-data-[view=css]/block-view-wrapper:hidden group-data-[view=related]/block-view-wrapper:hidden md:me-3 md:h-(--height)"
    />
  );
}

function saveFile(name: string, data: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

function BlockViewerCode() {
  const { activeFile, item } = useBlockViewer();
  const { copyToClipboard, isCopied } = useCopyToClipboard({
    copiedDuration: 2000,
  });

  const file = useMemo(
    () => item.files.find((entry) => entry.target === activeFile),
    [item.files, activeFile],
  );

  return (
    <div className="border-foreground/10 bg-foreground/[0.025] dark:bg-foreground/[0.04] flex flex-col overflow-hidden rounded-[var(--lib-frame,12px)] border group-data-[view=checks]/block-view-wrapper:hidden group-data-[view=css]/block-view-wrapper:hidden group-data-[view=demo]/block-view-wrapper:hidden group-data-[view=preview]/block-view-wrapper:hidden group-data-[view=related]/block-view-wrapper:hidden md:me-3 md:h-(--height) md:flex-row">
      <div className="border-foreground/10 flex min-w-0 flex-col border-b md:w-72 md:shrink-0 md:border-e md:border-b-0">
        <BlockViewerFileTree />
      </div>
      {file ? (
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="border-foreground/10 flex h-12 shrink-0 items-center gap-2 border-b ps-4 pe-2.5">
            <FileIcon aria-hidden className="size-4 shrink-0 opacity-70" />
            <span className="text-foreground/80 min-w-0 flex-1 truncate font-mono text-[13px]">
              {file.target}
            </span>
            <TooltipIconButton
              tooltip={isCopied ? "Copied" : "Copy code"}
              onClick={() => copyToClipboard(file.content)}
              className={control}
            >
              {isCopied ? <CheckIcon /> : <CopyIcon />}
            </TooltipIconButton>
            <TooltipIconButton
              tooltip="Download file"
              onClick={() =>
                saveFile(
                  file.target.slice(file.target.lastIndexOf("/") + 1),
                  file.content,
                  "text/plain",
                )
              }
              className={control}
            >
              <DownloadIcon />
            </TooltipIconButton>
          </div>
          {/* The buttons above stand in for the code block's own copy button. */}
          <CodeBlock
            key={file.target}
            className="my-0 min-w-0 flex-1 rounded-none border-0 bg-transparent dark:bg-transparent [&>button]:hidden"
            lineNumbers
            viewportClassName="h-[min(60vh,560px)] overflow-y-auto md:h-[calc(var(--height)-3rem)]"
          >
            <DeferredHighlight
              language={
                LANGUAGES[
                  file.target.slice(file.target.lastIndexOf(".") + 1)
                ] ?? "plaintext"
              }
              theme={{ light: "github-light", dark: "github-dark" }}
              className="code-cascade"
              addDefaultStyles={false}
              showLanguage={false}
            >
              {file.content}
            </DeferredHighlight>
          </CodeBlock>
        </div>
      ) : (
        <p className="text-muted-foreground p-4 text-sm">
          This item has no files to show.
        </p>
      )}
    </div>
  );
}

async function downloadZip(item: RegistryItemWithFiles) {
  const { strToU8, zipSync } = await import("fflate");
  saveFile(
    `${item.name.replaceAll("/", "-")}.zip`,
    zipSync(
      Object.fromEntries(
        item.files.map((file) => [file.target, strToU8(file.content)]),
      ),
    ),
    "application/zip",
  );
}

function BlockViewerFileTree() {
  const { tree, item } = useBlockViewer();

  return (
    <>
      <div className="border-foreground/10 text-muted-foreground flex h-12 shrink-0 items-center justify-between border-b ps-4 pe-2.5 text-sm font-medium">
        Files
        {item.files.length > 0 && (
          <TooltipIconButton
            tooltip="Download zip"
            onClick={() => downloadZip(item)}
            className={control}
          >
            <FolderDownIcon />
          </TooltipIconButton>
        )}
      </div>
      <nav
        aria-label={`${item.title ?? item.name} files`}
        className="max-h-56 overflow-auto py-2 md:max-h-none md:flex-1"
      >
        <ul className="flex flex-col gap-1">
          {tree.map((node) => (
            <Tree key={node.name} item={node} depth={0} />
          ))}
        </ul>
      </nav>
    </>
  );
}

function Tree({ item, depth }: { item: FileTree; depth: number }) {
  const { activeFile, setActiveFile, setView, rendered } = useBlockViewer();
  const [open, setOpen] = useState(true);
  const indent = { paddingInlineStart: `${depth * 1.25 + 1}rem` };

  if (!item.children) {
    const filePath = item.path;
    const isActive = filePath === activeFile;
    return (
      <li>
        <button
          type="button"
          aria-current={isActive ? "true" : undefined}
          onClick={() => {
            if (!filePath) return;
            setActiveFile(filePath);
            if (!rendered) setView("code");
          }}
          className={cn(
            treeRow,
            isActive && "bg-foreground/[0.08] font-medium",
          )}
          style={indent}
        >
          <ChevronRightIcon aria-hidden className="invisible" />
          <FileIcon aria-hidden />
          <span className="truncate">{item.name}</span>
        </button>
      </li>
    );
  }

  return (
    <li>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={treeRow}
        style={indent}
      >
        <ChevronRightIcon
          aria-hidden
          className={cn(
            "transition-transform motion-reduce:transition-none",
            open && "rotate-90",
          )}
        />
        <FolderIcon aria-hidden />
        <span className="truncate">{item.name}</span>
      </button>
      {open && (
        <ul className="mt-1 flex flex-col gap-1">
          {item.children.map((child) => (
            <Tree key={child.name} item={child} depth={depth + 1} />
          ))}
        </ul>
      )}
    </li>
  );
}

function BlockViewerChecks() {
  const { checks, views, view } = useBlockViewer();
  if (view !== "checks") return null;

  return (
    <div className="border-foreground/10 bg-background flex flex-col gap-8 overflow-y-auto rounded-[var(--lib-frame,12px)] border p-6 md:me-3 md:h-(--height)">
      <ChecksPanel views={views} checks={checks} />
    </div>
  );
}

/** The CSS the item adds to a project, with a button that copies it. */
function BlockViewerCss() {
  const { css, view } = useBlockViewer();
  const { copyToClipboard, isCopied } = useCopyToClipboard({
    copiedDuration: 2000,
  });
  if (view !== "css" || !css) return null;

  return (
    <div className="border-foreground/10 bg-foreground/[0.025] dark:bg-foreground/[0.04] flex flex-col overflow-hidden rounded-[var(--lib-frame,12px)] border md:me-3 md:h-(--height)">
      <div className="border-foreground/10 flex h-12 shrink-0 items-center gap-2 border-b ps-4 pe-2.5">
        <span className="text-foreground/80 min-w-0 flex-1 truncate text-sm font-medium">
          Added to your stylesheet
        </span>
        <TooltipIconButton
          tooltip={isCopied ? "Copied" : "Copy CSS"}
          onClick={() => copyToClipboard(css)}
          className={control}
        >
          {isCopied ? <CheckIcon /> : <CopyIcon />}
        </TooltipIconButton>
      </div>
      <CodeBlock
        className="my-0 min-w-0 flex-1 rounded-none border-0 bg-transparent dark:bg-transparent [&>button]:hidden"
        lineNumbers
        viewportClassName="h-[min(60vh,560px)] overflow-y-auto md:h-[calc(var(--height)-3rem)]"
      >
        <DeferredHighlight
          language="css"
          theme={{ light: "github-light", dark: "github-dark" }}
          className="code-cascade"
          addDefaultStyles={false}
          showLanguage={false}
        >
          {css}
        </DeferredHighlight>
      </CodeBlock>
    </div>
  );
}

/** What the item uses and where it is used, each a link to its page. */
function BlockViewerRelated() {
  const { related, view } = useBlockViewer();
  if (view !== "related") return null;

  return (
    <div className="border-foreground/10 bg-background overflow-y-auto rounded-[var(--lib-frame,12px)] border md:me-3 md:h-(--height)">
      <RelatedList related={related} />
    </div>
  );
}

export function BlockViewer({
  examples,
  item,
  pager,
  pagerSide = "end",
}: {
  examples: readonly BlockViewerExample[];
  item: BlockViewerItem;
  /** The previous and next arrows, when this bar holds them. */
  pager?: ReactNode;
  pagerSide?: "start" | "end";
}) {
  return (
    <BlockViewerProvider examples={examples} item={item}>
      <BlockViewerToolbar pager={pager} pagerSide={pagerSide} />
      <BlockViewerView />
      <BlockViewerDemo />
      <BlockViewerCode />
      <BlockViewerCss />
      <BlockViewerRelated />
      <BlockViewerChecks />
    </BlockViewerProvider>
  );
}
