"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Menu } from "@base-ui/react/menu";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowUpDownIcon,
  CheckIcon,
  ChevronRightIcon,
  ListFilterIcon,
  PanelLeftIcon,
  SearchIcon,
  XIcon,
} from "lucide-react";
import { SidebarNav } from "@/components/pages/library/sidebar-nav";
import {
  ChoiceTabs,
  MenuPopup,
  menuItem,
} from "@/components/pages/library/preview-stage";
import { useSavedItems } from "@/components/pages/library/saved-items";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export type SidebarCheck = { group: string; label: string; pass: boolean };

export type SidebarItem = {
  slug: string;
  title: string;
  theme?: string | null;
  installable?: boolean;
  /** The kinds of demo it shows, such as Variants, States, Looks and Wired. */
  demoKinds?: readonly string[];
  /** The platforms it ships on, such as Web and React Native. */
  platforms?: readonly string[];
  /** The builds it installs as, such as Runtime and Standalone. */
  buildKinds?: readonly string[];
  /** Whether other items are built with it. */
  usedIn?: boolean;
  /** Each check of its files, or null when nothing checks them. */
  checkResults?: readonly SidebarCheck[] | null;
  /** When its source last changed, as an ISO time, or null when the history cannot say. */
  updatedAt?: string | null;
};

export type LibrarySidebarCategory = {
  name: string;
  parent?: string;
  components: readonly SidebarItem[];
};

type Install = "any" | "command" | "none";
type ChecksStatus = "any" | "pass" | "fail" | "none";

export type Sort =
  | "category"
  | "name"
  | "name-desc"
  | "updated"
  | "updated-oldest"
  | "checks"
  | "checks-fewest";

const SORTS: readonly (readonly [Sort, string])[] = [
  ["category", "Category"],
  ["name", "Name, A to Z"],
  ["name-desc", "Name, Z to A"],
  ["updated", "Recently updated"],
  ["updated-oldest", "Least recently updated"],
  ["checks", "Most checks passing"],
  ["checks-fewest", "Fewest checks passing"],
];

type Filters = {
  groups: readonly string[];
  themes: readonly string[];
  install: Install;
  checks: ChecksStatus;
  passes: readonly string[];
  fails: readonly string[];
  demoKinds: readonly string[];
  platforms: readonly string[];
  builds: readonly string[];
  usedIn: boolean;
  saved: boolean;
};

const NO_FILTERS: Filters = {
  groups: [],
  themes: [],
  install: "any",
  checks: "any",
  passes: [],
  fails: [],
  demoKinds: [],
  platforms: [],
  builds: [],
  usedIn: false,
  saved: false,
};

const activeCount = (filters: Filters) =>
  filters.groups.length +
  filters.themes.length +
  filters.passes.length +
  filters.fails.length +
  filters.demoKinds.length +
  filters.platforms.length +
  filters.builds.length +
  (filters.install === "any" ? 0 : 1) +
  (filters.checks === "any" ? 0 : 1) +
  (filters.usedIn ? 1 : 0) +
  (filters.saved ? 1 : 0);

const checkId = (check: { group: string; label: string }) =>
  `${check.group}: ${check.label}`;

const checksOf = (item: SidebarItem): Exclude<ChecksStatus, "any"> =>
  !item.checkResults
    ? "none"
    : item.checkResults.every((check) => check.pass)
      ? "pass"
      : "fail";

const hasCheck = (item: SidebarItem, id: string, pass: boolean) =>
  item.checkResults?.some(
    (check) => checkId(check) === id && check.pass === pass,
  ) === true;

/** The share of an item's checks that pass, or -1 when nothing checks it, so unchecked items sort last. */
const passRate = (item: SidebarItem) =>
  item.checkResults && item.checkResults.length > 0
    ? item.checkResults.filter((check) => check.pass).length /
      item.checkResults.length
    : -1;

const SORTERS: Record<
  Exclude<Sort, "category">,
  (a: SidebarItem, b: SidebarItem) => number
> = {
  name: (a, b) => a.title.localeCompare(b.title),
  "name-desc": (a, b) => b.title.localeCompare(a.title),
  updated: (a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""),
  "updated-oldest": (a, b) =>
    (a.updatedAt ?? "\uffff").localeCompare(b.updatedAt ?? "\uffff"),
  checks: (a, b) => passRate(b) - passRate(a),
  "checks-fewest": (a, b) =>
    (passRate(a) < 0 ? 2 : passRate(a)) - (passRate(b) < 0 ? 2 : passRate(b)),
};

type LibrarySearch = {
  sort: Sort;
  setSort: (sort: Sort) => void;
  /** The top-level group shown alone, or null for all of them. */
  top: string | null;
  setTop: (top: string | null) => void;
  query: string;
  setQuery: (query: string) => void;
  filters: Filters;
  setFilters: (filters: Filters) => void;
};

const LibrarySearchContext = createContext<LibrarySearch | null>(null);

/** Holds one section's search and filters, so its page and its sidebar narrow the same items. */
export function LibrarySearchProvider({ children }: { children: ReactNode }) {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [top, setTop] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>("category");
  return (
    <LibrarySearchContext.Provider
      value={{
        sort,
        setSort,
        top,
        setTop,
        query,
        setQuery,
        filters,
        setFilters,
      }}
    >
      {children}
    </LibrarySearchContext.Provider>
  );
}

function useLibrarySearch() {
  const search = useContext(LibrarySearchContext);
  if (!search) throw new Error("Wrap the section in LibrarySearchProvider");
  return search;
}

/** The categories left once the section's search and filters apply, keeping each item's own fields. */
export function useLibraryMatches<
  Item extends SidebarItem,
  Category extends {
    name: string;
    parent?: string;
    components: readonly Item[];
  },
>(categories: readonly Category[], href: (slug: string) => string) {
  const { sort, top, query, filters } = useLibrarySearch();
  const saved = useSavedItems();
  const savedHrefs = new Set(saved.map((item) => item.href));
  const normalized = query.trim().toLowerCase();
  const filtering =
    normalized !== "" || activeCount(filters) > 0 || top !== null;
  const keep = (component: Item) =>
    `${component.title} ${component.slug}`.toLowerCase().includes(normalized) &&
    (filters.themes.length === 0 ||
      (!!component.theme && filters.themes.includes(component.theme))) &&
    (filters.install === "any" ||
      (filters.install === "command") === (component.installable === true)) &&
    (filters.checks === "any" || checksOf(component) === filters.checks) &&
    filters.passes.every((id) => hasCheck(component, id, true)) &&
    filters.fails.every((id) => hasCheck(component, id, false)) &&
    filters.demoKinds.every((kind) => component.demoKinds?.includes(kind)) &&
    filters.platforms.every((platform) =>
      component.platforms?.includes(platform),
    ) &&
    filters.builds.every((build) => component.buildKinds?.includes(build)) &&
    (!filters.usedIn || component.usedIn === true) &&
    (!filters.saved || savedHrefs.has(href(component.slug)));
  const narrowed: readonly Category[] = filtering
    ? categories
        .filter(
          (category) =>
            (top === null ||
              topOf(category) === top ||
              category.name === top) &&
            (filters.groups.length === 0 ||
              filters.groups.includes(category.name)),
        )
        .map((category) => ({
          ...category,
          components: category.components.filter(keep),
        }))
        .filter((category) => category.components.length > 0)
    : categories;
  const first = narrowed[0];
  const sorted = sort !== "category" && first !== undefined;
  const shown: readonly Category[] = sorted
    ? [
        {
          ...first,
          name: SORTS.find(([key]) => key === sort)![1],
          components: narrowed
            .flatMap((category) => category.components)
            .sort(SORTERS[sort]),
        },
      ]
    : narrowed;
  const count = (list: readonly Category[]) =>
    list.reduce((sum, category) => sum + category.components.length, 0);
  return {
    shown,
    /** Whether one sorted list replaces the groups, so no group heading applies. */
    sorted,
    filtering,
    matchCount: count(shown),
    total: count(categories),
  };
}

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

function CheckList({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly string[];
  value: readonly string[];
  onChange: (value: readonly string[]) => void;
}) {
  return (
    <Submenu label={label} count={value.length}>
      {options.map((option) => (
        <Menu.CheckboxItem
          key={option}
          checked={value.includes(option)}
          onCheckedChange={() => onChange(toggle(value, option))}
          closeOnClick={false}
          className={menuItem}
        >
          {option}
          <Indicator />
        </Menu.CheckboxItem>
      ))}
    </Submenu>
  );
}

/** Each check an item can pass or fail, listed under its check group. */
function ChecksList({
  label,
  checks,
  value,
  onChange,
}: {
  label: string;
  checks: readonly { group: string; label: string }[];
  value: readonly string[];
  onChange: (value: readonly string[]) => void;
}) {
  const groups = unique(checks.map((check) => check.group));
  return (
    <Submenu label={label} count={value.length}>
      {groups.map((group, index) => (
        <Menu.Group key={group}>
          {index > 0 && (
            <Menu.Separator className="bg-foreground/10 mx-2 my-1 h-px" />
          )}
          <Menu.GroupLabel className="text-muted-foreground px-2 pt-1.5 pb-1 text-xs">
            {group}
          </Menu.GroupLabel>
          {checks
            .filter((check) => check.group === group)
            .map((check) => {
              const id = checkId(check);
              return (
                <Menu.CheckboxItem
                  key={id}
                  checked={value.includes(id)}
                  onCheckedChange={() => onChange(toggle(value, id))}
                  closeOnClick={false}
                  className={menuItem}
                >
                  {check.label}
                  <Indicator />
                </Menu.CheckboxItem>
              );
            })}
        </Menu.Group>
      ))}
    </Submenu>
  );
}

function RadioList<Value extends string>({
  label,
  options,
  value,
  onChange,
  children,
}: {
  label: string;
  options: readonly (readonly [Value, string])[];
  value: Value;
  onChange: (value: Value) => void;
  /** Items drawn after the choices, such as a narrower pick. */
  children?: ReactNode;
}) {
  return (
    <Submenu label={label} count={value === "any" ? 0 : 1}>
      <Menu.RadioGroup
        value={value}
        onValueChange={(next: Value) => onChange(next)}
        className="flex flex-col gap-0.5"
      >
        {options.map(([option, text]) => (
          <Menu.RadioItem
            key={option}
            value={option}
            closeOnClick={false}
            className={menuItem}
          >
            {text}
            <span className="ms-auto flex w-3.5 ps-3">
              <Menu.RadioItemIndicator>
                <CheckIcon className="size-3.5" />
              </Menu.RadioItemIndicator>
            </span>
          </Menu.RadioItem>
        ))}
      </Menu.RadioGroup>
      {children}
    </Submenu>
  );
}

const varies = <Value,>(
  items: readonly SidebarItem[],
  read: (item: SidebarItem) => Value,
) => new Set(items.map(read)).size > 1;

const menuButton =
  "hover:text-foreground data-popup-open:text-foreground focus-visible:ring-ring/50 hover:bg-foreground/[0.06] data-popup-open:bg-foreground/[0.06] relative grid size-6 shrink-0 place-items-center rounded-[var(--lib-press,9999px)] transition-colors outline-none focus-visible:ring-1";

function SortMenu({
  sort,
  onSortChange,
}: {
  sort: Sort;
  onSortChange: (sort: Sort) => void;
}) {
  const label = SORTS.find(([key]) => key === sort)![1];
  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={`Sort, ${label}`}
        className={cn(
          menuButton,
          sort === "category" ? "text-muted-foreground" : "text-foreground",
        )}
      >
        <ArrowUpDownIcon className="size-3.5" />
      </Menu.Trigger>
      <MenuPopup side="bottom" align="end" className="min-w-48">
        <Menu.RadioGroup
          value={sort}
          onValueChange={(next: Sort) => onSortChange(next)}
          className="flex flex-col gap-0.5"
        >
          {SORTS.map(([key, text]) => (
            <Menu.RadioItem key={key} value={key} className={menuItem}>
              {text}
              <span className="ms-auto flex w-3.5 ps-3">
                <Menu.RadioItemIndicator>
                  <CheckIcon className="size-3.5" />
                </Menu.RadioItemIndicator>
              </span>
            </Menu.RadioItem>
          ))}
        </Menu.RadioGroup>
      </MenuPopup>
    </Menu.Root>
  );
}

function FilterMenu({
  groups,
  items,
  filters,
  onFiltersChange,
}: {
  groups: readonly string[];
  items: readonly SidebarItem[];
  filters: Filters;
  onFiltersChange: (filters: Filters) => void;
}) {
  const active = activeCount(filters);
  const set = (patch: Partial<Filters>) =>
    onFiltersChange({ ...filters, ...patch });
  const themes = unique(items.map((item) => item.theme));
  const allChecks = [
    ...new Map(
      items
        .flatMap((item) => item.checkResults ?? [])
        .map((check) => [checkId(check), check] as const),
    ).values(),
  ];
  const demoKinds = unique(items.flatMap((item) => item.demoKinds ?? []));
  const builds = unique(items.flatMap((item) => item.buildKinds ?? []));
  const platforms = unique(items.flatMap((item) => item.platforms ?? []));

  return (
    <Menu.Root>
      <Menu.Trigger
        aria-label={active ? `Filters, ${active} on` : "Filters"}
        className={cn(
          menuButton,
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
          <CheckList
            label="Group"
            options={groups}
            value={filters.groups}
            onChange={(value) => set({ groups: value })}
          />
        )}
        {themes.length > 0 && (
          <CheckList
            label="Section"
            options={themes}
            value={filters.themes}
            onChange={(value) => set({ themes: value })}
          />
        )}
        {varies(items, checksOf) && (
          <RadioList
            label="Checks"
            options={[
              ["any", "Any"],
              ["pass", "All pass"],
              ["fail", "Some fail"],
              ["none", "No checks"],
            ]}
            value={filters.checks}
            onChange={(checks) => set({ checks })}
          />
        )}
        {allChecks.length > 0 && (
          <ChecksList
            label="Passes"
            checks={allChecks}
            value={filters.passes}
            onChange={(value) => set({ passes: value })}
          />
        )}
        {allChecks.length > 0 && (
          <ChecksList
            label="Fails"
            checks={allChecks}
            value={filters.fails}
            onChange={(value) => set({ fails: value })}
          />
        )}
        {demoKinds.length > 1 && (
          <CheckList
            label="Demos"
            options={demoKinds}
            value={filters.demoKinds}
            onChange={(value) => set({ demoKinds: value })}
          />
        )}
        {platforms.length > 1 && (
          <CheckList
            label="Platforms"
            options={platforms}
            value={filters.platforms}
            onChange={(value) => set({ platforms: value })}
          />
        )}
        {builds.length > 0 && (
          <CheckList
            label="Builds"
            options={builds}
            value={filters.builds}
            onChange={(value) => set({ builds: value })}
          />
        )}
        {varies(items, (item) => item.installable === true) && (
          <RadioList
            label="Install"
            options={[
              ["any", "Any"],
              ["command", "Has an install command"],
              ["none", "No install command"],
            ]}
            value={filters.install}
            onChange={(install) => set({ install })}
          />
        )}
        {varies(items, (item) => item.usedIn === true) && (
          <Menu.CheckboxItem
            checked={filters.usedIn}
            onCheckedChange={(usedIn) => set({ usedIn })}
            closeOnClick={false}
            className={menuItem}
          >
            Used by other items
            <Indicator />
          </Menu.CheckboxItem>
        )}
        <Menu.CheckboxItem
          checked={filters.saved}
          onCheckedChange={(saved) => set({ saved })}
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
  className,
  children,
}: {
  value: string;
  onValueChange: (value: string) => void;
  onEnter: () => void;
  className?: string;
  /** A control drawn at the field's end, after the clear button. */
  children?: React.ReactNode;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div
      className={cn(
        "bg-foreground/[0.04] focus-within:bg-foreground/[0.07] dark:bg-foreground/[0.06] dark:focus-within:bg-foreground/[0.09] flex h-8 items-center gap-2 rounded-[var(--lib-field,12px)] ps-2.5 pe-1 transition-colors motion-reduce:transition-none forced-colors:border",
        className,
      )}
    >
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

const topOf = (category: { name: string; parent?: string }) =>
  category.parent ?? category.name;

/** Groups nested under another that also get a toggle of their own. */
const SHOWN_ALONE: readonly string[] = ["Generative"];

/** One toggle per top-level group of a section, such as Elements or Icons, showing that group alone. */
export function LibraryGroupToggles({
  categories,
  className,
}: {
  categories: readonly { name: string; parent?: string }[];
  className?: string;
}) {
  const { top, setTop } = useLibrarySearch();
  const tops = unique(categories.map(topOf)).flatMap((name) => [
    name,
    ...categories
      .filter(
        (category) =>
          category.parent === name && SHOWN_ALONE.includes(category.name),
      )
      .map((category) => category.name),
  ]);
  if (tops.length < 2) return null;
  return (
    <div className={className}>
      <ChoiceTabs
        label="Group"
        hideLabel
        value={top ?? ""}
        options={[
          { key: "", label: "All" },
          ...tops.map((name) => ({ key: name, label: name })),
        ]}
        onChange={(key) => setTop(key || null)}
      />
    </div>
  );
}

/** The section's search field with its filters menu; Enter opens the first match. */
export function LibrarySearchField({
  categories,
  basePath,
  className,
}: {
  categories: readonly LibrarySidebarCategory[];
  basePath: string;
  className?: string;
}) {
  const router = useRouter();
  const { sort, setSort, query, setQuery, filters, setFilters } =
    useLibrarySearch();
  const href = (slug: string) => `${basePath}/${slug}`;
  const { shown } = useLibraryMatches(categories, href);
  const all = categories.flatMap((category) => category.components);

  return (
    <FilterInput
      value={query}
      onValueChange={setQuery}
      onEnter={() => {
        const first = shown[0]?.components[0];
        if (first) router.push(href(first.slug), { scroll: false });
      }}
      {...(className ? { className } : {})}
    >
      <SortMenu sort={sort} onSortChange={setSort} />
      <FilterMenu
        groups={categories.map((category) => category.name)}
        items={all}
        filters={filters}
        onFiltersChange={setFilters}
      />
    </FilterInput>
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
  const [openAt, setOpenAt] = useState<string | null>(null);
  const onOverview = pathname === basePath;
  const current = onOverview
    ? ""
    : (pathname.split("/").filter(Boolean).at(-1) ?? "");
  const all = categories.flatMap((category) => category.components);
  const { shown, sorted, filtering, matchCount, total } = useLibraryMatches(
    categories,
    href,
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

  if (onOverview) return null;

  const currentTitle = all.find(
    (component) => component.slug === current,
  )?.title;
  const head = (
    <>
      <div className="mb-2 flex h-7 items-center gap-2 px-1.5">
        <Link
          href={basePath}
          className="hover:text-foreground/70 text-sm font-medium transition-colors"
        >
          {label}
        </Link>
        <span className="text-muted-foreground text-xs tabular-nums">
          {filtering ? `${matchCount} / ${total}` : total}
        </span>
      </div>
      <LibrarySearchField categories={categories} basePath={basePath} />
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
        groups={
          sorted ? shown.map(({ parent: _parent, ...group }) => group) : shown
        }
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
