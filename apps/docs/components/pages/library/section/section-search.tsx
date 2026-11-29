"use client";

import { useEffect, useRef } from "react";
import { ListFilterIcon, SearchIcon, XIcon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export type SortOrder = "default" | "name" | "name-desc";

const SORTS: readonly { value: SortOrder; label: string }[] = [
  { value: "default", label: "Library order" },
  { value: "name", label: "Name, A to Z" },
  { value: "name-desc", label: "Name, Z to A" },
];

const control =
  "border-foreground/10 hover:border-foreground/20 rounded-control h-9 border transition-colors";

/** Whether a key press happened while the reader was typing somewhere. */
const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

export function SearchField({
  value,
  onValueChange,
  label,
}: {
  value: string;
  onValueChange: (value: string) => void;
  label: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const focus = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey) return;
      if (isTyping(event.target)) return;
      event.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, []);

  return (
    <div
      className={cn(
        control,
        "focus-within:border-foreground/30 focus-within:ring-ring/30 flex min-w-0 flex-1 items-center gap-2 px-3 focus-within:ring-2",
      )}
    >
      <SearchIcon
        aria-hidden
        className="text-muted-foreground size-4 shrink-0"
      />
      <input
        ref={inputRef}
        type="text"
        role="searchbox"
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && value) {
            event.preventDefault();
            onValueChange("");
          }
        }}
        placeholder={`Search ${label.toLowerCase()}`}
        aria-label={`Search ${label.toLowerCase()}`}
        autoComplete="off"
        spellCheck={false}
        className="placeholder:text-muted-foreground h-full min-w-0 flex-1 bg-transparent text-sm outline-none"
      />
      {value ? (
        <button
          type="button"
          onClick={() => {
            onValueChange("");
            inputRef.current?.focus();
          }}
          aria-label="Clear search"
          className="text-muted-foreground hover:text-foreground hover:bg-foreground/[0.05] -me-1.5 inline-flex size-6 shrink-0 items-center justify-center rounded-md transition-colors"
        >
          <XIcon aria-hidden className="size-3.5" />
        </button>
      ) : (
        <kbd
          aria-hidden
          className="border-foreground/10 text-muted-foreground hidden h-5 min-w-5 shrink-0 items-center justify-center rounded border px-1 font-mono text-[11px] sm:inline-flex"
        >
          /
        </kbd>
      )}
    </div>
  );
}

export function FilterMenu({
  groups,
  hiddenGroups,
  onToggleGroup,
  liveOnly,
  onLiveOnlyChange,
  sort,
  onSortChange,
  onReset,
}: {
  groups: readonly { slug: string; name: string; count: number }[];
  hiddenGroups: ReadonlySet<string>;
  onToggleGroup: (slug: string, shown: boolean) => void;
  /** Null when every item, or none, has a live preview. */
  liveOnly: boolean | null;
  onLiveOnlyChange: (value: boolean) => void;
  sort: SortOrder;
  onSortChange: (value: SortOrder) => void;
  onReset: () => void;
}) {
  const active =
    hiddenGroups.size > 0 || liveOnly === true || sort !== "default";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={
          active ? "Filter and sort, some applied" : "Filter and sort"
        }
        className={cn(
          control,
          "text-muted-foreground hover:text-foreground data-popup-open:text-foreground data-popup-open:border-foreground/20 focus-visible:ring-ring/30 relative inline-flex w-9 shrink-0 items-center justify-center outline-none focus-visible:ring-2",
          active && "text-foreground",
        )}
      >
        <ListFilterIcon aria-hidden className="size-4" />
        {active && (
          <span
            aria-hidden
            className="bg-foreground absolute end-1.5 top-1.5 size-1.5 rounded-full"
          />
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Sort</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={sort}
            onValueChange={(value) => onSortChange(value as SortOrder)}
          >
            {SORTS.map((entry) => (
              <DropdownMenuRadioItem
                key={entry.value}
                value={entry.value}
                closeOnClick={false}
              >
                {entry.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        {groups.length > 1 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>Groups</DropdownMenuLabel>
              {groups.map((group) => (
                <DropdownMenuCheckboxItem
                  key={group.slug}
                  checked={!hiddenGroups.has(group.slug)}
                  onCheckedChange={(checked) =>
                    onToggleGroup(group.slug, checked)
                  }
                  closeOnClick={false}
                >
                  <span className="flex-1">{group.name}</span>
                  <span className="text-muted-foreground text-xs tabular-nums">
                    {group.count}
                  </span>
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuGroup>
          </>
        )}
        {liveOnly !== null && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>Show</DropdownMenuLabel>
              <DropdownMenuCheckboxItem
                checked={liveOnly}
                onCheckedChange={onLiveOnlyChange}
                closeOnClick={false}
              >
                Only with a preview
              </DropdownMenuCheckboxItem>
            </DropdownMenuGroup>
          </>
        )}
        {active && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onReset}>Reset filters</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
