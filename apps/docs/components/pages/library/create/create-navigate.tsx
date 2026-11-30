"use client";

import {
  type KeyboardEvent,
  type RefObject,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { CheckIcon } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { SearchField } from "@/components/pages/library/section/section-search";
import { cn } from "@/lib/utils";
import { type CreateItem, PREVIEW_ITEM } from "./create-types";

type NavigateGroup = { name: string; items: CreateItem[] };

function groupItems(items: readonly CreateItem[], query: string) {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  const groups: NavigateGroup[] = [];
  for (const item of items) {
    const haystack = `${item.title} ${item.name}`.toLowerCase();
    if (!tokens.every((token) => haystack.includes(token))) continue;
    const name = item.id === PREVIEW_ITEM.id ? "" : item.group;
    const last = groups.at(-1);
    if (last && last.name === name) last.items.push(item);
    else groups.push({ name, items: [item] });
  }
  return groups;
}

export function CreateNavigate({
  open,
  onOpenChange,
  items,
  current,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: readonly CreateItem[];
  current: CreateItem;
  onSelect: (id: string) => void;
}) {
  const fieldRef = useRef<HTMLDivElement>(null);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        initialFocus={() => fieldRef.current?.querySelector("input") ?? true}
        className="flex max-h-[min(36rem,calc(100dvh-2rem))] flex-col gap-3 sm:max-w-lg"
      >
        <DialogTitle>Navigate</DialogTitle>
        <DialogDescription className="sr-only">
          Search the items to preview. Use the arrow keys to move and Enter to
          open one.
        </DialogDescription>
        <NavigateList
          fieldRef={fieldRef}
          items={items}
          current={current}
          onSelect={(id) => {
            onSelect(id);
            onOpenChange(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function NavigateList({
  fieldRef,
  items,
  current,
  onSelect,
}: {
  fieldRef: RefObject<HTMLDivElement | null>;
  items: readonly CreateItem[];
  current: CreateItem;
  onSelect: (id: string) => void;
}) {
  const baseId = useId();
  const listId = `${baseId}-list`;
  const optionId = (id: string) => `${baseId}-option-${id}`;
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<string | null>(current.id);

  const groups = useMemo(() => groupItems(items, query.trim()), [items, query]);
  const flat = useMemo(() => groups.flatMap((group) => group.items), [groups]);
  const active =
    flat.find((item) => item.id === chosen)?.id ?? flat[0]?.id ?? null;
  const activeOptionId = active === null ? null : optionId(active);

  // SearchField takes no input props, so the combobox wiring is set on its input here.
  useEffect(() => {
    const input = fieldRef.current?.querySelector("input");
    if (!input) return;
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-expanded", "true");
    input.setAttribute("aria-controls", listId);
    input.setAttribute("aria-autocomplete", "list");
    if (activeOptionId) {
      input.setAttribute("aria-activedescendant", activeOptionId);
      document
        .getElementById(activeOptionId)
        ?.scrollIntoView({ block: "nearest" });
    } else {
      input.removeAttribute("aria-activedescendant");
    }
  }, [fieldRef, listId, activeOptionId]);

  const move = (step: number) => {
    if (flat.length === 0) return;
    const index = flat.findIndex((item) => item.id === active);
    const next = flat[(index + step + flat.length) % flat.length];
    if (next) setChosen(next.id);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      move(event.key === "ArrowDown" ? 1 : -1);
    } else if (event.key === "Enter" && active !== null) {
      event.preventDefault();
      onSelect(active);
    }
  };

  return (
    <>
      <div ref={fieldRef} onKeyDown={onKeyDown} className="flex">
        <SearchField
          value={query}
          onValueChange={(value) => {
            setQuery(value);
            setChosen(null);
          }}
          label="Items"
        />
      </div>
      <div
        id={listId}
        role="listbox"
        aria-label="Items"
        className="-mx-2 min-h-0 flex-1 overflow-y-auto px-2"
      >
        {groups.map((group) => (
          <NavigateGroupList
            key={group.name || "preview"}
            group={group}
            optionId={optionId}
            active={active}
            current={current.id}
            onActive={setChosen}
            onSelect={onSelect}
          />
        ))}
      </div>
      <p role="status" className="text-muted-foreground text-[13px]">
        {flat.length === 0
          ? `Nothing matches “${query.trim()}”.`
          : `${flat.length} ${flat.length === 1 ? "item" : "items"}`}
      </p>
    </>
  );
}

function NavigateGroupList({
  group,
  optionId,
  active,
  current,
  onActive,
  onSelect,
}: {
  group: NavigateGroup;
  optionId: (id: string) => string;
  active: string | null;
  current: string;
  onActive: (id: string) => void;
  onSelect: (id: string) => void;
}) {
  const headingId = useId();
  const options = group.items.map((item) => (
    <div
      key={item.id}
      id={optionId(item.id)}
      role="option"
      aria-selected={item.id === active}
      onPointerMove={() => {
        if (item.id !== active) onActive(item.id);
      }}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => onSelect(item.id)}
      className={cn(
        "text-foreground flex h-8 cursor-default items-center gap-2 rounded-md px-2 text-[13px]",
        item.id === active && "bg-foreground/[0.06]",
      )}
    >
      <span className="min-w-0 flex-1 truncate">{item.title}</span>
      {item.id !== PREVIEW_ITEM.id && (
        <span className="text-muted-foreground max-w-[45%] truncate font-mono text-[11px]">
          {item.name}
        </span>
      )}
      {item.id === current ? (
        <>
          <CheckIcon aria-hidden className="size-3.5 shrink-0" />
          <span className="sr-only">, shown now</span>
        </>
      ) : (
        <span aria-hidden className="size-3.5 shrink-0" />
      )}
    </div>
  ));

  if (!group.name) return options;

  return (
    <div role="group" aria-labelledby={headingId}>
      <div
        id={headingId}
        className="text-muted-foreground px-2 pt-3 pb-1 text-xs leading-4"
      >
        {group.name}
      </div>
      {options}
    </div>
  );
}
