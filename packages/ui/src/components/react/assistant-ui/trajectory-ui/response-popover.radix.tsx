"use client";

import { useMemo, type ReactNode, type RefObject } from "react";
import { Popover } from "radix-ui";
import { cn } from "@/lib/utils";

export interface ResponseAnchor {
  getBoundingClientRect: () => DOMRect;
  /** The element it sits in: the popover follows it as its scrolling ancestors scroll. */
  contextElement?: Element | undefined;
}

const RESPONSE_POPOVER =
  "bg-popover text-popover-foreground ring-foreground/10 z-50 flex w-[min(560px,calc(100vw-32px))] flex-col overflow-y-auto overscroll-contain rounded-[10px] shadow-lg ring-1 outline-none";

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
  const virtualRef = useMemo(() => ({ current: anchor }), [anchor]);
  return (
    <Popover.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Popover.Anchor virtualRef={virtualRef} />
      <Popover.Portal>
        <Popover.Content
          aria-label={label}
          data-slot="trajectory-transcript-response"
          side="bottom"
          align="start"
          sideOffset={6}
          collisionPadding={8}
          collisionBoundary={boundary}
          onPointerDownOutside={(event) => {
            const target = event.target;
            if (target instanceof Node && trigger.current?.contains(target)) {
              event.preventDefault();
            }
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            trigger.current?.focus();
          }}
          className={cn(
            RESPONSE_POPOVER,
            "max-h-[min(50vh,var(--radix-popover-content-available-height))]",
          )}
        >
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
