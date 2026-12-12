"use client";

import { useEffect, useRef, useState } from "react";
import { Menu } from "@base-ui/react/menu";
import { Link } from "@farm.js/core/client";
import { usePathname, useRouter } from "@farm.js/core/navigation";
import {
  CheckIcon,
  ChevronRightIcon,
  ListFilterIcon,
  PanelLeftIcon,
  SearchIcon,
  XIcon,
} from "lucide-react";
import { SidebarNav } from "@/components/pages/library/sidebar-nav";
import { MenuPopup, menuItem } from "@/components/pages/library/preview-stage";
import { useSavedItems } from "@/components/pages/library/saved-items";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type SidebarItem = {
  slug: string;
  title: string;
  theme?: string | null;
  installable?: boolean;
};

export type LibrarySidebarCategory = {
  name: string;
  parent?: string;
  components: readonly SidebarItem[];
};

type Install = "any" | "command" | "none";

type Filters = {
  groups: readonly string[];
  themes: readonly string[];
  install: Install;
  saved: boolean;
};

const NO_FILTERS: Filters = {
  groups: [],
  themes: [],
  install: "any",
  saved: false,
};

const toggle = (list: readonly string[], value: string) =>
  list.includes(value)
    ? list.filter((entry) => entry !== value)
    : [...list, value];

const unique = (values: readonly (string | null | undefined)[]) => [
  ...new Set(values.filter((value): value is string => !!value)),
];

function Indicator() {
  return (
    <span className="ms-auto flex w-3.5 ps-3">
      <Menu.CheckboxItemIndicator>
        <CheckIcon className="size-3.5" />
      </Menu.CheckboxItemIndicator>
    </span>
  );
}

function Submenu({
  label,
  count,
  children,
}: {
  label: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <Menu.SubmenuRoot>
      <Menu.SubmenuTrigger
        className={cn(menuItem, "data-popup-open:bg-foreground/[0.06]")}
      >
        {label}
        {count > 0 && (
          <span className="text-muted-foreground tabular-nums">{count}</span>
        )}
        <ChevronRightIcon className="text-muted-foreground ms-auto" />
      </Menu.SubmenuTrigger>
      <MenuPopup side="inline-end" align="start" className="min-w-44">
        {children}
      </MenuPopup>
    </Menu.SubmenuRoot>
  );
}

function FilterMenu({
  groups,
  themes,
  installKinds,
  filters,
  onFiltersChange,
}: {
  groups: readonly string[];
  themes: readonly string[];
  installKinds: boolean;
  filters: Filters;
  onFiltersChange: (filters: Filters) => void;
}) {
  const active =
    filters.groups.length +
    filters.themes.length +
    (filters.install === "any" ? 0 : 1) +
    (filters.saved ? 1 : 0);

  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={active ? `Filters, ${active} on` : "Filters"}
        className={cn(
          "hover:text-foreground data-popup-open:text-foreground focus-visible:ring-ring/50 relative grid shrink-0 place-items-center rounded-[var(--lib-press,9999px)] transition-colors outline-none focus-visible:ring-1",
          "hover:bg-foreground/[0.06] data-popup-open:bg-foreground/[0.06] size-6",
          active ? "text-foreground" : "text-muted-foreground",
        )}
      >
        <ListFilterIcon className="size-3.5" />
        {active > 0 && (
          <span className="bg-foreground absolute end-0 top-0 size-1.5 rounded-full" />
        )}
      </Menu.Trigger>
      <MenuPopup side="bottom" align="end" className="min-w-44">
        {groups.length > 1 && (
          <Submenu label="Group" count={filters.groups.length}>
            {groups.map((group) => (
              <Menu.CheckboxItem
                key={group}
                checked={filters.groups.includes(group)}
                onCheckedChange={() =>
                  onFiltersChange({
                    ...filters,
                    groups: toggle(filters.groups, group),
                  })
                }
                closeOnClick={false}
                className={menuItem}
              >
                {group}
                <Indicator />
              </Menu.CheckboxItem>
            ))}
          </Submenu>
        )}
        {themes.length > 0 && (
          <Submenu label="Section" count={filters.themes.length}>
            {themes.map((theme) => (
              <Menu.CheckboxItem
                key={theme}
                checked={filters.themes.includes(theme)}
                onCheckedChange={() =>
                  onFiltersChange({
                    ...filters,
                    themes: toggle(filters.themes, theme),
                  })
                }
                closeOnClick={false}
                className={menuItem}
              >
                {theme}
                <Indicator />
              </Menu.CheckboxItem>
            ))}
          </Submenu>
        )}
        {installKinds && (
          <Submenu label="Install" count={filters.install === "any" ? 0 : 1}>
            <Menu.RadioGroup
              value={filters.install}
              onValueChange={(install: Install) =>
                onFiltersChange({ ...filters, install })
              }
              className="flex flex-col gap-0.5"
            >
              {(
                [
                  ["any", "Any"],
                  ["command", "Has an install command"],
                  ["none", "No install command"],
                ] as const
              ).map(([value, label]) => (
                <Menu.RadioItem
                  key={value}
                  value={value}
                  closeOnClick={false}
                  className={menuItem}
                >
                  {label}
                  <span className="ms-auto flex w-3.5 ps-3">
                    <Menu.RadioItemIndicator>
                      <CheckIcon className="size-3.5" />
                    </Menu.RadioItemIndicator>
                  </span>
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
          </Submenu>
        )}
        <Menu.CheckboxItem
          checked={filters.saved}
          onCheckedChange={(saved) => onFiltersChange({ ...filters, saved })}
          closeOnClick={false}
          className={menuItem}
        >
          Saved only
          <Indicator />
        </Menu.CheckboxItem>
        <Menu.Separator className="bg-foreground/10 mx-2 my-1 h-px" />
        <Menu.Item
          disabled={active === 0}
          onClick={() => onFiltersChange(NO_FILTERS)}
          className={cn(menuItem, "data-disabled:opacity-50")}
        >
          Clear filters
        </Menu.Item>
      </MenuPopup>
    </Menu.Root>
  );
}

/** The search field, drawn as the elements draw theirs: a filled surface with no border and no ring. */
function FilterInput({
  value,
  onValueChange,
  onEnter,
  children,
}: {
  value: string;
  onValueChange: (value: string) => void;
  onEnter: () => void;
  /** A control drawn at the field's end, after the clear button. */
  children?: React.ReactNode;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="bg-foreground/[0.04] focus-within:bg-foreground/[0.07] dark:bg-foreground/[0.06] dark:focus-within:bg-foreground/[0.09] flex h-8 items-center gap-2 rounded-[var(--lib-field,12px)] ps-2.5 pe-1 transition-colors motion-reduce:transition-none forced-colors:border">
      <SearchIcon
        aria-hidden
        className="text-muted-foreground size-3.5 shrink-0"
      />
      <input
        ref={inputRef}
        type="search"
        value={value}
        placeholder="Search"
        aria-label="Search"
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
        className="text-foreground/85 placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-[13px] outline-none [&::-webkit-search-cancel-button]:appearance-none"
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            onValueChange("");
            inputRef.current?.focus();
          }}
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 grid size-5 shrink-0 place-items-center rounded-[var(--lib-press,9999px)] transition-colors outline-none focus-visible:ring-1"
        >
          <XIcon className="size-3.5" />
        </button>
      )}
      {children}
    </div>
  );
}

export function LibrarySidebar({
  label,
  basePath,
  categories,
}: {
  label: string;
  basePath: string;
  categories: readonly LibrarySidebarCategory[];
}) {
  const href = (slug: string) => `${basePath}/${slug}`;
  const pathname = usePathname();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [openAt, setOpenAt] = useState<string | null>(null);
  const onOverview = pathname === basePath;
  const current = onOverview
    ? ""
    : (pathname.split("/").filter(Boolean).at(-1) ?? "");
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const saved = useSavedItems();
  const savedHrefs = new Set(saved.map((item) => item.href));
  const all = categories.flatMap((category) => category.components);
  const themes = unique(all.map((component) => component.theme));
  const installKinds =
    all.some((component) => component.installable === true) &&
    all.some((component) => component.installable === false);
  const total = categories.reduce(
    (count, category) => count + category.components.length,
    0,
  );

  const scrollerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const scroller = scrollerRef.current;
    const active = scroller?.querySelector<HTMLElement>(
      `a[href="${basePath}/${current}"]`,
    );
    if (!scroller || !active) return;
    const view = scroller.getBoundingClientRect();
    const row = active.getBoundingClientRect();
    if (row.top >= view.top + 96 && row.bottom <= view.bottom - 32) return;
    scroller.scrollTop += row.top - view.top - view.height / 2;
  }, [current, basePath]);

  const normalized = query.trim().toLowerCase();
  const filtering =
    normalized !== "" ||
    filters.groups.length > 0 ||
    filters.themes.length > 0 ||
    filters.install !== "any" ||
    filters.saved;
  const keep = (component: SidebarItem) =>
    `${component.title} ${component.slug}`.toLowerCase().includes(normalized) &&
    (filters.themes.length === 0 ||
      (!!component.theme && filters.themes.includes(component.theme))) &&
    (filters.install === "any" ||
      (filters.install === "command") === (component.installable === true)) &&
    (!filters.saved || savedHrefs.has(href(component.slug)));
  const shown = filtering
    ? categories
        .filter(
          (category) =>
            filters.groups.length === 0 ||
            filters.groups.includes(category.name),
        )
        .map((category) => ({
          ...category,
          components: category.components.filter(keep),
        }))
        .filter((category) => category.components.length > 0)
    : categories;
  const matchCount = shown.reduce(
    (count, category) => count + category.components.length,
    0,
  );

  const currentTitle = all.find(
    (component) => component.slug === current,
  )?.title;
  const head = (
    <>
      <div className="mb-2 flex h-7 items-center gap-2 px-1.5">
        <Link
          href={basePath}
          aria-current={onOverview ? "page" : undefined}
          className="hover:text-foreground/70 text-sm font-medium transition-colors"
        >
          {label}
        </Link>
        <span className="text-muted-foreground text-xs tabular-nums">
          {filtering ? `${matchCount} / ${total}` : total}
        </span>
      </div>
      <FilterInput
        value={query}
        onValueChange={setQuery}
        onEnter={() => {
          const first = shown[0]?.components[0];
          if (first) router.push(href(first.slug), { scroll: false });
        }}
      >
        <FilterMenu
          groups={categories.map((category) => category.name)}
          themes={themes}
          installKinds={installKinds}
          filters={filters}
          onFiltersChange={setFilters}
        />
      </FilterInput>
    </>
  );
  const list = (
    <>
      {filtering && shown.length === 0 && (
        <p className="text-muted-foreground mt-4 px-2 text-xs">
          Nothing matches.
        </p>
      )}
      <SidebarNav
        label={label}
        groups={shown}
        current={current}
        href={href}
        filtering={filtering}
      />
    </>
  );

  return (
    <>
      <Sheet
        open={openAt === pathname}
        onOpenChange={(open) => setOpenAt(open ? pathname : null)}
      >
        <SheetTrigger className="bg-foreground/[0.04] hover:bg-foreground/[0.07] dark:bg-foreground/[0.06] dark:hover:bg-foreground/[0.09] focus-visible:ring-ring/50 mb-6 flex h-9 w-full items-center gap-2 rounded-[var(--lib-field,12px)] px-2.5 text-start text-[13px] transition-colors outline-none focus-visible:ring-1 lg:hidden">
          <PanelLeftIcon
            aria-hidden
            className="text-muted-foreground size-3.5 shrink-0"
          />
          <span className="text-muted-foreground">{label}</span>
          <span className="min-w-0 flex-1 truncate font-medium">
            {currentTitle ?? "All"}
          </span>
          <span className="text-muted-foreground text-xs tabular-nums">
            {total}
          </span>
        </SheetTrigger>
        <SheetContent
          side="left"
          showCloseButton={false}
          className="bg-background w-72 gap-0 data-[side=left]:w-72"
        >
          <SheetTitle className="sr-only">{label}</SheetTitle>
          <div className="px-2.5 pt-3 pb-2">{head}</div>
          <div className="min-h-0 flex-1 [scrollbar-width:none] overflow-y-auto overscroll-contain px-2 pb-6 [&::-webkit-scrollbar]:hidden">
            {list}
          </div>
        </SheetContent>
      </Sheet>

      <aside className="hidden lg:block">
        <div
          ref={scrollerRef}
          className="bg-background sticky top-12 -mt-8 max-h-[calc(100dvh-8.75rem)] w-52 [scrollbar-width:none] overflow-y-auto overscroll-contain pt-8 pb-8 [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        >
          <div className="bg-background sticky -top-8 z-10 -mt-8 px-0.5 pt-8 pb-2">
            {head}
          </div>
          {list}
        </div>
      </aside>
    </>
  );
}
