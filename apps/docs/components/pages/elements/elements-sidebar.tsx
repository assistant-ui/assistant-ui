"use client";

import { useState } from "react";
import { Link } from "@farm.js/core/client";
import { usePathname, useRouter } from "@farm.js/core/navigation";
import { FilterInput } from "@/components/pages/elements/filter-input";
import { cn } from "@/lib/utils";
import { ELEMENT_SECTIONS } from "./registry";

export interface CatalogSidebarSection {
  label: string;
  elements: { slug: string; title: string }[];
}

/**
 * The detail pages' list of every entry in a catalog, filterable. `href` is
 * the catalog's index; an entry's page is `${href}/${slug}`.
 */
export function CatalogSidebar({
  title,
  href,
  sections: allSections,
}: {
  title: string;
  href: string;
  sections: CatalogSidebarSection[];
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const current = pathname.split("/").filter(Boolean).at(-1) ?? "";

  const normalized = query.trim().toLowerCase();
  const total = allSections.reduce(
    (count, section) => count + section.elements.length,
    0,
  );
  const sections = normalized
    ? allSections
        .map((section) => ({
          label: section.label,
          elements: section.elements.filter((element) =>
            `${element.title} ${element.slug}`
              .toLowerCase()
              .includes(normalized),
          ),
        }))
        .filter((section) => section.elements.length > 0)
    : allSections;
  const matchCount = sections.reduce(
    (total, section) => total + section.elements.length,
    0,
  );

  return (
    <aside className="hidden lg:block">
      <div className="bg-background sticky top-12 -mt-20 max-h-[calc(100dvh-3rem)] w-52 [scrollbar-width:none] overflow-y-auto overscroll-contain pt-20 pb-8 [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
        <Link
          prefetch="intent"
          href={href}
          className="text-muted-foreground hover:text-foreground flex items-baseline justify-between px-2 text-[13px] transition-colors"
        >
          {title}
          <span className="text-xs tabular-nums">
            {normalized ? `${matchCount} / ${total}` : total}
          </span>
        </Link>
        <FilterInput
          value={query}
          onValueChange={setQuery}
          onEnter={() => {
            const first = sections[0]?.elements[0];
            if (first) router.push(`${href}/${first.slug}`, { scroll: false });
          }}
          placeholder="Filter"
          aria-label={`Filter ${title.toLowerCase()}`}
          className="mx-0.5 mt-3"
        />
        {normalized && sections.length === 0 && (
          <p className="text-muted-foreground mt-4 px-2 text-xs">
            Nothing matches.
          </p>
        )}
        <nav aria-label={title} className="mt-5 flex flex-col gap-5">
          {sections.map((section) => (
            <div key={section.label} className="flex flex-col gap-1">
              <p className="text-muted-foreground px-2 text-xs font-medium">
                {section.label}
              </p>
              <div className="flex flex-col gap-0.5">
                {section.elements.map((element) => {
                  const active = element.slug === current;
                  return (
                    <Link
                      prefetch="intent"
                      key={element.slug}
                      href={`${href}/${element.slug}`}
                      scroll={false}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "rounded-control flex h-7 items-center px-2 text-[13px] transition-colors",
                        active
                          ? "bg-foreground/[0.06] text-foreground"
                          : "text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground",
                      )}
                    >
                      <span className="min-w-0 truncate">{element.title}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>
    </aside>
  );
}

export function ElementsSidebar() {
  return (
    <CatalogSidebar
      title="Elements"
      href="/elements"
      sections={ELEMENT_SECTIONS}
    />
  );
}
