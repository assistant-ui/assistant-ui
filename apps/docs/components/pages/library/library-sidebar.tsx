"use client";

import { useEffect, useRef, useState } from "react";
import { Link } from "@farm.js/core/client";
import { usePathname, useRouter } from "@farm.js/core/navigation";
import { XIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type LibrarySidebarCategory = {
  name: string;
  components: readonly { slug: string; title: string }[];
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
  const current = pathname.split("/").filter(Boolean).at(-1) ?? "";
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
  const shown = normalized
    ? categories
        .map((category) => ({
          name: category.name,
          components: category.components.filter((component) =>
            `${component.title} ${component.slug}`
              .toLowerCase()
              .includes(normalized),
          ),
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
          onChange={(event) => router.push(href(event.target.value))}
          className="border-foreground/10 bg-background focus-visible:ring-ring/50 rounded-control mt-1.5 block h-9 w-full border px-2.5 text-sm outline-none focus-visible:ring-1"
        >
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
          className="bg-background sticky top-12 -mt-8 max-h-[calc(100dvh-3rem)] w-52 [scrollbar-width:none] overflow-y-auto overscroll-contain pt-8 pb-8 [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
        >
          <p className="text-muted-foreground flex items-baseline justify-between px-2 text-[13px]">
            {label}
            <span className="text-xs tabular-nums">
              {normalized ? `${matchCount} / ${total}` : total}
            </span>
          </p>
          <FilterInput
            value={query}
            onValueChange={setQuery}
            onEnter={() => {
              const first = shown[0]?.components[0];
              if (first) router.push(href(first.slug), { scroll: false });
            }}
          />
          {normalized && shown.length === 0 && (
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
