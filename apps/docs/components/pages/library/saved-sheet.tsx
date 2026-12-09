"use client";

import Link from "next/link";
import { BookmarkIcon, XIcon } from "lucide-react";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import { kindOf } from "@/components/pages/library/related-list";
import {
  toggleSavedItem,
  useSavedItems,
} from "@/components/pages/library/saved-items";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

export function SavedSheet() {
  const items = useSavedItems();

  return (
    <Sheet>
      <SheetTrigger
        render={
          <TooltipIconButton
            tooltip={items.length > 0 ? `Saved, ${items.length}` : "Saved"}
            side="bottom"
            className="text-muted-foreground hover:text-foreground relative size-7 rounded-[var(--lib-press,9999px)]"
          />
        }
      >
        <BookmarkIcon />
        {items.length > 0 && (
          <span
            aria-hidden
            className="bg-foreground text-background absolute -end-1 -top-1 grid h-3.5 min-w-3.5 place-items-center rounded-full px-1 text-[10px] leading-none font-medium tabular-nums"
          >
            {items.length}
          </span>
        )}
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Saved</SheetTitle>
          <SheetDescription>Items you saved in this browser.</SheetDescription>
        </SheetHeader>
        {items.length === 0 ? (
          <p className="text-muted-foreground px-4 text-sm">
            Nothing saved yet. Use the bookmark button on an item's page.
          </p>
        ) : (
          <ul className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-2 pb-4">
            {items.map((item) => (
              <li
                key={item.href}
                className="hover:bg-foreground/[0.06] flex items-center gap-1 rounded-[var(--lib-field,12px)] pe-1"
              >
                <SheetClose
                  nativeButton={false}
                  render={<Link href={item.href} />}
                  className="flex min-w-0 flex-1 flex-col px-2 py-1.5 outline-none"
                >
                  <span className="truncate text-sm font-medium">
                    {item.title}
                  </span>
                  <span className="text-muted-foreground text-xs">
                    {kindOf(item.href)}
                  </span>
                </SheetClose>
                <TooltipIconButton
                  tooltip="Remove"
                  aria-label={`Remove ${item.title}`}
                  side="left"
                  onClick={() => toggleSavedItem(item)}
                >
                  <XIcon />
                </TooltipIconButton>
              </li>
            ))}
          </ul>
        )}
      </SheetContent>
    </Sheet>
  );
}
