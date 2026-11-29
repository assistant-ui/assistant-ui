"use client";

import { useMemo, useState } from "react";
import {
  SectionCards,
  SectionHeader,
} from "@/components/pages/library/section/section-layouts";
import {
  FilterMenu,
  SearchField,
  type SortOrder,
} from "@/components/pages/library/section/section-search";
import { hasVisual, type IndexItem, type IndexSection } from "./types";

const matches = (item: IndexItem, query: string) =>
  `${item.title} ${item.slug} ${item.description}`
    .toLowerCase()
    .includes(query);

const byName = (a: IndexItem, b: IndexItem) =>
  a.title.localeCompare(b.title, undefined, { sensitivity: "base" });

/** A section page: its header with search and filters, then its cards. */
export function SectionBrowser({ section }: { section: IndexSection }) {
  const [query, setQuery] = useState("");
  const [hiddenGroups, setHiddenGroups] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [liveOnly, setLiveOnly] = useState(false);
  const [sort, setSort] = useState<SortOrder>("default");

  const items = section.categories.flatMap((category) => category.items);
  const withPreview = items.filter(hasVisual).length;
  const mixed = withPreview > 0 && withPreview < items.length;
  const normalized = query.trim().toLowerCase();

  const shown = useMemo((): IndexSection => {
    const categories = section.categories
      .filter((category) => !hiddenGroups.has(category.slug))
      .map((category) => {
        const kept = category.items.filter(
          (item) =>
            (!normalized || matches(item, normalized)) &&
            (!liveOnly || hasVisual(item)),
        );
        if (sort === "name") kept.sort(byName);
        if (sort === "name-desc") kept.sort((a, b) => byName(b, a));
        return { ...category, items: kept };
      })
      .filter((category) => category.items.length > 0);
    return {
      ...section,
      categories,
      count: categories.reduce((n, category) => n + category.items.length, 0),
    };
  }, [section, hiddenGroups, normalized, liveOnly, sort]);

  const filtering =
    normalized !== "" || hiddenGroups.size > 0 || (mixed && liveOnly);

  const reset = () => {
    setQuery("");
    setHiddenGroups(new Set());
    setLiveOnly(false);
    setSort("default");
  };

  return (
    <>
      <SectionHeader
        section={{ ...section, categories: shown.categories }}
        shownCount={filtering ? shown.count : null}
        actions={
          <div role="search" className="flex w-full items-center gap-2">
            <SearchField
              value={query}
              onValueChange={setQuery}
              label={section.name}
            />
            <FilterMenu
              groups={section.categories.map((category) => ({
                slug: category.slug,
                name: category.name,
                count: category.items.length,
              }))}
              hiddenGroups={hiddenGroups}
              onToggleGroup={(slug, visible) =>
                setHiddenGroups((current) => {
                  const next = new Set(current);
                  if (visible) next.delete(slug);
                  else next.add(slug);
                  return next;
                })
              }
              liveOnly={mixed ? liveOnly : null}
              onLiveOnlyChange={setLiveOnly}
              sort={sort}
              onSortChange={setSort}
              onReset={reset}
            />
          </div>
        }
      />
      <p aria-live="polite" className="sr-only">
        {filtering ? `${shown.count} of ${section.count} shown` : ""}
      </p>
      {shown.count > 0 ? (
        <SectionCards section={shown} />
      ) : (
        <div className="border-foreground/10 rounded-document flex flex-col items-center gap-3 border border-dashed px-6 py-16 text-center">
          <p className="text-sm">
            {normalized
              ? `Nothing in ${section.name} matches “${query.trim()}”.`
              : "Nothing matches these filters."}
          </p>
          <button
            type="button"
            onClick={reset}
            className="text-muted-foreground hover:text-foreground text-[13px] underline underline-offset-4 transition-colors"
          >
            Clear search and filters
          </button>
        </div>
      )}
    </>
  );
}
