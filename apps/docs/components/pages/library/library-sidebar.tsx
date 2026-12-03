"use client";

import { useEffect, useRef, useState } from "react";
import { Menu } from "@base-ui/react/menu";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CheckIcon,
  ChevronRightIcon,
  ListFilterIcon,
  XIcon,
} from "lucide-react";
import { MenuPopup, menuItem } from "@/components/pages/library/preview-stage";
import { useSavedItems } from "@/components/pages/library/saved-items";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type SidebarItem = {
  slug: string;
  title: string;
  theme?: string | null;
  installable?: boolean;
};

export type LibrarySidebarCategory = {
  name: string;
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
          "border-input hover:text-foreground data-popup-open:text-foreground focus-visible:ring-ring/50 rounded-control relative grid size-8 shrink-0 place-items-center border transition-colors outline-none focus-visible:ring-1",
          active ? "text-foreground" : "text-muted-foreground",
        )}
      >
        <ListFilterIcon className="size-3.5" />
        {active > 0 && (
          <span className="bg-foreground text-background absolute -end-1 -top-1 grid size-3.5 place-items-center rounded-full text-[9px] font-medium tabular-nums">
            {active}
          </span>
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
    <div className="relative min-w-0 flex-1">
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
        <button
          type="button"
          aria-label="Clear filter"
          onClick={() => {
            onValueChange("");
            inputRef.current?.focus();
          }}
          className="text-muted-foreground hover:text-foreground absolute end-1.5 top-1/2 grid size-5 -translate-y-1/2 place-items-center rounded-sm transition-colors"
        >
          <XIcon className="size-3.5" />
        </button>
      )}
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
          name: category.name,
          components: category.components.filter(keep),
        }))
        .filter((category) => category.components.length > 0)
    : categories;
  const matchCount = shown.reduce(
    (count, category) => count + category.components.length,
    0,
  );

  return (
    <>
      <label className="mb-6 block lg:hidden">
        <span className="text-muted-foreground text-[13px]">{label}</span>
        <select
          value={current}
          onChange={(event) =>
            router.push(
              event.target.value ? href(event.target.value) : basePath,
            )
          }
          className="border-foreground/10 bg-background focus-visible:ring-ring/50 rounded-control mt-1.5 block h-9 w-full border px-2.5 text-sm outline-none focus-visible:ring-1"
        >
          <option value="">All {label.toLowerCase()}</option>
          {categories.map((category) => (
            <optgroup key={category.name} label={category.name}>
              {category.components.map((component) => (
                <option key={component.slug} value={component.slug}>
                  {component.title}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </label>

      <aside className="hidden lg:block">
        <div
          ref={scrollerRef}
          className="bg-background sticky top-12 -mt-8 max-h-[calc(100dvh-8.75rem)] w-52 [scrollbar-width:none] overflow-y-auto overscroll-contain pt-8 pb-8 [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        >
          <Link
            href={basePath}
            aria-current={onOverview ? "page" : undefined}
            className={cn(
              "rounded-control flex h-7 items-center justify-between px-2 text-[13px] transition-colors",
              onOverview
                ? "bg-foreground/[0.06] text-foreground"
                : "text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground",
            )}
          >
            {label}
            <span className="text-xs tabular-nums">
              {filtering ? `${matchCount} / ${total}` : total}
            </span>
          </Link>
          <div className="mx-0.5 mt-2 flex items-center gap-1.5">
            <FilterInput
              value={query}
              onValueChange={setQuery}
              onEnter={() => {
                const first = shown[0]?.components[0];
                if (first) router.push(href(first.slug), { scroll: false });
              }}
            />
            <FilterMenu
              groups={categories.map((category) => category.name)}
              themes={themes}
              installKinds={installKinds}
              filters={filters}
              onFiltersChange={setFilters}
            />
          </div>
          {filtering && shown.length === 0 && (
            <p className="text-muted-foreground mt-4 px-2 text-xs">
              Nothing matches.
            </p>
          )}
          <nav aria-label={label} className="mt-5 flex flex-col gap-5">
            {shown.map((category) => (
              <div key={category.name} className="flex flex-col gap-1">
                <p className="text-muted-foreground px-2 text-xs font-medium">
                  {category.name}
                </p>
                <div className="flex flex-col gap-0.5">
                  {category.components.map((component) => {
                    const active = component.slug === current;
                    return (
                      <Link
                        key={component.slug}
                        href={href(component.slug)}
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
              </div>
            ))}
          </nav>
        </div>
      </aside>
    </>
  );
}
