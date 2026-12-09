"use client";

import { Menu } from "@base-ui/react/menu";
import {
  useEffect,
  useRef,
  Fragment,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  ArrowLeftIcon,
  BookmarkIcon,
  BotIcon,
  CheckIcon,
  ChevronDownIcon,
  EllipsisIcon,
  FullscreenIcon,
  MonitorIcon,
  PauseIcon,
  RotateCwIcon,
  SmartphoneIcon,
  TabletIcon,
  TerminalIcon,
} from "lucide-react";
import {
  floating,
  iconSwap,
  iconSwapIn,
  iconSwapOut,
} from "@/components/assistant-ui/elements/surfaces";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import { DEFAULT_STATE_KEY } from "@/components/demo/elements/states/types";
import { BLOCK_LOOKS } from "@/components/pages/library/blocks/blocks";
import { WIRED_LOOKS } from "@/components/pages/library/demos/wired/wired";
import {
  loadLibraryStates,
  type LibraryStates,
} from "@/components/pages/library/demos/states";
import {
  installCommand,
  usePackageManager,
  type InstallBuild,
} from "@/components/pages/library/install";
import {
  isPreviewMessage,
  PREVIEW_MESSAGE,
  type PreviewMessage,
} from "@/components/pages/library/preview-message";
import {
  toggleSavedItem,
  useSavedItems,
} from "@/components/pages/library/saved-items";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { REGISTRY_PREVIEW_PATH } from "@/lib/embedded-paths";
import { cn } from "@/lib/utils";

export type PreviewExample = {
  /** The example the preview frames. */
  name: string;
  label: string | null;
};

/** What the bars need to know about the item a preview belongs to. */
export type PreviewItem = {
  title: string;
  /** The item's Library page. */
  href: string;
  /** Each build the item installs as, the page's own first. Empty when no command installs it. */
  builds: readonly InstallBuild[];
};

/** The viewer that fills the window, at /view/full/<example>. */
export const FULL_PREVIEW_PATH = `${REGISTRY_PREVIEW_PATH}full/`;

const STATE_PARAM = "state";

export const VIEWPORTS = [
  { label: "Desktop", icon: MonitorIcon, size: "100%" },
  { label: "Tablet", icon: TabletIcon, size: "768px" },
  { label: "Mobile", icon: SmartphoneIcon, size: "390px" },
] as const;

const MIN_PREVIEW_WIDTH = 320;

export const control = "size-8 rounded-[var(--lib-press,9999px)]";

/** The floating bar every control of the viewer sits in. */
export const capsule = cn(
  floating,
  "flex h-9 items-center gap-0.5 rounded-[var(--lib-press,9999px)] p-px",
);

/** Hides a control of the preview while the viewer shows code. */
const codeHidden =
  "group-data-[view=code]/block-view-wrapper:hidden group-data-[view=related]/block-view-wrapper:hidden group-data-[view=checks]/block-view-wrapper:hidden";

const divider = "bg-foreground/10 mx-0.5 h-4 w-px shrink-0";

export const menuItem =
  "data-highlighted:bg-foreground/[0.06] flex h-7 shrink-0 cursor-default items-center gap-2 rounded-[var(--lib-press,9999px)] px-2.5 text-xs font-medium outline-none select-none [&_svg]:size-4 [&_svg]:shrink-0";

const dots =
  "bg-[radial-gradient(color-mix(in_oklab,var(--foreground)_16%,transparent)_1px,transparent_1px)] [background-size:20px_20px]";

export function withState(path: string, stateKey: string) {
  return stateKey === DEFAULT_STATE_KEY
    ? path
    : `${path}?${new URLSearchParams({ [STATE_PARAM]: stateKey })}`;
}

export function MenuPopup({
  side = "bottom",
  align = "start",
  className,
  children,
}: {
  side?: "top" | "bottom" | "inline-start" | "inline-end";
  align?: "start" | "center" | "end";
  className?: string;
  children: ReactNode;
}) {
  return (
    <Menu.Portal>
      <Menu.Positioner
        side={side}
        align={align}
        sideOffset={8}
        collisionPadding={8}
        className="z-50 outline-none"
      >
        <Menu.Popup
          className={cn(
            floating,
            "text-popover-foreground flex max-h-(--available-height) min-w-36 origin-(--transform-origin) flex-col gap-0.5 overflow-y-auto rounded-[var(--lib-float,18px)] p-1 outline-none",
            "transition-[opacity,scale] duration-150 data-ending-style:scale-[0.96] data-ending-style:opacity-0 data-starting-style:scale-[0.96] data-starting-style:opacity-0 motion-reduce:transition-none",
            className,
          )}
        >
          {children}
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  );
}

export function SaveButton({
  item,
  side = "top",
}: {
  item: PreviewItem;
  side?: "top" | "bottom";
}) {
  const saved = useSavedItems().some((entry) => entry.href === item.href);

  return (
    <TooltipIconButton
      tooltip={saved ? "Remove from saved" : "Save"}
      side={side}
      aria-pressed={saved}
      onClick={() => toggleSavedItem({ href: item.href, title: item.title })}
      className={control}
    >
      <BookmarkIcon className={cn(saved && "fill-current")} />
    </TooltipIconButton>
  );
}

/** A menu of choices, opened from a text button that names the one chosen. */
export function ChoiceMenu({
  label,
  value,
  options,
  onChange,
  side = "top",
  align = "center",
  placeholder,
}: {
  side?: "top" | "bottom";
  align?: "start" | "center" | "end";
  label: string;
  value: string;
  options: readonly { key: string; label: string }[];
  onChange: (key: string) => void;
  /** What the button reads while the value is none of the options; the button is then marked once one is chosen. */
  placeholder?: string;
}) {
  const chosen = options.find((option) => option.key === value);
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={label}
        className={cn(
          "hover:bg-foreground/[0.06] data-popup-open:bg-foreground/[0.06] focus-visible:ring-ring/50 flex h-8 shrink-0 items-center gap-1 rounded-[var(--lib-press,9999px)] ps-3 pe-2.5 text-xs font-medium outline-none select-none focus-visible:ring-2",
          placeholder !== undefined &&
            (chosen
              ? "bg-foreground/[0.06] h-7"
              : "text-muted-foreground hover:text-foreground h-7"),
        )}
      >
        {chosen?.label ?? placeholder}
        <ChevronDownIcon aria-hidden className="text-muted-foreground size-3" />
      </Menu.Trigger>
      <MenuPopup side={side} align={align}>
        <Menu.RadioGroup value={value} onValueChange={onChange}>
          {options.map((option) => (
            <Menu.RadioItem
              key={option.key}
              value={option.key}
              closeOnClick
              className={menuItem}
            >
              {option.label}
              <Menu.RadioItemIndicator className="ms-auto flex ps-3">
                <CheckIcon className="size-3.5" />
              </Menu.RadioItemIndicator>
            </Menu.RadioItem>
          ))}
        </Menu.RadioGroup>
      </MenuPopup>
    </Menu.Root>
  );
}

/** How a demo feeds the element: bound to a live chat, by props alone, or at work in a thread. */
type Mode = "runtime" | "standalone" | "wired" | "base" | "radix";

const MODE_LABELS: Record<Mode, string> = {
  runtime: "Runtime",
  standalone: "Standalone",
  wired: "Wired",
  base: "Base UI",
  radix: "Radix",
};

const MODE_ORDER: readonly Mode[] = [
  "standalone",
  "runtime",
  "wired",
  "base",
  "radix",
];

/** A UI component's demo is keyed by the flavor of the kit it is built on. */
const FLAVORS: readonly string[] = ["base", "radix"] satisfies Mode[];

const modeOf = (demo: string): Mode =>
  demo.startsWith("wired/")
    ? "wired"
    : demo.startsWith("base/")
      ? "base"
      : demo.startsWith("radix/")
        ? "radix"
        : demo.endsWith("/runtime")
          ? "runtime"
          : "standalone";

/** One set of choices as a labelled row of tabs. */
export function ChoiceTabs({
  label,
  hideLabel = false,
  value,
  options,
  onChange,
}: {
  label: string;
  /** Whether the label is read out only, for a row whose place says what it picks. */
  hideLabel?: boolean;
  value: string;
  options: readonly { key: string; label: string }[];
  onChange: (key: string) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex flex-wrap items-center gap-0.5"
    >
      {!hideLabel && (
        <span
          aria-hidden
          className="text-muted-foreground/70 shrink-0 ps-1.5 pe-1 text-xs"
        >
          {label}
        </span>
      )}
      {options.map((option) => {
        const selected = option.key === value;
        return (
          <button
            key={option.key}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.key)}
            className={cn(
              "focus-visible:ring-ring/50 h-7 shrink-0 rounded-[var(--lib-press,9999px)] px-2.5 text-xs font-medium whitespace-nowrap transition-colors outline-none select-none focus-visible:ring-2 motion-reduce:transition-none",
              selected
                ? "bg-foreground/[0.06] text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** The states of the element a demo belongs to, loaded once the stage mounts. */
export function useElementStates(slug: string | undefined) {
  const [loaded, setLoaded] = useState<{
    slug: string;
    states: LibraryStates | undefined;
  } | null>(null);

  useEffect(() => {
    if (!slug) return;
    let current = true;
    loadLibraryStates(slug).then(
      (states) => {
        if (current) setLoaded({ slug, states });
      },
      () => {},
    );
    return () => {
      current = false;
    };
  }, [slug]);

  return loaded && loaded.slug === slug ? loaded.states : undefined;
}

/** A demo's modes, looks and states as rows of tabs along an edge of its frame; nothing when there is one of each. */
export function DemoChoices({
  examples,
  example,
  onExample,
  states,
  stateKey,
  onState,
  block,
  onLook,
  className,
}: {
  examples: readonly PreviewExample[];
  example: PreviewExample;
  onExample: (name: string) => void;
  states: LibraryStates | readonly LibraryStates[number][] | undefined;
  stateKey: string;
  onState: (key: string) => void;
  /** A block or wired demo's looks, which it switches itself, in place of states. */
  block:
    | {
        looks: readonly { key: string; label: string }[];
        look: { key: string };
      }
    | null
    | undefined;
  onLook: (key: string) => void;
  className?: string;
}) {
  const mode = modeOf(example.name);
  const modes = MODE_ORDER.filter((key) =>
    examples.some((entry) => modeOf(entry.name) === key),
  );
  const modeExamples = examples.filter((entry) => modeOf(entry.name) === mode);
  const looksRow = block
    ? block.looks.length > 1 && (
        <ChoiceTabs
          label="Look"
          value={block.look.key}
          options={block.looks}
          onChange={onLook}
        />
      )
    : modeExamples.length > 1 && (
        <ChoiceTabs
          label="Look"
          value={example.name}
          options={modeExamples.map((entry) => ({
            key: entry.name,
            label: entry.label ?? entry.name,
          }))}
          onChange={onExample}
        />
      );
  const rows = [
    modes.length > 1 && (
      <ChoiceTabs
        label={
          modes.every((key) => FLAVORS.includes(key)) ? "Built on" : "Mode"
        }
        value={mode}
        options={modes.map((key) => ({ key, label: MODE_LABELS[key] }))}
        onChange={(key) => {
          const inMode = examples.filter((entry) => modeOf(entry.name) === key);
          // A flavor keeps the look on show when the other flavor has it too.
          const same = inMode.find(
            (entry) =>
              entry.name.replace(/^[^/]+\//, "") ===
              example.name.replace(/^[^/]+\//, ""),
          );
          const next = (FLAVORS.includes(key) && same) || inMode[0];
          if (next) onExample(next.name);
        }}
      />
    ),
    looksRow,
    states && states.length > 1 && (
      <ChoiceTabs
        label="State"
        value={stateKey}
        options={states}
        onChange={onState}
      />
    ),
  ].filter(Boolean);
  if (rows.length === 0) return null;
  return (
    <div
      className={cn(
        "border-foreground/10 flex min-h-10 shrink-0 flex-wrap items-center gap-x-3 gap-y-1 px-1.5 py-1.5",
        className,
      )}
    >
      {rows.map((row, index) => (
        <Fragment key={index}>{row}</Fragment>
      ))}
    </div>
  );
}

const subscribe = () => () => {};
const readStateParam = () =>
  new URLSearchParams(window.location.search).get(STATE_PARAM);
const readServerStateParam = () => null;

/**
 * A live preview in a centered frame the reader can resize, with its variants
 * and states along its bottom edge. The page's bar holds the other controls,
 * except in `full`, the viewer that fills the window, which keeps them in a
 * corner and leads back to the item.
 */
export function PreviewStage({
  examples,
  initialExample,
  item,
  full = false,
  viewport: controlledViewport,
  onViewportChange,
  actionsSlot,
  className,
}: {
  /** Where the page's own bar wants replay, save and the new-tab link drawn. */
  actionsSlot?: HTMLElement | null;
  /** The frame's width, when the page's own bar picks it. */
  viewport?: string;
  onViewportChange?: (viewport: string) => void;
  examples: readonly [PreviewExample, ...PreviewExample[]];
  initialExample?: string;
  item: PreviewItem;
  full?: boolean;
  className?: string;
}) {
  const [exampleName, setExampleName] = useState(
    initialExample ?? examples[0].name,
  );
  const [chosenState, setChosenState] = useState<string | null>(null);
  const [ownViewport, setOwnViewport] = useState<string>(VIEWPORTS[0].size);
  const viewport = controlledViewport ?? ownViewport;
  const setViewport = onViewportChange ?? setOwnViewport;
  const manager = usePackageManager();
  const build = item.builds[0];
  const command = build ? installCommand(build.source, manager) : null;
  const prompt = build?.prompt ?? null;
  const [iframeKey, setIframeKey] = useState(0);
  const [dragging, setDragging] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const { copyToClipboard, isCopied } = useCopyToClipboard({
    copiedDuration: 2000,
  });
  const frameRef = useRef<HTMLDivElement>(null);
  const linkedState = useSyncExternalStore(
    subscribe,
    readStateParam,
    readServerStateParam,
  );

  const example =
    examples.find((entry) => entry.name === exampleName) ?? examples[0];
  const [slug, variant] = example.name.split("/");
  // A block or a wired demo is its own whole preview: the reader reaches each state by using it.
  const looks = WIRED_LOOKS[example.name] ?? BLOCK_LOOKS[example.name];
  const states = useElementStates(looks ? undefined : slug)?.filter(
    (state) =>
      !state.only || (variant !== undefined && state.only.includes(variant)),
  );
  const wantedState = chosenState ?? (full ? linkedState : null);
  const stateKey =
    states?.find((state) => state.key === wantedState)?.key ??
    DEFAULT_STATE_KEY;
  const src = withState(`${REGISTRY_PREVIEW_PATH}${example.name}`, stateKey);

  const frameId = `${src}:${iframeKey}`;
  // The first frame is drawn by the server and shows as it loads; a frame the reader asks for fades in once it has loaded.
  const [firstFrameId] = useState(frameId);
  const [loadedFrameId, setLoadedFrameId] = useState<string | null>(null);
  const frameReady = frameId === firstFrameId || frameId === loadedFrameId;

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [report, setReport] = useState<{
    frameId: string;
    playing: boolean;
  } | null>(null);
  const [status, setStatus] = useState<{
    frameId: string;
    label: string;
    note: string;
  } | null>(null);
  const [chosenLook, setChosenLook] = useState<string | null>(null);
  const block = looks && {
    looks,
    look: looks.find((entry) => entry.key === chosenLook) ?? looks[0],
  };
  const lookKey = block?.look.key;
  useEffect(() => {
    const sendLook = () => {
      if (lookKey === undefined) return;
      iframeRef.current?.contentWindow?.postMessage(
        { type: PREVIEW_MESSAGE, look: lookKey } satisfies PreviewMessage,
        window.location.origin,
      );
    };
    const onMessage = (event: MessageEvent) => {
      if (
        event.origin !== window.location.origin ||
        event.source !== iframeRef.current?.contentWindow ||
        !isPreviewMessage(event.data)
      )
        return;
      if ("playing" in event.data) {
        setReport({ frameId, playing: event.data.playing });
        // A frame that has just mounted has not heard which look is picked.
        sendLook();
      }
      if ("status" in event.data) setStatus({ frameId, ...event.data.status });
    };
    sendLook();
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [frameId, lookKey]);
  // A frame that has not said yet is taken to be playing, as a demo starts.
  const playing = report?.frameId === frameId ? report.playing : true;

  const mode = modeOf(example.name);
  const modes = MODE_ORDER.filter((key) =>
    examples.some((entry) => modeOf(entry.name) === key),
  );
  const modeExamples = examples.filter((entry) => modeOf(entry.name) === mode);
  const state = states?.find((entry) => entry.key === stateKey);
  const caption = (
    block
      ? [
          "fig. 01",
          block.looks.length > 1 ? block.look.label : null,
          status?.frameId === frameId
            ? `${status.label}: ${status.note}`
            : null,
        ]
      : [
          "fig. 01",
          modes.length > 1 ? MODE_LABELS[mode] : null,
          modeExamples.length > 1 ? example.label : null,
          state && state.key !== DEFAULT_STATE_KEY
            ? `${state.label}${state.note ? `: ${state.note}` : ""}`
            : playing
              ? "playing, pause from the bar"
              : "replay from the bar",
        ]
  )
    .filter(Boolean)
    .join(" · ");

  const resizeTo = (width: number) => {
    const stage = stageRef.current;
    if (!stage) return;
    const max = stage.clientWidth;
    const next = Math.min(max, Math.max(MIN_PREVIEW_WIDTH, width));
    setViewport(next >= max ? "100%" : `${Math.round(next)}px`);
  };

  const choices = (
    <DemoChoices
      examples={examples}
      example={example}
      onExample={setExampleName}
      states={states}
      stateKey={stateKey}
      onState={setChosenState}
      block={block}
      onLook={setChosenLook}
      className="border-t"
    />
  );

  const playback = (
    <>
      <TooltipIconButton
        tooltip={playing ? "Pause" : "Replay"}
        side="bottom"
        onClick={() => {
          if (playing)
            iframeRef.current?.contentWindow?.postMessage(
              {
                type: PREVIEW_MESSAGE,
                action: "pause",
              } satisfies PreviewMessage,
              window.location.origin,
            );
          else setIframeKey((key) => key + 1);
        }}
        className={cn(control, "grid")}
      >
        <PauseIcon
          className={cn(iconSwap, playing ? iconSwapIn : iconSwapOut)}
        />
        <RotateCwIcon
          className={cn(
            iconSwap,
            "transition-[opacity,scale,filter,rotate] duration-500",
            playing ? iconSwapOut : iconSwapIn,
          )}
          style={{ rotate: `${iframeKey * 360}deg` }}
        />
      </TooltipIconButton>
    </>
  );

  return (
    <figure className={cn("flex flex-col", className)}>
      <div ref={stageRef} className="relative min-h-0 flex-1">
        <div aria-hidden className={cn("absolute inset-0", dots)} />
        <div
          ref={frameRef}
          className={cn(
            "relative z-10 mx-auto h-full max-w-full min-w-80",
            !dragging &&
              "transition-[width] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
          )}
          style={{ width: viewport }}
        >
          <div
            className={cn(
              "border-foreground/10 bg-background flex h-full flex-col overflow-hidden rounded-[var(--lib-frame,12px)] border",
              dragging && "pointer-events-none",
            )}
          >
            <iframe
              ref={iframeRef}
              key={frameId}
              onLoad={() => setLoadedFrameId(frameId)}
              // react-grab marks same-origin frames before hydration in development.
              suppressHydrationWarning
              src={src}
              title={`${example.label ?? item.title} preview`}
              loading="lazy"
              allow="microphone; clipboard-write"
              className={cn(
                "bg-background min-h-0 w-full flex-1 border-none transition-[opacity,scale,filter] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
                !frameReady && "scale-[0.98] opacity-0 blur-[2px] duration-0",
              )}
            />
            {choices}
          </div>
          {full && (
            <div className={cn(capsule, "absolute end-3 top-3 z-20")}>
              <>
                <TooltipIconButton
                  tooltip="Back to the Library"
                  side="bottom"
                  nativeButton={false}
                  render={<Link href={item.href} />}
                  className={control}
                >
                  <ArrowLeftIcon />
                </TooltipIconButton>
                <div aria-hidden className={divider} />
              </>
              {playback}
              <SaveButton item={item} side="bottom" />
              <Menu.Root>
                <Menu.Trigger
                  render={
                    <TooltipIconButton
                      tooltip="More"
                      side="bottom"
                      className={control}
                    />
                  }
                >
                  {isCopied ? <CheckIcon /> : <EllipsisIcon />}
                </Menu.Trigger>
                <MenuPopup side="bottom" align="end" className="min-w-52">
                  <Menu.RadioGroup
                    value={viewport}
                    onValueChange={setViewport}
                    className="hidden flex-col gap-0.5 md:flex"
                  >
                    {VIEWPORTS.map((entry) => (
                      <Menu.RadioItem
                        key={entry.label}
                        value={entry.size}
                        closeOnClick
                        className={menuItem}
                      >
                        <entry.icon />
                        {entry.label}
                        <Menu.RadioItemIndicator className="ms-auto flex ps-3">
                          <CheckIcon className="size-3.5" />
                        </Menu.RadioItemIndicator>
                      </Menu.RadioItem>
                    ))}
                    <Menu.Separator className="bg-foreground/10 mx-2 my-1 h-px" />
                  </Menu.RadioGroup>
                  {command !== null && (
                    <Menu.Item
                      className={menuItem}
                      onClick={() => copyToClipboard(command ?? "")}
                    >
                      <TerminalIcon />
                      Copy install command
                    </Menu.Item>
                  )}
                  {prompt !== null && (
                    <Menu.Item
                      className={menuItem}
                      onClick={() => copyToClipboard(prompt ?? "")}
                    >
                      <BotIcon />
                      Copy prompt for agents
                    </Menu.Item>
                  )}
                </MenuPopup>
              </Menu.Root>
            </div>
          )}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize preview"
            tabIndex={0}
            onPointerDown={(event) => {
              event.preventDefault();
              event.currentTarget.setPointerCapture(event.pointerId);
              setDragging(true);
            }}
            onPointerMove={(event) => {
              const stage = stageRef.current;
              if (!dragging || !stage) return;
              const bounds = stage.getBoundingClientRect();
              // The frame stays centered, so its width is twice the pointer's distance from the middle.
              resizeTo(
                Math.abs(event.clientX - (bounds.left + bounds.width / 2)) * 2,
              );
            }}
            onPointerUp={() => setDragging(false)}
            onPointerCancel={() => setDragging(false)}
            onKeyDown={(event) => {
              if (event.key !== "ArrowLeft" && event.key !== "ArrowRight")
                return;
              event.preventDefault();
              const width =
                frameRef.current?.getBoundingClientRect().width ?? 0;
              resizeTo(width + (event.key === "ArrowRight" ? 32 : -32));
            }}
            className={cn(
              "group/handle focus-visible:ring-ring/50 absolute inset-y-0 hidden w-3 cursor-ew-resize touch-none items-center justify-center rounded-full outline-none focus-visible:ring-2 md:flex",
              full ? "end-0" : "-end-3",
            )}
          >
            <span className="bg-foreground/15 group-hover/handle:bg-foreground/25 h-8 w-1.5 rounded-full transition-[height,background-color] group-hover/handle:h-10 motion-reduce:transition-none" />
          </div>
        </div>

        {!full &&
          actionsSlot &&
          createPortal(
            <>
              <div className={cn("contents", codeHidden)}>
                {playback}
                <TooltipIconButton
                  tooltip="Open in a new tab"
                  side="bottom"
                  nativeButton={false}
                  render={
                    <a
                      href={withState(
                        `${FULL_PREVIEW_PATH}${example.name}`,
                        stateKey,
                      )}
                      target="_blank"
                      rel="noreferrer"
                    />
                  }
                  className={control}
                >
                  <FullscreenIcon />
                </TooltipIconButton>
              </div>
              <SaveButton item={item} side="bottom" />
            </>,
            actionsSlot,
          )}
        <span className="sr-only" aria-live="polite">
          {isCopied ? "Copied" : ""}
        </span>
      </div>
      {!full && (
        <figcaption className="text-muted-foreground mt-2.5 truncate text-xs">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
