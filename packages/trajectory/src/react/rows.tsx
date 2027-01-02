"use client";

import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from "react";
import type { CallStatus, Prose as ProseNode } from "../tree/nodes.ts";
import { cn, Prose } from "./content.tsx";

export const STATE_COLOR: Record<CallStatus, string> = {
  done: "text-emerald-600 dark:text-emerald-400",
  failed: "text-red-600 dark:text-red-400",
  running: "text-muted-foreground",
  unknown: "text-muted-foreground",
};

export const ICON = "size-3.5 shrink-0";
/** The icon of a call that still runs. */
export const RUNNING = "animate-pulse motion-reduce:animate-none";

/** How faint a thought, or a call that only reads, is: less so where no pointer can bring it out. */
export const QUIET = "[--quiet:0.48] [@media(hover:none)]:[--quiet:0.85]";
export const QUIET_OPACITY = `${QUIET} opacity-(--quiet)`;

export const ROW_BASE =
  "-mx-1.5 grid w-[calc(100%+12px)] grid-cols-[14px_minmax(0,1fr)] items-start gap-3 rounded-md px-1.5 py-[3px] text-start outline-none focus-visible:ring-1 focus-visible:ring-ring";
const ROW_HOVER = "hover:bg-foreground/[0.04] dark:hover:bg-foreground/[0.06]";
export const ROW = cn(ROW_HOVER, ROW_BASE);

export function Block({
  icon,
  quiet = false,
  children,
}: {
  icon: ReactNode;
  quiet?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-[14px_minmax(0,1fr)] items-start gap-3",
        quiet &&
          cn(
            QUIET_OPACITY,
            "transition-opacity duration-150 focus-within:opacity-100 hover:opacity-100 has-[[data-open]]:opacity-100",
          ),
      )}
    >
      <span
        className={cn(
          "flex h-[1lh] items-center",
          quiet ? "text-foreground" : "text-muted-foreground",
        )}
      >
        {icon}
      </span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Whether text inside `node` is selected: the click that ends a drag-select is no toggle. */
function selectingIn(node: Node): boolean {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !selection.rangeCount)
    return false;
  return selection.getRangeAt(0).intersectsNode(node);
}

/**
 * What makes folded text unfold, and fold again, on a click on it, or Enter
 * or Space while it has focus: a thinking summary, long folded prose. A
 * click on a link in it opens the link, and the click that ends a
 * drag-select in it leaves it as it is.
 */
const unfolds = (open: boolean, setOpen: (open: boolean) => void) => ({
  role: "button",
  tabIndex: 0,
  "aria-expanded": open,
  onClick: (event: MouseEvent) => {
    if (
      (event.target as Element).closest("a") ||
      selectingIn(event.currentTarget)
    )
      return;
    setOpen(!open);
  },
  onKeyDown: (event: KeyboardEvent) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setOpen(!open);
    }
  },
});
/** Folded text's focus ring: keyboard focus only. */
const UNFOLDS = "focus-visible:ring-ring outline-none focus-visible:ring-1";

/** Shows folded text from its start again once focus leaves it: a link or code past the fold scrolls it as it takes focus. */
const backToStart = ({
  currentTarget: fold,
  relatedTarget: next,
}: FocusEvent) => {
  // While the window is in the background, what had focus keeps it.
  const { activeElement } = fold.getRootNode() as Document | ShadowRoot;
  if (fold.contains(next) || fold.contains(activeElement)) return;
  fold.scrollTop = 0;
  fold.scrollLeft = 0;
};

/**
 * A summary of the agent's thinking: its first two lines, the rest on a
 * click. Only a summary the two lines cut short is a button (measured again
 * when the column's width changes); one that fits is text.
 */
export function Thought({ root }: { root: ProseNode }) {
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || open) return;
    const measure = () => setCut(node.scrollHeight > node.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [open, root]);
  const expandable = cut || open;
  return (
    <div
      ref={ref}
      data-open={open || undefined}
      onBlur={backToStart}
      {...(expandable && unfolds(open, setOpen))}
      className={cn(
        "text-foreground w-full rounded-sm text-start text-[0.92em] italic",
        expandable && UNFOLDS,
        !open && "line-clamp-2",
      )}
    >
      <Prose root={root} />
    </div>
  );
}

export const SMALL_TEXT = "text-foreground/90 text-xs leading-relaxed";

/**
 * Prose at the popover's small size, folded to its first `lines` when long,
 * faded at its clamp. A click on it (or Enter or Space) unfolds it and folds
 * it again, as a thinking summary does. `toggle` false: it only fades out at
 * its clamp (a subagent's prompt, a task's result).
 */
export function Folded({
  node,
  lines = 8,
  toggle = true,
}: {
  node: ProseNode;
  lines?: number;
  toggle?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const long = node.data.lines > lines || node.data.chars > lines * 75;
  const expandable = long && toggle;
  return (
    <div
      onBlur={backToStart}
      // A press on its text keeps focus in it, so the text stays under the pointer.
      {...(long && !toggle && { tabIndex: -1 })}
      {...(expandable && unfolds(open, setOpen))}
      className={cn(
        SMALL_TEXT,
        "w-full text-start",
        expandable && cn("rounded-sm", UNFOLDS),
        long &&
          !open &&
          "overflow-hidden [mask-image:linear-gradient(to_bottom,black_60%,transparent)]",
      )}
      style={long && !open ? { maxHeight: `${lines}lh` } : undefined}
    >
      <Prose root={node} />
    </div>
  );
}

export function Section({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-1.5">
      <h3 className="text-muted-foreground text-xs">{label}</h3>
      {children}
    </section>
  );
}
