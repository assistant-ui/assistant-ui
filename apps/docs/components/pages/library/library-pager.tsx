"use client";

import { useState } from "react";
import { Link } from "@farm.js/core/client";
import { useRouter } from "@farm.js/core/navigation";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { floating } from "@/components/assistant-ui/elements/surfaces";
import { FilterInput } from "@/components/pages/elements/filter-input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export type PagerGroup = {
  name: string;
  items: { title: string; href: string }[];
};

const stepClass =
  "grid size-8 place-items-center rounded-[var(--lib-press,9999px)] transition-colors";

const stepLinkClass =
  "text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground";

/** Steps to the item before or after this one in its tab, or jumps to any of them. */
export function LibraryPager({
  groups,
  href,
  label,
}: {
  /** The tab's items, in sidebar order. */
  groups: readonly PagerGroup[];
  /** The page this pager sits on. */
  href: string;
  /** What the tab holds, in lower case: "components". */
  label: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  const items = groups.flatMap((group) => group.items);
  const index = items.findIndex((item) => item.href === href);
  if (index === -1) return null;
  const previous = items[index - 1];
  const next = items[index + 1];

  const normalized = query.trim().toLowerCase();
  const shown = normalized
    ? groups
        .map((group) => ({
          name: group.name,
          items: group.items.filter((item) =>
            item.title.toLowerCase().includes(normalized),
          ),
        }))
        .filter((group) => group.items.length > 0)
    : groups;

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) setQuery("");
  };

  const jumpToFirst = () => {
    const first = shown[0]?.items[0];
    if (!first) return;
    handleOpenChange(false);
    router.push(first.href);
  };

  return (
    <nav
      aria-label={`Browse ${label}`}
      className="flex shrink-0 items-center gap-0.5"
    >
      {previous ? (
        <Link
          href={previous.href}
          aria-label={`Previous: ${previous.title}`}
          className={cn(stepClass, stepLinkClass)}
        >
          <ChevronLeftIcon className="size-3.5" />
        </Link>
      ) : (
        <span aria-hidden className={cn(stepClass, "text-foreground/20")}>
          <ChevronLeftIcon className="size-3.5" />
        </span>
      )}
      <Popover open={open} onOpenChange={handleOpenChange}>
        <PopoverTrigger
          aria-label={`Jump to one of the ${label}`}
          className={cn(
            stepLinkClass,
            "flex h-8 items-center rounded-[var(--lib-press,9999px)] px-2 text-xs tabular-nums transition-colors",
          )}
        >
          {String(index + 1).padStart(2, "0")}
          <span className="text-foreground/30 px-1">/</span>
          {items.length}
        </PopoverTrigger>
        <PopoverContent
          align="end"
          sideOffset={8}
          className={cn(
            floating,
            "w-60 gap-0 rounded-[1.125rem] p-1 shadow-lg ring-0",
          )}
        >
          <FilterInput
            autoFocus
            className="[&_input]:rounded-[var(--lib-press,9999px)] [&_input]:px-3 [&_input]:text-xs md:[&_input]:text-xs"
            value={query}
            onValueChange={setQuery}
            onEnter={jumpToFirst}
            placeholder={`Filter ${label}`}
            aria-label={`Filter ${label}`}
          />
          <div className="mt-1 max-h-80 overflow-y-auto">
            {shown.length === 0 && (
              <p className="text-muted-foreground px-2.5 py-1.5 text-xs">
                Nothing matches.
              </p>
            )}
            {shown.map((group) => (
              <div key={group.name} className="pt-2 first:pt-0">
                <p className="text-muted-foreground flex h-7 items-center px-2.5 text-xs">
                  {group.name}
                </p>
                <div className="flex flex-col">
                  {group.items.map((item) => {
                    const active = item.href === href;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        onClick={() => handleOpenChange(false)}
                        className={cn(
                          "flex h-7 items-center rounded-[var(--lib-press,9999px)] px-2.5 text-xs font-medium transition-colors outline-none select-none",
                          active
                            ? "bg-foreground/[0.06]"
                            : "hover:bg-foreground/[0.06] focus-visible:bg-foreground/[0.06]",
                        )}
                      >
                        <span className="min-w-0 truncate">{item.title}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </PopoverContent>
      </Popover>
      {next ? (
        <Link
          href={next.href}
          aria-label={`Next: ${next.title}`}
          className={cn(stepClass, stepLinkClass)}
        >
          <ChevronRightIcon className="size-3.5" />
        </Link>
      ) : (
        <span aria-hidden className={cn(stepClass, "text-foreground/20")}>
          <ChevronRightIcon className="size-3.5" />
        </span>
      )}
    </nav>
  );
}
