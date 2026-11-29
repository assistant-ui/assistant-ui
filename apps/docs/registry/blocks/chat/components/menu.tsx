"use client";

import type { LucideIcon } from "lucide-react";
import { Fragment, useEffect, useRef, type ReactNode } from "react";
import {
  ComposerMenu,
  ComposerMenuItem,
} from "@/components/assistant-ui/elements/composer";

export type MenuItem = {
  label: string;
  icon?: LucideIcon;
  /** Draws a hairline above the item, to start a new group. */
  separated?: boolean;
  disabled?: boolean;
  onSelect: () => void;
};

/**
 * A menu in the Composer element's panel, opening above what it wraps. It
 * focuses the first item, moves with the arrow keys, and closes on Escape or
 * a press outside, giving focus back to whatever opened it.
 */
export function Menu({
  open,
  onOpenChange,
  label,
  items,
  header,
  className,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  label: string;
  items: readonly MenuItem[];
  header?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const opener =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    menuRef.current
      ?.querySelector<HTMLButtonElement>("[role=menuitem]:not(:disabled)")
      ?.focus();
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) onOpenChange(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onOpenChange(false);
      opener?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onOpenChange]);

  return (
    <div ref={rootRef} className="relative">
      {children}
      <ComposerMenu
        ref={menuRef}
        open={open}
        role="menu"
        aria-label={label}
        aria-hidden={!open}
        inert={!open}
        className={className ?? "w-52"}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          event.preventDefault();
          const buttons = [
            ...event.currentTarget.querySelectorAll<HTMLButtonElement>(
              "[role=menuitem]:not(:disabled)",
            ),
          ];
          const index = buttons.indexOf(
            document.activeElement as HTMLButtonElement,
          );
          const step = event.key === "ArrowDown" ? 1 : -1;
          buttons[(index + step + buttons.length) % buttons.length]?.focus();
        }}
      >
        {header}
        {items.map((item) => (
          <Fragment key={item.label}>
            {item.separated && (
              <div
                role="separator"
                className="bg-foreground/[0.06] my-1 h-px"
              />
            )}
            <ComposerMenuItem
              role="menuitem"
              disabled={item.disabled}
              className="focus-visible:bg-foreground/[0.06] outline-none disabled:pointer-events-none disabled:opacity-40"
              onClick={() => {
                onOpenChange(false);
                item.onSelect();
              }}
            >
              {item.icon && (
                <item.icon className="text-muted-foreground size-3.5 shrink-0" />
              )}
              {item.label}
            </ComposerMenuItem>
          </Fragment>
        ))}
      </ComposerMenu>
    </div>
  );
}
