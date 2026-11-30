"use client";

import { Fragment, useEffect, useId, useRef, type ReactNode } from "react";
import {
  ComposerMenu,
  ComposerMenuItem,
} from "@/components/assistant-ui/elements/composer";
import { cn } from "@/lib/utils";

export interface MenuItem {
  label: string;
  icon?: ReactNode;
  detail?: string;
  /** Draws a rule above the item, to set it apart from the ones before. */
  separated?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

/**
 * A small menu drawn with the Composer element's menu panel. It focuses the
 * first item, moves with the arrow keys, and closes on Escape (giving focus
 * back to the trigger) or on a press outside.
 */
export function Menu({
  open,
  onOpenChange,
  items,
  label,
  side = "top",
  align = "start",
  children,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: readonly MenuItem[];
  label: string;
  side?: "top" | "bottom";
  align?: "start" | "end";
  /** The trigger. It gets `aria-controls` from the wrapper's `data-menu-id`. */
  children: (props: {
    "aria-haspopup": "menu";
    "aria-expanded": boolean;
    "aria-controls": string;
  }) => ReactNode;
  className?: string;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    panel.current
      ?.querySelector<HTMLButtonElement>("button:not(:disabled)")
      ?.focus();
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) onOpenChange(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open, onOpenChange]);

  const close = () => {
    onOpenChange(false);
    root.current
      ?.querySelector<HTMLElement>(`[aria-controls="${CSS.escape(id)}"]`)
      ?.focus();
  };

  return (
    <div
      ref={root}
      className="relative"
      onKeyDown={(event) => {
        if (!open) return;
        if (event.key === "Escape") {
          event.stopPropagation();
          close();
          return;
        }
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        const buttons = [
          ...(panel.current?.querySelectorAll<HTMLButtonElement>(
            "button:not(:disabled)",
          ) ?? []),
        ];
        const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
        const next =
          event.key === "ArrowDown"
            ? (at + 1) % buttons.length
            : (at - 1 + buttons.length) % buttons.length;
        buttons[next]?.focus();
      }}
    >
      {children({
        "aria-haspopup": "menu",
        "aria-expanded": open,
        "aria-controls": id,
      })}
      <ComposerMenu
        ref={panel}
        id={id}
        open={open}
        align={align}
        role="menu"
        aria-label={label}
        aria-hidden={!open}
        inert={!open}
        className={cn(
          "w-56",
          side === "bottom" && "top-full bottom-auto mt-2 mb-0 origin-top",
          className,
        )}
      >
        {items.map((item) => (
          <Fragment key={item.label}>
            {item.separated && (
              <span
                role="separator"
                className="bg-foreground/[0.06] mx-2 my-1 h-px"
              />
            )}
            <ComposerMenuItem
              role="menuitem"
              disabled={item.disabled}
              className="focus-visible:bg-foreground/[0.06] outline-none disabled:pointer-events-none disabled:opacity-40"
              onClick={() => {
                close();
                item.onSelect();
              }}
            >
              {item.icon && (
                <span className="text-muted-foreground [&_svg]:size-3.5">
                  {item.icon}
                </span>
              )}
              <span className="flex-1 text-start">{item.label}</span>
              {item.detail && (
                <span className="text-muted-foreground text-xs">
                  {item.detail}
                </span>
              )}
            </ComposerMenuItem>
          </Fragment>
        ))}
      </ComposerMenu>
    </div>
  );
}
