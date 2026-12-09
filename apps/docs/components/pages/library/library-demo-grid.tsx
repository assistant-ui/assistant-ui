"use client";

import type { CardSpan } from "@/components/pages/library/checks/checks-panel";
import Link from "next/link";
import { LibraryDemoCard } from "@/components/pages/library/library-demo-card";
import { RowMore } from "@/components/pages/library/install-menu";
import type { InstallBuild } from "@/components/pages/library/install";
import type { CheckGroup } from "@/components/pages/library/checks/element-checks";
import { SaveButton } from "@/components/pages/library/preview-stage";
import { NavGlyph } from "@/components/shared/nav-glyph";
import type { NavGlyphKind } from "@/lib/constants";
import { cn } from "@/lib/utils";
import {
  type SidebarItem,
  useLibraryMatches,
} from "@/components/pages/library/library-sidebar";

export type LibraryGridItem = SidebarItem & {
  description: string;
  /** The key of the demo the card runs, or null for an item without one. */
  demo: string | null;
  /** Every look of the item, the first being `demo`. */
  examples: readonly { name: string; label: string | null }[];
  /** Whether the item's card spans its row. */
  span: CardSpan;
  /** The platforms the item ships on. */
  platforms: readonly string[];
  /** Each build the item installs as; empty when no command installs it. */
  builds: readonly InstallBuild[];
  /** What the viewer checks in the item's files; empty for items it does not check. */
  checks: readonly CheckGroup[];
  /** The drawing its row shows when it has no demo. */
  glyph?: NavGlyphKind;
  /** Where its files download as a zip. */
  zip?: string;
  /** Where its files fill the window. */
  full?: string;
};

export type LibraryGridCategory = {
  slug: string;
  name: string;
  parent?: string;
  components: readonly LibraryGridItem[];
};

/** A section's items by group: a live card for each item with a demo, a plain link for the rest. */
export function LibraryDemoGrid({
  categories,
  basePath,
}: {
  categories: readonly LibraryGridCategory[];
  basePath: string;
}) {
  const href = (slug: string) => `${basePath}/${slug}`;
  const { shown, filtering } = useLibraryMatches(categories, href);

  if (filtering && shown.length === 0)
    return (
      <p className="text-muted-foreground mt-8 text-sm">Nothing matches.</p>
    );

  return (
    <div className="mt-8 flex flex-col gap-10">
      {shown.map((category) => {
        const withDemo = category.components.filter((item) => item.demo);
        const without = category.components.filter((item) => !item.demo);
        return (
          <section
            key={category.slug}
            aria-labelledby={`group-${category.slug}`}
          >
            <h2
              id={`group-${category.slug}`}
              className="flex items-baseline gap-2 text-sm font-medium"
            >
              {category.name}
              <span className="text-muted-foreground text-xs tabular-nums">
                {category.components.length}
              </span>
            </h2>
            {withDemo.length > 0 && (
              <div className="mt-4 grid gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
                {withDemo.map((item) =>
                  item.demo ? (
                    <LibraryDemoCard
                      key={item.slug}
                      href={href(item.slug)}
                      title={item.title}
                      description={item.description}
                      demo={item.demo}
                      examples={item.examples}
                      span={item.span}
                      platforms={item.platforms}
                      builds={item.builds}
                      checks={item.checks}
                    />
                  ) : null,
                )}
              </div>
            )}
            {without.length > 0 && (
              <ul
                className={cn(
                  "-mx-3 mt-1 grid gap-x-2 sm:grid-cols-2",
                  without.some((item) => item.glyph) || "xl:grid-cols-3",
                )}
              >
                {without.map((item) => (
                  <li key={item.slug}>
                    {item.glyph ? (
                      <div
                        data-nav-glyph-motion
                        className="group/navlink hover:bg-foreground/[0.04] flex items-center gap-0.5 rounded-[var(--lib-field,12px)] pe-2 transition-colors motion-reduce:transition-none"
                      >
                        <Link
                          href={href(item.slug)}
                          className="focus-visible:ring-ring/50 flex min-w-0 flex-1 items-center gap-3 rounded-[var(--lib-field,12px)] py-2.5 ps-3 outline-none focus-visible:ring-1"
                        >
                          <NavGlyph kind={item.glyph} />
                          <span className="flex min-w-0 flex-col gap-0.5">
                            <span className="truncate text-[13px] font-medium">
                              {item.title}
                            </span>
                            <span className="text-muted-foreground truncate text-xs leading-relaxed">
                              {item.description}
                            </span>
                          </span>
                        </Link>
                        <RowMore
                          title={item.title}
                          build={item.builds[0]}
                          zip={item.zip}
                          fullHref={item.full}
                        />
                        <span className="text-muted-foreground flex shrink-0 opacity-0 transition-opacity group-hover/navlink:opacity-100 focus-within:opacity-100 has-aria-pressed:opacity-100 motion-reduce:transition-none">
                          <SaveButton
                            item={{
                              title: item.title,
                              href: href(item.slug),
                              builds: item.builds,
                            }}
                            side="bottom"
                          />
                        </span>
                      </div>
                    ) : (
                      <Link
                        href={href(item.slug)}
                        className="hover:bg-foreground/[0.04] focus-visible:ring-ring/50 flex h-full flex-col gap-0.5 rounded-[var(--lib-field,12px)] px-3 py-2.5 transition-colors outline-none focus-visible:ring-1 motion-reduce:transition-none"
                      >
                        <span className="text-[13px] font-medium">
                          {item.title}
                        </span>
                        <span className="text-muted-foreground line-clamp-2 text-xs leading-relaxed">
                          {item.description}
                        </span>
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
