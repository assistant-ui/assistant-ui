"use client";

import { useRef, type ReactNode, type RefObject } from "react";
import { Popover } from "@base-ui/react/popover";
import { cn } from "./content.tsx";

export interface ResponseAnchor {
  getBoundingClientRect: () => DOMRect;
  /** The element it sits in: the popover follows it as its scrolling ancestors scroll. */
  contextElement?: Element | undefined;
}

const RESPONSE_POPOVER =
  "bg-popover text-popover-foreground ring-foreground/10 z-50 flex w-[min(560px,calc(100vw-32px))] flex-col overflow-y-auto overscroll-contain rounded-[10px] shadow-lg ring-1 outline-none";

/** What a popover focuses as it opens: its first control, else itself (a code block's own tab stop is no control). */
const firstControl = (popup: HTMLElement | null) =>
  popup?.querySelector<HTMLElement>(
    'a[href], button:not([disabled]), summary, input:not([disabled]), [tabindex]:not([tabindex="-1"]):not(pre)',
  ) ?? popup;

/**
 * What came back from a call, under what was clicked (over it when there is
 * no room below). Esc or a press outside closes it; a press on `trigger`
 * leaves it to the trigger's own click, and focus goes back to the trigger.
 */
export function ResponsePopover({
  open,
  onClose,
  anchor,
  trigger,
  boundary,
  label,
  children,
}: {
  open: boolean;
  onClose: () => void;
  anchor: ResponseAnchor;
  trigger: RefObject<HTMLElement | null>;
  boundary: Element | null;
  label: string;
  children: ReactNode;
}) {
  const popup = useRef<HTMLDivElement>(null);
  return (
    <Popover.Root
      open={open}
      onOpenChange={(next, details) => {
        if (next) return;
        const target = details.event?.target;
        if (
          details.reason === "outside-press" &&
          target instanceof Node &&
          trigger.current?.contains(target)
        ) {
          return;
        }
        onClose();
      }}
    >
      <Popover.Portal>
        <Popover.Positioner
          anchor={anchor}
          side="bottom"
          align="start"
          sideOffset={6}
          collisionPadding={8}
          collisionBoundary={boundary ?? "clipping-ancestors"}
          className="z-50"
        >
          <Popover.Popup
            ref={popup}
            initialFocus={() => firstControl(popup.current)}
            aria-label={label}
            data-slot="trajectory-transcript-response"
            finalFocus={trigger}
            className={cn(
              RESPONSE_POPOVER,
              "max-h-[min(50vh,var(--available-height))]",
            )}
          >
            {children}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
