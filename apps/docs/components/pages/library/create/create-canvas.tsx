"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  FullscreenIcon,
  MonitorIcon,
  RotateCwIcon,
  SmartphoneIcon,
  TabletIcon,
} from "lucide-react";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { cn } from "@/lib/utils";
import {
  PACKAGE_MANAGERS,
  PACKAGE_MANAGER_EVENT,
  PACKAGE_MANAGER_STORAGE_KEY,
  type PackageManager,
  getItemCommands,
} from "./create-command";
import { CreateNavigate } from "./create-navigate";
import { toolbarButton } from "./create-panel-pickers";
import {
  type CreateShortcutHandlers,
  createShortcutListener,
} from "./create-shortcuts";
import type { CreateStateApi } from "./create-state";
import { previewCss, themeFontUrl } from "./create-theme";
import {
  CREATE_NAVIGATE_MESSAGE,
  type CreateNavigateMessage,
  PREVIEW_ITEM_ID,
} from "./create-types";

const STYLE_ID = "aui-create-theme";
const FONT_ID = "aui-create-font";

type Width = "desktop" | "tablet" | "phone";

const WIDTHS = [
  { value: "desktop", label: "Desktop", icon: MonitorIcon },
  { value: "tablet", label: "Tablet", icon: TabletIcon },
  { value: "phone", label: "Phone", icon: SmartphoneIcon },
] as const;

const group =
  "border-foreground/10 flex h-8 shrink-0 items-center gap-1 rounded-md border p-[3px]";
const control = "size-6 rounded-sm";
const active = "bg-foreground/[0.06] text-foreground";
const divider = "bg-foreground/10 mx-0.5 h-4 w-px shrink-0";

const subscribePackageManager = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  window.addEventListener(PACKAGE_MANAGER_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(PACKAGE_MANAGER_EVENT, onChange);
  };
};

const readPackageManager = (): PackageManager => {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(PACKAGE_MANAGER_STORAGE_KEY);
  } catch {}
  return PACKAGE_MANAGERS.find((pm) => pm === stored) ?? "npm";
};

const serverPackageManager = (): PackageManager => "npm";

function frameDocument(frame: HTMLIFrameElement | null): Document | null {
  try {
    return frame?.contentDocument ?? null;
  } catch {
    return null;
  }
}

function writeTheme(doc: Document, css: string, fontUrl: string | null) {
  const head = doc.head;
  if (!head) return;

  let style = doc.getElementById(STYLE_ID);
  if (!style) {
    style = doc.createElement("style");
    style.id = STYLE_ID;
    head.append(style);
  }
  if (style.textContent !== css) style.textContent = css;

  const link = doc.getElementById(FONT_ID);
  if (!fontUrl) {
    link?.remove();
  } else if (!link) {
    const next = doc.createElement("link");
    next.id = FONT_ID;
    next.rel = "stylesheet";
    next.href = fontUrl;
    head.append(next);
  } else if (link.getAttribute("href") !== fontUrl) {
    link.setAttribute("href", fontUrl);
  }
}

const isNavigateMessage = (data: unknown): data is CreateNavigateMessage =>
  typeof data === "object" &&
  data !== null &&
  (data as Partial<CreateNavigateMessage>).type === CREATE_NAVIGATE_MESSAGE &&
  typeof (data as Partial<CreateNavigateMessage>).item === "string";

export function CreateCanvas({
  state,
  navigateOpen,
  onNavigateOpenChange,
}: {
  state: CreateStateApi;
  navigateOpen: boolean;
  onNavigateOpenChange: (open: boolean) => void;
}) {
  const { item, items, setItem, theme } = state;
  const frameRef = useRef<HTMLIFrameElement>(null);
  const detachRef = useRef<(() => void) | null>(null);
  const [width, setWidth] = useState<Width>("desktop");
  const [reloads, setReloads] = useState(0);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const frameKey = `${item.previewUrl}#${reloads}`;
  const ready = loadedKey === frameKey;

  const css = useMemo(() => previewCss(theme), [theme]);
  const fontUrl = themeFontUrl(theme);

  const handlers: CreateShortcutHandlers = {
    navigate: () => onNavigateOpenChange(true),
    shuffle: state.shuffle,
    undo: state.undo,
    redo: state.redo,
    reset: state.reset,
  };
  const handlersRef = useRef(handlers);
  useEffect(() => {
    handlersRef.current = handlers;
  });

  // The /view pages carry no theme listener and cannot be edited, so the theme is written into the frame from here.
  useEffect(() => {
    const doc = frameDocument(frameRef.current);
    if (doc) writeTheme(doc, css, fontUrl);
  }, [css, fontUrl]);

  useEffect(() => {
    const frame = frameRef.current;
    const doc = frameDocument(frame);
    if (frame && doc?.readyState === "complete" && doc.URL !== "about:blank") {
      frame.dispatchEvent(new Event("load"));
    }
  }, [frameKey]);

  useEffect(() => () => detachRef.current?.(), []);

  const attachShortcuts = (frame: HTMLIFrameElement) => {
    detachRef.current?.();
    detachRef.current = null;
    let win: Window | null = null;
    try {
      win = frame.contentWindow;
      void win?.document;
    } catch {
      win = null;
    }
    if (!win) return;
    const target = win;
    const listener = createShortcutListener(() => handlersRef.current);
    const detach = () => {
      try {
        target.removeEventListener("keydown", listener);
        target.removeEventListener("pagehide", detach);
      } catch {}
      if (detachRef.current === detach) detachRef.current = null;
    };
    target.addEventListener("keydown", listener);
    target.addEventListener("pagehide", detach);
    detachRef.current = detach;
  };

  const handleLoad = () => {
    const frame = frameRef.current;
    if (!frame) return;
    const doc = frameDocument(frame);
    if (doc?.URL === "about:blank") return;
    if (doc) writeTheme(doc, css, fontUrl);
    attachShortcuts(frame);
    setLoadedKey(frameKey);
  };

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const source = frameRef.current?.contentWindow;
      if (
        !source ||
        event.source !== source ||
        event.origin !== window.location.origin ||
        !isNavigateMessage(event.data)
      ) {
        return;
      }
      setItem(event.data.item);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [setItem]);

  const step = (offset: number) => {
    const index = items.findIndex((entry) => entry.id === item.id);
    const next = items[(index + offset + items.length) % items.length];
    if (next) setItem(next.id);
  };

  return (
    <section
      aria-label="Preview"
      className="border-foreground/10 bg-background relative flex h-full min-h-0 flex-col overflow-hidden rounded-xl border"
    >
      <div className="border-foreground/10 flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-2 border-b px-2 py-2">
        <div className="flex min-w-0 basis-full items-center gap-2 sm:flex-1 sm:basis-auto">
          <button
            type="button"
            aria-haspopup="dialog"
            aria-keyshortcuts="Meta+P Control+P"
            onClick={() => onNavigateOpenChange(true)}
            className={cn(toolbarButton, "min-w-24 flex-1 sm:flex-none")}
          >
            <span className="sr-only">Navigate, showing </span>
            {item.id !== PREVIEW_ITEM_ID && item.group && (
              <span className="text-muted-foreground hidden shrink-0 sm:inline">
                {item.group}
                <span aria-hidden> / </span>
              </span>
            )}
            <span className="text-foreground min-w-0 flex-1 truncate text-start font-medium">
              {item.title}
            </span>
            <ChevronDownIcon
              aria-hidden
              className="text-muted-foreground size-3.5 shrink-0"
            />
          </button>
          <div className={group}>
            <TooltipIconButton
              tooltip="Previous"
              onClick={() => step(-1)}
              disabled={items.length < 2}
              className={control}
            >
              <ChevronLeftIcon />
            </TooltipIconButton>
            <TooltipIconButton
              tooltip="Next"
              onClick={() => step(1)}
              disabled={items.length < 2}
              className={control}
            >
              <ChevronRightIcon />
            </TooltipIconButton>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <ItemActions command={item.command} href={item.href} />
          <div className={group}>
            <div
              role="group"
              aria-label="Preview width"
              className="flex items-center gap-1"
            >
              {WIDTHS.map((entry) => (
                <TooltipIconButton
                  key={entry.value}
                  tooltip={entry.label}
                  aria-pressed={width === entry.value}
                  onClick={() => setWidth(entry.value)}
                  className={cn(control, width === entry.value && active)}
                >
                  <entry.icon />
                </TooltipIconButton>
              ))}
            </div>
            <div aria-hidden className={divider} />
            <TooltipIconButton
              tooltip="Reload"
              onClick={() => setReloads((count) => count + 1)}
              className={control}
            >
              <RotateCwIcon />
            </TooltipIconButton>
            <TooltipIconButton
              tooltip="Open in a new tab, without the theme"
              onClick={() =>
                window.open(item.previewUrl, "_blank", "noopener,noreferrer")
              }
              className={control}
            >
              <FullscreenIcon />
            </TooltipIconButton>
          </div>
        </div>
      </div>
      <div className="min-h-0 flex-1">
        <div
          className={cn(
            "mx-auto h-full w-full",
            width !== "desktop" && "border-foreground/10 border-x",
            width === "tablet" && "max-w-[770px]",
            width === "phone" && "max-w-[392px]",
          )}
        >
          <iframe
            key={frameKey}
            ref={frameRef}
            // react-grab marks same-origin frames before hydration in development.
            suppressHydrationWarning
            src={item.previewUrl}
            title={item.title}
            allow="microphone; clipboard-write"
            onLoad={handleLoad}
            inert={!ready}
            className={cn(
              "bg-background block size-full border-none transition-opacity duration-150 motion-reduce:transition-none",
              !ready && "opacity-0",
            )}
          />
        </div>
      </div>
      <CreateNavigate
        open={navigateOpen}
        onOpenChange={onNavigateOpenChange}
        items={items}
        current={item}
        onSelect={setItem}
      />
    </section>
  );
}

function ItemActions({
  command,
  href,
}: {
  command: string | null;
  href: string | null;
}) {
  const packageManager = useSyncExternalStore(
    subscribePackageManager,
    readPackageManager,
    serverPackageManager,
  );
  const { isCopied, copyToClipboard } = useCopyToClipboard();
  const commands = getItemCommands({ command });
  const install = commands?.[packageManager] ?? null;

  return (
    <>
      <TooltipIconButton
        tooltip={isCopied ? "Copied" : "Copy install command"}
        disabled={!install}
        onClick={() => {
          if (install) copyToClipboard(install);
        }}
        className="border-foreground/10 size-8 shrink-0 rounded-md border"
      >
        {isCopied ? <CheckIcon /> : <CopyIcon />}
      </TooltipIconButton>
      {href ? (
        <Link
          href={href}
          className={cn(
            toolbarButton,
            "text-muted-foreground hover:text-foreground",
          )}
        >
          Details
        </Link>
      ) : (
        <span
          aria-disabled="true"
          className={cn(toolbarButton, "text-muted-foreground opacity-50")}
        >
          Details
        </span>
      )}
    </>
  );
}
