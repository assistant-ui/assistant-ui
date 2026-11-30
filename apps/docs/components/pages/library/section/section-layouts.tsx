import type { ReactNode } from "react";
import Link from "next/link";
import {
  TextCard,
  VisualCard,
} from "@/components/pages/library/section/item-cards";
import { SkillCard } from "@/components/pages/library/skills/skill-card";
import { groupSkills } from "@/components/pages/library/skills/skill-info";
import { UtilityCard } from "@/components/pages/library/utilities/utility-card";
import { cn } from "@/lib/utils";
import { hasVisual, type IndexSection } from "./types";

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
  shownCount = null,
  actions,
}: {
  section: IndexSection;
  /** How many items a search or filter leaves, while one is applied. */
  shownCount?: number | null;
  /** Controls on the right of the title, under it on a phone. */
  actions?: ReactNode;
}) {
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
        {actions ? (
          <div className="flex w-full shrink-0 md:mt-1 md:w-80">{actions}</div>
        ) : null}
      </div>
      {section.categories.length > 1 && (
        <nav
          aria-label={`${section.name} groups`}
          className="-mx-2 mt-4 flex flex-wrap gap-x-1"
        >
          {section.categories.map((category) => (
            <Link
              key={category.slug}
              href={`#${category.slug}`}
              className="text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground rounded-control flex h-7 items-center gap-1.5 px-2 text-[13px] transition-colors"
            >
              {category.name}
              <span className="text-xs tabular-nums">
                {category.items.length}
              </span>
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
