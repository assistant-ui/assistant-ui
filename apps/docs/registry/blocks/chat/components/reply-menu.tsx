"use client";

import { useEffect, useRef, type ReactNode } from "react";
import {
  ComposerMenu,
  ComposerMenuItem,
} from "@/components/assistant-ui/elements/composer";

export type ReplyMenuItem = {
  label: string;
  disabled?: boolean;
  onSelect: () => void;
};

/** The More menu under a reply, in the Composer element's menu panel. */
export function ReplyMenu({
  open,
  onOpenChange,
  items,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: readonly ReplyMenuItem[];
  children: ReactNode;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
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
      rootRef.current
        ?.querySelector<HTMLButtonElement>(
          '[aria-label="More response actions"]',
        )
        ?.focus();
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
        aria-label="More actions"
        aria-hidden={!open}
        inert={!open}
        className="w-52"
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
        {items.map((item) => (
          <ComposerMenuItem
            key={item.label}
            role="menuitem"
            disabled={item.disabled}
            className="focus-visible:bg-foreground/[0.06] outline-none disabled:pointer-events-none disabled:opacity-40"
            onClick={() => {
              onOpenChange(false);
              item.onSelect();
            }}
          >
            {item.label}
          </ComposerMenuItem>
        ))}
      </ComposerMenu>
    </div>
  );
}
