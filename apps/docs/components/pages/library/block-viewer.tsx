"use client";

import {
  Fragment,
  createContext,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type Dispatch,
  type ReactNode,
  type RefObject,
  type SetStateAction,
} from "react";
import {
  CheckIcon,
  ChevronRightIcon,
  ComponentIcon,
  CopyIcon,
  DownloadIcon,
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
import Link from "next/link";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import {
  downloadFilesZip,
  downloadTextFile,
} from "@/components/pages/library/download-files";
import { DeferredHighlight } from "@/components/shared/deferred-highlight";
import { CodeBlock } from "@/components/ui/code-block";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { REGISTRY_PREVIEW_PATH } from "@/lib/embedded-paths";
import type { BlockElementLink } from "@/components/pages/blocks/sections";
import type {
  ExamplePicture,
  FileTree,
  RegistryItemWithFiles,
} from "@/lib/registry";
import { cn } from "@/lib/utils";

type View = "preview" | "code";

export type BlockViewerExample = {
  /** The example the preview frames. */
  name: string;
  label: string | null;
  /** The address the preview frames, when it is not the example's page under /view. */
  src?: string;
  /** The same example built on Radix, which the flavor switch frames. */
  radix?: string;
  /** The example built on the proposed restyle, which the version switch frames. */
  proposed?: string;
  /** The proposed example built on Radix. */
  proposedRadix?: string;
};

type Flavor = "base" | "radix";
type Version = "published" | "proposed";

/** The demo an example frames in a version and flavor, if it has one. */
function resolveExample(
  entry: BlockViewerExample,
  version: Version,
  flavor: Flavor,
): string | undefined {
  if (version === "proposed")
    return flavor === "radix" ? entry.proposedRadix : entry.proposed;
  return flavor === "radix" ? entry.radix : entry.name;
}

const previewSrc = (example: BlockViewerExample) =>
  example.src ?? `${REGISTRY_PREVIEW_PATH}${example.name}`;

export type BlockViewerElements = {
  used: readonly BlockElementLink[];
  unused: readonly BlockElementLink[];
};

export type BlockViewerItem = {
  item: RegistryItemWithFiles;
  /** Null when no command installs the item. */
  command: string | null;
  /** Each file drawn as a page, by its target. Shown in place of a demo. */
  rendered?: Record<string, ReactNode>;
  /** A still and its recording, shown in the preview when the item has no demo. */
  picture?: ExamplePicture;
  tree: FileTree[];
  /** A block's Elements, listed from the toolbar. */
  elements?: BlockViewerElements;
};

type BlockViewerContext = {
  item: RegistryItemWithFiles;
  command: string | null;
  rendered: Record<string, ReactNode> | null;
  picture: ExamplePicture | null;
  tree: FileTree[];
  elements: BlockViewerElements | null;
  examples: readonly BlockViewerExample[];
  /** Null when the item has no demo, so there is nothing to preview. */
  example: BlockViewerExample | null;
  setExample: (name: string) => void;
  /** The example picked in the variant tabs, by its published name. */
  selected: string | null;
  /** Null when the item has no proposed restyle to switch to. */
  version: Version | null;
  setVersion: (version: Version) => void;
  /** Null when the item has no flavor switch. */
  flavor: Flavor | null;
  /** Whether an example has a demo in the current version and the given flavor. */
  available: (entry: BlockViewerExample, flavor?: Flavor) => boolean;
  /** Whether any example has a Radix build; without one the switch offers Base UI alone. */
  hasRadix: boolean;
  setFlavor: (flavor: Flavor) => void;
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
  flavors,
  item: current,
  children,
}: {
  examples: readonly BlockViewerExample[];
  flavors: boolean;
  item: BlockViewerItem;
  children: ReactNode;
}) {
  const [view, setView] = useState<View>(
    examples.length > 0 || current.rendered || current.picture
      ? "preview"
      : "code",
  );
  const [exampleName, setExampleName] = useState(examples[0]?.name);
  const [chosenFile, setChosenFile] = useState<string | null>(null);
  const resizablePanelRef = usePanelRef();
  const [iframeKey, setIframeKey] = useState(0);

  const [chosenFlavor, setFlavor] = useState<Flavor>("base");
  const [chosenVersion, setVersion] = useState<Version>("published");
  const version = examples.some((entry) => entry.proposed)
    ? chosenVersion
    : null;
  const resolve = (entry: BlockViewerExample, nextFlavor: Flavor) =>
    resolveExample(entry, version ?? "published", nextFlavor);
  const hasRadix = examples.some((entry) => resolve(entry, "radix"));
  const flavor = hasRadix ? chosenFlavor : flavors ? "base" : null;

  const chosen =
    examples.find((entry) => entry.name === exampleName) ?? examples[0] ?? null;
  const shownName = chosen ? resolve(chosen, flavor ?? "base") : undefined;
  const example = chosen && shownName ? { ...chosen, name: shownName } : null;
  // When the picked variant has no build in the new version or flavor, open the first that does.
  const pick = (nextVersion: Version, nextFlavor: Flavor) => {
    if (chosen && resolveExample(chosen, nextVersion, nextFlavor)) return;
    const first = examples.find((entry) =>
      resolveExample(entry, nextVersion, nextFlavor),
    );
    if (first) setExampleName(first.name);
  };
  const filePrefix = flavor
    ? `${version ? `${version}/` : ""}${flavor}/`
    : null;
  const activeFile =
    current.item.files.find((file) => file.target === chosenFile)?.target ??
    (filePrefix
      ? current.item.files.find((file) => file.target.startsWith(filePrefix))
          ?.target
      : undefined) ??
    current.item.files.find((file) => !file.target.startsWith("demo/"))
      ?.target ??
    current.item.files[0]?.target ??
    null;

  return (
    <BlockViewerContext.Provider
      value={{
        item: current.item,
        command: current.command,
        rendered: current.rendered ?? null,
        picture: current.picture ?? null,
        tree: current.tree,
        elements: current.elements ?? null,
        examples,
        example,
        setExample: setExampleName,
        selected: chosen?.name ?? null,
        version,
        setVersion: (next) => {
          setVersion(next);
          setChosenFile(null);
          const nextHasRadix = examples.some((entry) =>
            resolveExample(entry, next, "radix"),
          );
          const nextFlavor = nextHasRadix ? chosenFlavor : "base";
          pick(next, nextFlavor);
        },
        flavor,
        hasRadix,
        available: (entry, nextFlavor) =>
          resolve(entry, nextFlavor ?? flavor ?? "base") !== undefined,
        setFlavor: (next) => {
          setFlavor(next);
          setChosenFile(null);
          pick(version ?? "published", next);
        },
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

function copyWithToast(text: string, copied: string) {
  // Confirm only once the write lands, so a blocked clipboard never claims a copy.
  Promise.resolve()
    .then(() => navigator.clipboard.writeText(text))
    .then(
      () => toast.success(copied),
      () => toast.error("Could not copy. Select the text and copy it instead."),
    );
}

function BlockViewerToolbar() {
  const {
    item,
    command,
    rendered,
    picture,
    elements,
    examples,
    example,
    setExample,
    selected,
    version,
    setVersion,
    flavor,
    hasRadix,
    available,
    setFlavor,
    view,
    setView,
    resizablePanelRef,
    setIframeKey,
  } = useBlockViewer();
  const [viewport, setViewport] = useState<string>(VIEWPORTS[0].size);
  const agentPrompt =
    command !== null
      ? `Add ${item.title ?? item.name} with \`${command}\``
      : null;

  return (
    <div className="flex w-full flex-wrap items-center gap-2 md:pe-3">
      <Tabs value={view} onValueChange={(value) => setView(value as View)}>
        <TabsList className="*:h-6 *:rounded-sm *:px-2 *:text-xs group-data-[orientation=horizontal]/tabs:h-8">
          <TabsTrigger
            value="preview"
            disabled={!example && !rendered && !picture}
          >
            Preview
          </TabsTrigger>
          <TabsTrigger value="code">Code</TabsTrigger>
        </TabsList>
      </Tabs>
      {version && (
        <>
          <div aria-hidden className={cn(divider, "mx-1")} />
          <Tabs
            value={version}
            onValueChange={(value) => setVersion(value as Version)}
          >
            <TabsList
              aria-label="Version"
              className="*:h-6 *:rounded-sm *:px-2 *:text-xs group-data-[orientation=horizontal]/tabs:h-8"
            >
              <TabsTrigger value="published">Published</TabsTrigger>
              <TabsTrigger value="proposed">Proposed</TabsTrigger>
            </TabsList>
          </Tabs>
        </>
      )}
      {flavor && (
        <>
          <div aria-hidden className={cn(divider, "mx-1")} />
          <Tabs
            value={flavor}
            onValueChange={(value) => setFlavor(value as Flavor)}
          >
            <TabsList
              aria-label="Flavor"
              className="*:h-6 *:rounded-sm *:px-2 *:text-xs group-data-[orientation=horizontal]/tabs:h-8"
            >
              <TabsTrigger value="base">Base UI</TabsTrigger>
              {hasRadix && <TabsTrigger value="radix">Radix</TabsTrigger>}
            </TabsList>
          </Tabs>
        </>
      )}
      {selected && examples.length > 1 && (
        <>
          <div aria-hidden className={cn(divider, "mx-1")} />
          <Tabs value={selected} onValueChange={(value) => setExample(value)}>
            <TabsList
              aria-label="Variant"
              className="*:h-6 *:rounded-sm *:px-2 *:text-xs group-data-[orientation=horizontal]/tabs:h-8"
            >
              {examples.map((entry) => (
                <TabsTrigger
                  key={entry.name}
                  value={entry.name}
                  disabled={!available(entry)}
                >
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
                disabled={!example && !picture}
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
              window.open(previewSrc(example), "_blank", "noopener,noreferrer");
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
        {elements && <BlockViewerElementsMenu elements={elements} />}
        <DropdownMenu>
          <DropdownMenuTrigger
            disabled={command === null}
            render={
              <TooltipIconButton
                tooltip="Install"
                disabled={command === null}
                className="border-foreground/10 size-8 rounded-md border"
              />
            }
          >
            <TerminalIcon />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem
              disabled={command === null}
              onClick={() => {
                if (command === null) return;
                copyWithToast(command, "Install command copied.");
              }}
            >
              <TerminalIcon />
              Copy install command
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={agentPrompt === null}
              onClick={() => {
                if (agentPrompt === null) return;
                copyWithToast(agentPrompt, "Agent prompt copied.");
              }}
            >
              <CopyIcon />
              Copy agent prompt
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

/** The Elements a block is built from, then the ones it does not use yet. */
function BlockViewerElementsMenu({
  elements,
}: {
  elements: BlockViewerElements;
}) {
  const groups = [
    { label: "In this block", links: elements.used },
    { label: "Not used", links: elements.unused },
  ].filter((group) => group.links.length > 0);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <TooltipIconButton
            tooltip="Elements"
            className="border-foreground/10 size-8 rounded-md border"
          />
        }
      >
        <ComponentIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="max-h-[min(28rem,var(--available-height))] w-80 overflow-y-auto"
      >
        {groups.map((group, index) => (
          <Fragment key={group.label}>
            {index > 0 && <DropdownMenuSeparator />}
            <DropdownMenuGroup>
              <DropdownMenuLabel className="flex justify-between">
                {group.label}
                <span className="tabular-nums">{group.links.length}</span>
              </DropdownMenuLabel>
              {group.links.map((link) => (
                <DropdownMenuItem
                  key={link.slug}
                  render={
                    <Link
                      href={link.href ?? `/library/components/${link.slug}`}
                    />
                  }
                >
                  <span className="min-w-0 flex-1 truncate">{link.title}</span>
                  <span className="text-muted-foreground max-w-[45%] truncate font-mono text-[11px]">
                    {link.names[0]}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuGroup>
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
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
      src={previewSrc(example)}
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
    <div className="border-foreground/10 bg-background flex flex-col overflow-hidden rounded-xl border group-data-[view=code]/block-view-wrapper:hidden md:me-3 md:h-(--height) md:flex-row">
      <div className="border-foreground/10 flex min-w-0 flex-col border-b md:w-72 md:shrink-0 md:border-e md:border-b-0">
        <BlockViewerFileTree />
      </div>
      <div className="min-w-0 flex-1 overflow-y-auto p-6 md:p-8">
        {activeFile ? rendered?.[activeFile] : null}
      </div>
    </div>
  );
}

const subscribeNever = () => () => {};

/** The item's still in each theme, with its recording over it once the theme is known in the browser. */
function BlockViewerShot() {
  const { item, picture } = useBlockViewer();
  const mode = useTheme().resolvedTheme === "dark" ? "dark" : "light";
  const mounted = useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  );
  if (!picture) return null;
  const label = item.title ?? item.name;

  return (
    <>
      <img
        src={picture.still.light}
        alt={label}
        className="bg-background relative z-20 h-full w-full object-contain object-top dark:hidden"
      />
      <img
        src={picture.still.dark}
        alt={label}
        className="bg-background relative z-20 hidden h-full w-full object-contain object-top dark:block"
      />
      {picture.recording && mounted && (
        <video
          key={mode}
          src={picture.recording.video[mode]}
          poster={picture.still[mode]}
          controls
          muted
          loop
          playsInline
          aria-label={`${label} recording`}
          className="bg-background absolute inset-0 z-20 h-full w-full object-contain object-top"
        />
      )}
    </>
  );
}

function BlockViewerView() {
  const { resizablePanelRef, rendered, example } = useBlockViewer();
  if (rendered && !example) return <BlockViewerRendered />;

  return (
    <div className="relative h-[min(70vh,560px)] group-data-[view=code]/block-view-wrapper:hidden md:h-(--height)">
      <div aria-hidden className={cn("absolute inset-0 md:end-3", dots)} />
      <ResizablePanelGroup orientation="horizontal" className="relative z-10">
        <ResizablePanel
          panelRef={resizablePanelRef}
          defaultSize="100%"
          minSize="30%"
          className="border-foreground/10 bg-background relative overflow-hidden rounded-xl border"
        >
          {example ? <BlockViewerIframe /> : <BlockViewerShot />}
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
  const { copyToClipboard, isCopied } = useCopyToClipboard({
    copiedDuration: 1500,
  });

  const file = useMemo(
    () => item.files.find((entry) => entry.target === activeFile),
    [item.files, activeFile],
  );

  return (
    <div className="border-foreground/10 bg-foreground/[0.025] dark:bg-foreground/[0.04] flex flex-col overflow-hidden rounded-xl border group-data-[view=preview]/block-view-wrapper:hidden md:me-3 md:h-(--height) md:flex-row">
      <div className="border-foreground/10 flex min-w-0 flex-col border-b md:w-72 md:shrink-0 md:border-e md:border-b-0">
        <BlockViewerFileTree />
      </div>
      {file ? (
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="border-foreground/10 flex h-12 shrink-0 items-center justify-between gap-2 border-b ps-4 pe-2">
            <span className="text-foreground/80 flex min-w-0 items-center gap-2 text-[13px]">
              <FileIcon aria-hidden className="size-4 shrink-0 opacity-70" />
              <span className="truncate font-mono">{file.target}</span>
            </span>
            <div className="flex shrink-0 items-center gap-0.5">
              <TooltipIconButton
                tooltip="Download file"
                onClick={() => downloadTextFile(file.target, file.content)}
                className={control}
              >
                <DownloadIcon />
              </TooltipIconButton>
              <TooltipIconButton
                tooltip="Copy code"
                onClick={() => copyToClipboard(file.content)}
                className={control}
              >
                {isCopied ? <CheckIcon /> : <CopyIcon />}
              </TooltipIconButton>
            </div>
          </div>
          <CodeBlock
            key={file.target}
            className="my-0 min-h-0 flex-1 rounded-none border-0 bg-transparent dark:bg-transparent [&>button]:hidden"
            lineNumbers
            viewportClassName="h-[min(60vh,560px)] overflow-y-auto md:h-[calc(var(--height)-3rem)]"
          >
            <DeferredHighlight
              language={
                LANGUAGES[
                  file.target.slice(file.target.lastIndexOf(".") + 1)
                ] ?? "plaintext"
              }
              theme={{ light: "catppuccin-latte", dark: "catppuccin-mocha" }}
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

function BlockViewerFileTree() {
  const { tree, item } = useBlockViewer();

  return (
    <>
      <div className="border-foreground/10 text-muted-foreground flex h-12 shrink-0 items-center justify-between gap-2 border-b ps-4 pe-2 text-sm font-medium">
        Files
        <TooltipIconButton
          tooltip="Download zip"
          disabled={item.files.length === 0}
          onClick={() => downloadFilesZip(item.name, item.files)}
          className={control}
        >
          <DownloadIcon />
        </TooltipIconButton>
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

function folderContains(folder: FileTree, filePath: string | null): boolean {
  if (!filePath || !folder.children) return false;
  return folder.children.some((child) =>
    child.children ? folderContains(child, filePath) : child.path === filePath,
  );
}

function Tree({ item, depth }: { item: FileTree; depth: number }) {
  const { activeFile, setActiveFile, setView, rendered } = useBlockViewer();
  const [open, setOpen] = useState(() => folderContains(item, activeFile));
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
  flavors = false,
  item,
}: {
  examples: readonly BlockViewerExample[];
  /** Show the Base UI / Radix switch even when no example has a Radix build. */
  flavors?: boolean;
  item: BlockViewerItem;
}) {
  return (
    <BlockViewerProvider examples={examples} flavors={flavors} item={item}>
      <BlockViewerToolbar />
      <BlockViewerView />
      <BlockViewerCode />
    </BlockViewerProvider>
  );
}
