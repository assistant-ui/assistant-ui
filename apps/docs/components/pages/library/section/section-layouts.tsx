"use client";

import type { ReactNode } from "react";
import {
  TextCard,
  VisualCard,
} from "@/components/pages/library/section/item-cards";
import { SkillCard } from "@/components/pages/library/skills/skill-card";
import { groupSkills } from "@/components/pages/library/skills/skill-info";
import { UtilityCard } from "@/components/pages/library/utilities/utility-card";
import { cn } from "@/lib/utils";
import { hasVisual, type IndexCategory, type IndexSection } from "./types";

const textGridClass = "grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";

export function SectionCards({ section }: { section: IndexSection }) {
  const skills = section.slug === "skills";
  const categories = skills
    ? groupSkills(section.categories)
    : section.categories;
  const single = categories.length === 1;

  return (
    <div className="flex flex-col gap-14">
      {categories.map((category) => {
        const visual = category.items.filter(hasVisual);
        const plain = category.items.filter((item) => !hasVisual(item));
        const utilities = category.slug === "utilities";
        return (
          <section
            key={category.slug}
            id={category.slug}
            aria-label={category.name}
            className="scroll-mt-20"
          >
            {!single && (
              <div className="border-foreground/10 mb-6 flex items-baseline gap-3 border-t pt-5">
                <h2 className="text-sm font-medium">{category.name}</h2>
                <span className="text-muted-foreground ms-auto text-xs tabular-nums">
                  {category.items.length}
                </span>
              </div>
            )}
            {skills ? (
              <ul className={textGridClass}>
                {category.items.map((item) => (
                  <SkillCard key={item.slug} item={item} />
                ))}
              </ul>
            ) : utilities ? (
              <ul className={textGridClass}>
                {category.items.map((item) => (
                  <UtilityCard key={item.slug} item={item} />
                ))}
              </ul>
            ) : (
              <>
                {visual.length > 0 && (
                  <div className="grid gap-x-6 gap-y-12 md:grid-cols-2 xl:grid-cols-3">
                    {visual.map((item) => (
                      <VisualCard key={item.slug} item={item} />
                    ))}
                  </div>
                )}
                {plain.length > 0 && (
                  <div
                    className={cn(textGridClass, visual.length > 0 && "mt-12")}
                  >
                    {plain.map((item) => (
                      <TextCard key={item.slug} item={item} />
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}

export function SectionHeader({
  section,
  groups,
  activeGroup = null,
  onSelectGroup,
  shownCount = null,
  tools,
  actions,
}: {
  section: IndexSection;
  /** Every group, for the tabs; may differ from the filtered cards below. */
  groups: readonly IndexCategory[];
  /** The group tab in focus, or null when every group is shown. */
  activeGroup?: string | null;
  onSelectGroup?: (slug: string) => void;
  /** How many items a search or filter leaves, while one is applied. */
  shownCount?: number | null;
  /** Docs and install, on the right of the title. */
  tools?: ReactNode;
  /** Search and filter, on the category row (or alone under the title). */
  actions?: ReactNode;
}) {
  const showGroups = groups.length > 1;

  return (
    <header className="mb-8">
      <div className="flex flex-col gap-x-10 gap-y-5 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <div className="flex items-baseline gap-3">
            <h1 className="font-display tracking-section text-2xl font-[550]">
              {section.name}
            </h1>
            <span className="text-muted-foreground text-[13px] tabular-nums">
              {shownCount === null
                ? section.count
                : `${shownCount} of ${section.count}`}
            </span>
          </div>
          <p className="text-muted-foreground mt-1 text-[14px] leading-relaxed text-pretty">
            {section.description}
          </p>
        </div>
        {tools ? (
          <div className="flex shrink-0 items-center gap-2 md:mt-1">
            {tools}
          </div>
        ) : null}
      </div>
      {(showGroups || actions) && (
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
          {showGroups ? (
            <nav
              aria-label={`${section.name} groups`}
              className="-mx-2 flex min-w-0 flex-1 flex-wrap gap-x-1"
            >
              {groups.map((category) => {
                const active = activeGroup === category.slug;
                return (
                  <button
                    key={category.slug}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectGroup?.(category.slug)}
                    className={cn(
                      "rounded-control flex h-7 items-center gap-1.5 px-2 text-[13px] transition-colors",
                      active
                        ? "bg-foreground/[0.06] text-foreground font-medium"
                        : "text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground",
                    )}
                  >
                    {category.name}
                    <span className="text-xs tabular-nums">
                      {category.items.length}
                    </span>
                  </button>
                );
              })}
            </nav>
          ) : null}
          {actions ? (
            <div
              className={cn(
                "flex w-full shrink-0 sm:w-72 lg:w-80",
                !showGroups && "sm:ms-auto",
              )}
            >
              {actions}
            </div>
          ) : null}
        </div>
      )}
    </header>
  );
}
