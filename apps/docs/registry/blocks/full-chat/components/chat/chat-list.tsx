"use client";

import { Menu } from "@base-ui/react/menu";
import {
  CheckIcon,
  ChevronRightIcon,
  EllipsisIcon,
  ListFilterIcon,
  Loader2Icon,
  type LucideIcon,
} from "lucide-react";
import {
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  field,
  floating,
  mono,
} from "@/components/assistant-ui/elements/surfaces";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import type { ChatStatus } from "../../lib/activity";
import { isSort, SORTS, type SortKey } from "../../lib/chat-list";
import { cn } from "@/lib/utils";

export interface ChatRow {
  id: string;
  title: string;
  time: string;
  /** A reply is being written in this chat, open or not. */
  running?: boolean;
  /** How a reply here ended while another chat or a page was open. */
  status?: ChatStatus | undefined;
}

/** Each ended-unseen status as a dot, in the Elements' colors: the Thread list's unread blue, the MCP server panel's needs-sign-in amber and failed red. */
const STATUS_DOT: Record<ChatStatus, { label: string; className: string }> = {
  unread: { label: "Unread", className: "bg-blue-500 dark:bg-blue-400" },
  "needs-you": { label: "Needs you", className: "bg-amber-500" },
  failed: { label: "Failed", className: "bg-red-500" },
};

export interface ChatAction {
  label: string;
  icon: LucideIcon;
  /** Draws a rule above the action, to set it apart. */
  separated?: boolean;
  onSelect: () => void;
}

/** The floating menu panel and its rows, shared by every menu in the block. */
export const popupClass = cn(
  floating,
  "flex origin-(--transform-origin) flex-col gap-0.5 rounded-2xl p-1.5 outline-none",
  "transition-[opacity,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] data-ending-style:scale-[0.97] data-ending-style:opacity-0 data-starting-style:scale-[0.97] data-starting-style:opacity-0 motion-reduce:transition-none",
);

export const itemClass =
  "flex w-full cursor-default items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-[13.5px] outline-none select-none data-highlighted:bg-foreground/[0.04]";

/** A sidebar group under a label like the Thread list element's, folded open or shut. */
export function SidebarSection({
  title,
  open,
  onToggle,
  children,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-label={title} className="flex flex-col gap-0.5">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={onToggle}
        className={cn(
          mono,
          "text-muted-foreground hover:text-foreground/80 focus-visible:text-foreground/80 flex items-center gap-1 self-start rounded-md px-3 pb-1.5 outline-none",
        )}
      >
        {title}
        <ChevronRightIcon
          aria-hidden
          className={cn(
            "size-3 transition-transform duration-150 motion-reduce:transition-none",
            open && "rotate-90",
          )}
        />
      </button>
      <div id={id} hidden={!open} className="flex flex-col gap-0.5">
        {children}
      </div>
    </section>
  );
}

/** One chat, drawn like a Thread list row, with a menu of what can be done to it. */
export function ChatRowItem({
  chat,
  active,
  onPick,
  actions,
}: {
  chat: ChatRow;
  active: boolean;
  onPick: () => void;
  actions: readonly ChatAction[];
}) {
  const [open, setOpen] = useState(false);
  const dot =
    chat.status && !chat.running && !active
      ? STATUS_DOT[chat.status]
      : undefined;
  // On touch screens there is no hover, so the menu button always shows there.
  const reveal = cn(
    "group-focus-within:pe-9 group-hover:pe-9 [@media(hover:none)]:pe-9",
    open && "pe-9",
  );
  return (
    <div
      className={cn(
        "group relative flex w-full items-center rounded-xl text-[13.5px] transition-colors",
        active
          ? field
          : open
            ? "bg-foreground/[0.03]"
            : "hover:bg-foreground/[0.03]",
      )}
    >
      <button
        type="button"
        aria-current={active || undefined}
        onClick={onPick}
        className={cn(
          "focus-visible:bg-foreground/[0.06] flex min-w-0 flex-1 items-center justify-between gap-2 rounded-xl px-3 py-2 text-start outline-none",
          reveal,
        )}
      >
        <ScrollingTitle>{chat.title}</ScrollingTitle>
        {chat.running && <span className="sr-only">Running</span>}
        {dot && <span className="sr-only">{dot.label}</span>}
        <span
          className={cn(
            mono,
            "text-muted-foreground flex items-center gap-1.5 tabular-nums group-focus-within:hidden group-hover:hidden [@media(hover:none)]:hidden",
            open && "hidden",
          )}
        >
          {chat.running ? (
            <Loader2Icon
              aria-hidden
              className="size-3.5 shrink-0 animate-spin motion-reduce:animate-none"
            />
          ) : (
            dot && (
              <span
                aria-hidden
                className={cn("size-1.5 rounded-full", dot.className)}
              />
            )
          )}
          {chat.time}
        </span>
      </button>
      <Menu.Root open={open} onOpenChange={setOpen}>
        <Menu.Trigger
          render={
            <TooltipIconButton
              tooltip="More"
              aria-label={`Options for ${chat.title}`}
              className="absolute end-2 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 data-popup-open:opacity-100 [@media(hover:none)]:opacity-100"
            />
          }
        >
          <EllipsisIcon />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner
            side="bottom"
            align="end"
            sideOffset={4}
            className="z-50 outline-none"
          >
            <Menu.Popup className={cn(popupClass, "w-44")}>
              {actions.map((action) => (
                <Fragment key={action.label}>
                  {action.separated && (
                    <Menu.Separator className="bg-foreground/[0.06] mx-2 my-1 h-px" />
                  )}
                  <Menu.Item className={itemClass} onClick={action.onSelect}>
                    <action.icon className="text-muted-foreground size-3.5 shrink-0" />
                    {action.label}
                  </Menu.Item>
                </Fragment>
              ))}
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </div>
  );
}

/**
 * A title that fades out at the edge when it doesn't fit, and slides to show
 * its end while the row is hovered or focused.
 */
function ScrollingTitle({ children }: { children: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const text = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const outer = box.current;
    const inner = text.current;
    if (!outer || !inner) return;
    const measure = () => {
      const distance = Math.max(0, inner.scrollWidth - outer.clientWidth);
      outer.dataset["overflow"] = distance > 0 ? "true" : "false";
      outer.style.setProperty("--title-shift", `${-distance}px`);
      // About 40 pixels a second, so a long title reads at the same pace as a short one.
      outer.style.setProperty(
        "--title-duration",
        `${Math.max(400, distance * 25)}ms`,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(outer);
    return () => observer.disconnect();
  }, [children]);

  return (
    <span
      ref={box}
      className={cn(
        "min-w-0 flex-1 overflow-hidden whitespace-nowrap",
        "data-[overflow=true]:[mask-image:linear-gradient(to_right,#000_calc(100%-1.25rem),transparent)]",
        "group-focus-within:data-[overflow=true]:[mask-image:linear-gradient(to_right,transparent,#000_1.25rem)] group-hover:data-[overflow=true]:[mask-image:linear-gradient(to_right,transparent,#000_1.25rem)]",
      )}
    >
      <span
        ref={text}
        className="inline-block transition-transform duration-200 ease-linear group-focus-within:translate-x-(--title-shift) group-focus-within:delay-300 group-focus-within:duration-(--title-duration) group-hover:translate-x-(--title-shift) group-hover:delay-300 group-hover:duration-(--title-duration) motion-reduce:translate-x-0! motion-reduce:transition-none"
      >
        {children}
      </span>
    </span>
  );
}

/** An icon button whose menu picks the order chats are listed in. */
export function SortMenu({
  value,
  onChange,
}: {
  value: SortKey;
  onChange: (sort: SortKey) => void;
}) {
  return (
    <Menu.Root>
      <Menu.Trigger render={<TooltipIconButton tooltip="Sort chats" />}>
        <ListFilterIcon />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner
          side="bottom"
          align="end"
          sideOffset={4}
          className="z-50 outline-none"
        >
          <Menu.Popup className={cn(popupClass, "w-48")}>
            <Menu.RadioGroup
              value={value}
              onValueChange={(next) => {
                if (isSort(next)) onChange(next);
              }}
            >
              <Menu.GroupLabel
                className={cn(mono, "text-muted-foreground px-2.5 pt-1 pb-1.5")}
              >
                sort by
              </Menu.GroupLabel>
              {SORTS.map((sort) => (
                <Menu.RadioItem
                  key={sort.key}
                  value={sort.key}
                  closeOnClick
                  className={itemClass}
                >
                  <span className="flex-1">{sort.label}</span>
                  <span className="flex w-4 shrink-0 justify-end">
                    <Menu.RadioItemIndicator>
                      <CheckIcon className="size-3.5" />
                    </Menu.RadioItemIndicator>
                  </span>
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
