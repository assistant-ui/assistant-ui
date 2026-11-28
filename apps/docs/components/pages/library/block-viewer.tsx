"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type CSSProperties,
  type Dispatch,
  type ReactNode,
  type RefObject,
  type SetStateAction,
} from "react";
import {
  CheckIcon,
  ChevronRightIcon,
  FileIcon,
  FolderIcon,
  FullscreenIcon,
  MonitorIcon,
  RotateCwIcon,
  SmartphoneIcon,
  TabletIcon,
  TerminalIcon,
} from "lucide-react";
import {
  usePanelRef,
  type PanelImperativeHandle,
} from "react-resizable-panels";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import { DeferredHighlight } from "@/components/shared/deferred-highlight";
import { Button } from "@/components/ui/button";
import { CodeBlock } from "@/components/ui/code-block";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { REGISTRY_PREVIEW_PATH } from "@/lib/embedded-paths";
import type { FileTree, RegistryItemWithFiles } from "@/lib/registry";
import { cn } from "@/lib/utils";

type View = "preview" | "code" | "example";

export type BlockViewerExample = {
  /** The example the preview frames. */
  name: string;
  label: string | null;
};

export type BlockViewerItem = {
  item: RegistryItemWithFiles;
  /** Null when no command installs the item. */
  command: string | null;
  /** A third tab beside Preview and Code, when the item has one. */
  example?: ReactNode;
  /** Each file drawn as a page, by its target. Shown in place of a demo. */
  rendered?: Record<string, ReactNode>;
  tree: FileTree[];
};

type BlockViewerContext = {
  item: RegistryItemWithFiles;
  command: string | null;
  rendered: Record<string, ReactNode> | null;
  hasExample: boolean;
  tree: FileTree[];
  examples: readonly BlockViewerExample[];
  /** Null when the item has no demo, so there is nothing to preview. */
  example: BlockViewerExample | null;
  setExample: (name: string) => void;
  view: View;
  setView: (view: View) => void;
  activeFile: string | null;
  setActiveFile: (file: string) => void;
  resizablePanelRef: RefObject<PanelImperativeHandle | null>;
  iframeKey: number;
  setIframeKey: Dispatch<SetStateAction<number>>;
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

const VIEWPORTS = [
  { label: "Desktop", icon: MonitorIcon, size: "100%" },
  { label: "Tablet", icon: TabletIcon, size: "60%" },
  { label: "Mobile", icon: SmartphoneIcon, size: "30%" },
] as const;

const control = "size-6 rounded-sm";

const divider = "bg-foreground/10 mx-0.5 h-4 w-px shrink-0";

const dots =
  "bg-[radial-gradient(color-mix(in_oklab,var(--foreground)_16%,transparent)_1px,transparent_1px)] [background-size:20px_20px]";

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
  const [exampleName, setExampleName] = useState(examples[0]?.name);
  const [chosenFile, setChosenFile] = useState<string | null>(null);
  const resizablePanelRef = usePanelRef();
  const [iframeKey, setIframeKey] = useState(0);

  const example =
    examples.find((entry) => entry.name === exampleName) ?? examples[0] ?? null;
  const activeFile =
    current.item.files.find((file) => file.target === chosenFile)?.target ??
    current.item.files[0]?.target ??
    null;

  return (
    <BlockViewerContext.Provider
      value={{
        item: current.item,
        command: current.command,
        rendered: current.rendered ?? null,
        hasExample: current.example !== undefined,
        tree: current.tree,
        examples,
        example,
        setExample: setExampleName,
        view,
        setView,
        activeFile,
        setActiveFile: setChosenFile,
        resizablePanelRef,
        iframeKey,
        setIframeKey,
      }}
    >
      <div
        id={current.item.name}
        data-view={view}
        className="group/block-view-wrapper flex min-w-0 scroll-mt-24 flex-col items-stretch gap-4"
        style={
          {
            "--height": "clamp(420px, calc(100svh - 17rem), 760px)",
          } as CSSProperties
        }
      >
        {children}
      </div>
    </BlockViewerContext.Provider>
  );
}

function BlockViewerToolbar() {
  const {
    item,
    command,
    rendered,
    hasExample,
    examples,
    example,
    setExample,
    view,
    setView,
    resizablePanelRef,
    setIframeKey,
  } = useBlockViewer();
  const { copyToClipboard, isCopied } = useCopyToClipboard({
    copiedDuration: 2000,
  });
  const [viewport, setViewport] = useState<string>(VIEWPORTS[0].size);

  return (
    <div className="flex w-full flex-wrap items-center gap-2 md:pe-3">
      <Tabs value={view} onValueChange={(value) => setView(value as View)}>
        <TabsList className="*:h-6 *:rounded-sm *:px-2 *:text-xs group-data-[orientation=horizontal]/tabs:h-8">
          <TabsTrigger value="preview" disabled={!example && !rendered}>
            Preview
          </TabsTrigger>
          <TabsTrigger value="code">Code</TabsTrigger>
          {hasExample && <TabsTrigger value="example">Example</TabsTrigger>}
        </TabsList>
      </Tabs>
      {example && examples.length > 1 && (
        <>
          <div aria-hidden className={cn(divider, "mx-1")} />
          <Tabs
            value={example.name}
            onValueChange={(value) => setExample(value)}
          >
            <TabsList
              aria-label="Variant"
              className="*:h-6 *:rounded-sm *:px-2 *:text-xs group-data-[orientation=horizontal]/tabs:h-8"
            >
              {examples.map((entry) => (
                <TabsTrigger key={entry.name} value={entry.name}>
                  {entry.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </>
      )}
      <div className="ms-auto flex max-w-full flex-wrap items-center justify-end gap-2">
        <div className="border-foreground/10 flex h-8 items-center gap-1 rounded-md border p-[3px]">
          <div
            role="group"
            aria-label="Preview width"
            className="hidden items-center gap-1 md:flex"
          >
            {VIEWPORTS.map((entry) => (
              <TooltipIconButton
                key={entry.label}
                tooltip={entry.label}
                aria-pressed={viewport === entry.size}
                disabled={!example}
                onClick={() => {
                  setView("preview");
                  setViewport(entry.size);
                  requestAnimationFrame(() =>
                    resizablePanelRef.current?.resize(entry.size),
                  );
                }}
                className={cn(
                  control,
                  viewport === entry.size &&
                    "bg-foreground/[0.06] text-foreground",
                )}
              >
                <entry.icon />
              </TooltipIconButton>
            ))}
            <div aria-hidden className={divider} />
          </div>
          <TooltipIconButton
            tooltip="Open in a new tab"
            disabled={!example}
            onClick={() => {
              if (!example) return;
              window.open(
                `${REGISTRY_PREVIEW_PATH}${example.name}`,
                "_blank",
                "noopener,noreferrer",
              );
            }}
            className={control}
          >
            <FullscreenIcon />
          </TooltipIconButton>
          <div aria-hidden className={divider} />
          <TooltipIconButton
            tooltip="Refresh preview"
            disabled={!example}
            onClick={() => {
              setView("preview");
              setIframeKey((key) => key + 1);
            }}
            className={control}
          >
            <RotateCwIcon />
          </TooltipIconButton>
        </div>
        <Button
          variant="outline"
          size="default"
          className="max-w-full gap-1.5 px-2.5 font-mono text-xs font-normal"
          disabled={command === null || item.files.length === 0}
          onClick={() => {
            if (command !== null) copyToClipboard(command);
          }}
        >
          {isCopied ? <CheckIcon /> : <TerminalIcon />}
          <span className="truncate">
            {command ?? "Not offered by assistant-ui create"}
          </span>
          <span className="sr-only" aria-live="polite">
            {isCopied ? "Copied" : ""}
          </span>
        </Button>
      </div>
    </div>
  );
}

function BlockViewerIframe() {
  const { example, iframeKey } = useBlockViewer();
  if (!example) return null;

  return (
    <iframe
      key={`${example.name}:${iframeKey}`}
      // react-grab marks same-origin frames before hydration in development.
      suppressHydrationWarning
      src={`${REGISTRY_PREVIEW_PATH}${example.name}`}
      title={`${example.label ?? "Component"} preview`}
      loading="lazy"
      allow="microphone; clipboard-write"
      className="bg-background relative z-20 h-full w-full border-none"
    />
  );
}

function BlockViewerRendered() {
  const { activeFile, rendered } = useBlockViewer();

  return (
    <div className="border-foreground/10 bg-background flex flex-col overflow-hidden rounded-xl border group-[:not([data-view=preview])]/block-view-wrapper:hidden md:me-3 md:h-(--height) md:flex-row">
      <div className="border-foreground/10 flex min-w-0 flex-col border-b md:w-72 md:shrink-0 md:border-e md:border-b-0">
        <BlockViewerFileTree />
      </div>
      <div className="min-w-0 flex-1 overflow-y-auto p-6 md:p-8">
        {activeFile ? rendered?.[activeFile] : null}
      </div>
    </div>
  );
}

function BlockViewerView() {
  const { resizablePanelRef, rendered } = useBlockViewer();
  if (rendered) return <BlockViewerRendered />;

  return (
    <div className="relative h-[min(70vh,560px)] group-[:not([data-view=preview])]/block-view-wrapper:hidden md:h-(--height)">
      <div aria-hidden className={cn("absolute inset-0 md:end-3", dots)} />
      <ResizablePanelGroup orientation="horizontal" className="relative z-10">
        <ResizablePanel
          panelRef={resizablePanelRef}
          defaultSize="100%"
          minSize="30%"
          className="border-foreground/10 bg-background relative overflow-hidden rounded-xl border"
        >
          <BlockViewerIframe />
        </ResizablePanel>
        <ResizableHandle
          aria-label="Resize preview"
          className="after:bg-foreground/15 hover:after:bg-foreground/25 relative hidden w-3 bg-transparent p-0 after:start-auto after:end-0 after:top-1/2 after:bottom-auto after:h-8 after:w-1.5 after:translate-x-[-1px] after:-translate-y-1/2 after:rounded-full after:transition-all hover:after:h-10 motion-reduce:after:transition-none md:flex"
        />
        <ResizablePanel defaultSize="0%" minSize="0%" />
      </ResizablePanelGroup>
    </div>
  );
}

function BlockViewerCode() {
  const { activeFile, item } = useBlockViewer();

  const file = useMemo(
    () => item.files.find((entry) => entry.target === activeFile),
    [item.files, activeFile],
  );

  return (
    <div className="border-foreground/10 bg-foreground/[0.025] dark:bg-foreground/[0.04] flex flex-col overflow-hidden rounded-xl border group-[:not([data-view=code])]/block-view-wrapper:hidden md:me-3 md:h-(--height) md:flex-row">
      <div className="border-foreground/10 flex min-w-0 flex-col border-b md:w-72 md:shrink-0 md:border-e md:border-b-0">
        <BlockViewerFileTree />
      </div>
      {file ? (
        <CodeBlock
          key={file.target}
          className="[&>figcaption>span]:text-foreground/80 my-0 min-w-0 flex-1 rounded-none border-0 bg-transparent dark:bg-transparent [&>figcaption]:h-12 [&>figcaption]:ps-4 [&>figcaption]:pe-3 [&>figcaption>span]:text-[13px]"
          title={
            <span className="flex items-center gap-2">
              <FileIcon aria-hidden className="size-4 shrink-0 opacity-70" />
              <span className="truncate">{file.target}</span>
            </span>
          }
          copyText={file.content}
          lineNumbers
          viewportClassName="h-[min(60vh,560px)] overflow-y-auto md:h-[calc(var(--height)-3rem)]"
        >
          <DeferredHighlight
            language={
              LANGUAGES[file.target.slice(file.target.lastIndexOf(".") + 1)] ??
              "plaintext"
            }
            theme={{ light: "catppuccin-latte", dark: "catppuccin-mocha" }}
            addDefaultStyles={false}
            showLanguage={false}
          >
            {file.content}
          </DeferredHighlight>
        </CodeBlock>
      ) : (
        <p className="text-muted-foreground p-4 text-sm">
          This item adds styles only, so it has no files to show.
        </p>
      )}
    </div>
  );
}

function BlockViewerFileTree() {
  const { tree, item } = useBlockViewer();

  return (
    <>
      <div className="border-foreground/10 text-muted-foreground flex h-12 shrink-0 items-center border-b px-4 text-sm font-medium">
        Files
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

export function BlockViewer({
  examples,
  item,
}: {
  examples: readonly BlockViewerExample[];
  item: BlockViewerItem;
}) {
  return (
    <BlockViewerProvider examples={examples} item={item}>
      <BlockViewerToolbar />
      <BlockViewerView />
      <BlockViewerCode />
      {item.example !== undefined && (
        <div className="border-foreground/10 bg-background overflow-y-auto rounded-xl border p-6 group-[:not([data-view=example])]/block-view-wrapper:hidden md:me-3 md:h-(--height) md:p-8">
          {item.example}
        </div>
      )}
    </BlockViewerProvider>
  );
}
