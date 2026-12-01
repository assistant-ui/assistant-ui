"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronRightIcon, XIcon } from "lucide-react";
import { TooltipIconButton } from "@/components/assistant-ui/elements/tooltip-icon-button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type LibrarySidebarCategory = {
  name: string;
  components: readonly { slug: string; title: string }[];
};

export type LibrarySidebarSection = {
  name: string;
  slug: string;
  categories: readonly LibrarySidebarCategory[];
};

function FilterInput({
  value,
  onValueChange,
  onEnter,
}: {
  value: string;
  onValueChange: (value: string) => void;
  onEnter: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="relative mx-0.5 mt-3">
      <Input
        ref={inputRef}
        type="search"
        value={value}
        placeholder="Filter"
        aria-label="Filter"
        onChange={(event) => onValueChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            onEnter();
          }
          if (event.key === "Escape" && value) {
            event.preventDefault();
            event.stopPropagation();
            onValueChange("");
          }
        }}
        className="h-8 px-2.5 pe-7 text-[13px] md:text-[13px] [&::-webkit-search-cancel-button]:appearance-none"
      />
      {value && (
        <TooltipIconButton
          tooltip="Clear filter"
          onClick={() => {
            onValueChange("");
            inputRef.current?.focus();
          }}
          className="absolute end-1 top-1/2 size-5 -translate-y-1/2"
        >
          <XIcon className="size-3.5" />
        </TooltipIconButton>
      )}
    </div>
  );
}

/** A Collapsible whose open state is the caller's; the panel animates its height. */
function Fold({
  open,
  onOpenChange,
  trigger,
  triggerClassName,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: ReactNode;
  triggerClassName: string;
  children: ReactNode;
}) {
  return (
    <Collapsible open={open} onOpenChange={onOpenChange}>
      <CollapsibleTrigger
        className={cn(
          "group/fold hover:text-foreground focus-visible:outline-ring rounded-control flex w-full items-center gap-1 px-2 transition-colors focus-visible:outline-2",
          triggerClassName,
        )}
      >
        {trigger}
        <ChevronRightIcon
          aria-hidden
          className="size-3 shrink-0 transition-transform duration-200 group-data-panel-open/fold:rotate-90 motion-reduce:transition-none"
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 ease-out data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}

const matchesQuery = (
  component: LibrarySidebarCategory["components"][number],
  query: string,
) => `${component.title} ${component.slug}`.toLowerCase().includes(query);

export function LibrarySidebar({
  sections,
}: {
  sections: readonly LibrarySidebarSection[];
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [query, setQuery] = useState("");
  /** Folds the reader opened or closed, by key; the rest keep their default. */
  const [toggled, setToggled] = useState<ReadonlyMap<string, boolean>>(
    new Map(),
  );
  const [, , currentSection = "", current = ""] = pathname.split("/");
  const currentHref = `/library/${currentSection}/${current}`;
  const total = sections.reduce(
    (count, section) =>
      count +
      section.categories.reduce(
        (n, category) => n + category.components.length,
        0,
      ),
    0,
  );

  const scrollerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const scroller = scrollerRef.current;
    const active = scroller?.querySelector<HTMLElement>(
      'a[aria-current="page"]',
    );
    if (!scroller || !active) return;
    const view = scroller.getBoundingClientRect();
    const row = active.getBoundingClientRect();
    if (row.top >= view.top + 96 && row.bottom <= view.bottom - 32) return;
    scroller.scrollTop += row.top - view.top - view.height / 2;
  }, [currentHref]);

  const normalized = query.trim().toLowerCase();
  const shown = sections
    .map((section) => ({
      ...section,
      categories: section.categories
        .map((category) => ({
          ...category,
          components: normalized
            ? category.components.filter((component) =>
                matchesQuery(component, normalized),
              )
            : category.components,
        }))
        .filter((category) => category.components.length > 0),
    }))
    .filter((section) => section.categories.length > 0);
  const matchCount = shown.reduce(
    (count, section) =>
      count +
      section.categories.reduce(
        (n, category) => n + category.components.length,
        0,
      ),
    0,
  );

  // While filtering every fold is open, so no match hides in a closed one.
  const isOpen = (key: string, byDefault: boolean) =>
    normalized !== "" || (toggled.get(key) ?? byDefault);
  const setOpen = (key: string) => (open: boolean) => {
    if (normalized) return;
    setToggled((previous) => new Map(previous).set(key, open));
  };

  return (
    <>
      <label className="mb-6 block lg:hidden">
        <span className="text-muted-foreground text-[13px]">Library</span>
        <select
          value={currentHref}
          onChange={(event) => router.push(event.target.value)}
          className="border-foreground/10 bg-background focus-visible:ring-ring/50 rounded-control mt-1.5 block h-9 w-full border px-2.5 text-sm outline-none focus-visible:ring-1"
        >
          {sections.flatMap((section) =>
            section.categories.map((category) => (
              <optgroup
                key={`${section.slug}/${category.name}`}
                label={
                  section.categories.length > 1
                    ? `${section.name} · ${category.name}`
                    : section.name
                }
              >
                {category.components.map((component) => (
                  <option
                    key={component.slug}
                    value={`/library/${section.slug}/${component.slug}`}
                  >
                    {component.title}
                  </option>
                ))}
              </optgroup>
            )),
          )}
        </select>
      </label>

      <aside className="hidden lg:block">
        <div
          ref={scrollerRef}
          className="bg-background sticky top-12 -mt-8 max-h-[calc(100dvh-3rem)] w-52 [scrollbar-width:none] overflow-y-auto overscroll-contain pt-8 pb-8 [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        >
          <p className="text-muted-foreground flex items-baseline justify-between px-2 text-[13px]">
            Library
            <span className="text-xs tabular-nums">
              {normalized ? `${matchCount} / ${total}` : total}
            </span>
          </p>
          <FilterInput
            value={query}
            onValueChange={setQuery}
            onEnter={() => {
              const section = shown[0];
              const first = section?.categories[0]?.components[0];
              if (section && first)
                router.push(`/library/${section.slug}/${first.slug}`, {
                  scroll: false,
                });
            }}
          />
          {normalized && shown.length === 0 && (
            <p className="text-muted-foreground mt-4 px-2 text-xs">
              Nothing matches.
            </p>
          )}
          <nav aria-label="Library" className="mt-5 flex flex-col gap-1">
            {shown.map((section) => {
              const links = (
                components: LibrarySidebarCategory["components"],
              ) => (
                <div className="flex flex-col gap-0.5 pt-1">
                  {components.map((component) => {
                    const href = `/library/${section.slug}/${component.slug}`;
                    const active = href === currentHref;
                    return (
                      <Link
                        key={component.slug}
                        href={href}
                        scroll={false}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "rounded-control flex h-7 items-center px-2 text-[13px] transition-colors",
                          active
                            ? "bg-foreground/[0.06] text-foreground"
                            : "text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground",
                        )}
                      >
                        <span className="min-w-0 truncate">
                          {component.title}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              );
              return (
                <Fold
                  key={section.slug}
                  open={isOpen(section.slug, section.slug === currentSection)}
                  onOpenChange={setOpen(section.slug)}
                  trigger={section.name}
                  triggerClassName="text-foreground h-7 text-[13px] font-medium"
                >
                  <div className="flex flex-col gap-2 ps-2 pt-0.5 pb-3">
                    {section.categories.length === 1 && section.categories[0]
                      ? links(section.categories[0].components)
                      : section.categories.map((category) => {
                          const key = `${section.slug}/${category.name}`;
                          return (
                            <Fold
                              key={key}
                              open={isOpen(key, true)}
                              onOpenChange={setOpen(key)}
                              trigger={category.name}
                              triggerClassName="text-muted-foreground h-6 text-xs font-medium"
                            >
                              {links(category.components)}
                            </Fold>
                          );
                        })}
                  </div>
                </Fold>
              );
            })}
          </nav>
        </div>
      </aside>
    </>
  );
}
