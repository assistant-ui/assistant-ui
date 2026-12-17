import type { Metadata } from "@farm.js/core";
import { Link } from "@farm.js/core/client";
import { PageFrame } from "@/components/shared/page-frame";
import { createOgMetadata } from "@/lib/og";
import {
  getLibraryCategories,
  LIBRARY_TABS,
  type LibrarySectionSlug,
} from "@/lib/registry";

export const ppr = true;

const title = "Library";
const description =
  "Everything you can add to an assistant-ui app: components, themes, examples, packages, utilities and skills.";

export const metadata: Metadata = {
  title,
  description,
  ...createOgMetadata(title, description),
};

const SECTION_NOTES: Record<LibrarySectionSlug, string> = {
  components: "Elements, UI, primitives and pages you install into your app.",
  blocks: "Several elements composed into one working piece.",
  themes: "Token sets that restyle every component at once.",
  examples: "Starters, integrations and each element wired into a thread.",
  packages: "The npm packages behind the runtime and the UI.",
  utilities: "Styles, hooks and helpers the components share.",
  skills: "Instructions that teach a coding agent to use assistant-ui.",
};

export default async function LibraryPage() {
  const sections = await Promise.all(
    LIBRARY_TABS.map(async (section) => {
      const categories = await getLibraryCategories(section.slug);
      return {
        ...section,
        categories,
        total: categories.reduce(
          (count, category) => count + category.items.length,
          0,
        ),
      };
    }),
  );
  const total = sections.reduce((count, section) => count + section.total, 0);

  return (
    <PageFrame pad="sub" className="pt-6 pb-0 md:pt-8">
      <article className="pb-16">
        <header>
          <h1 className="font-display tracking-section text-2xl font-[550]">
            {title}
          </h1>
          <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
            {total} items in {sections.length} sections.
          </p>
        </header>
        <div className="mt-8 flex flex-col gap-10">
          {sections.map((section) => (
            <section
              key={section.slug}
              aria-labelledby={`section-${section.slug}`}
            >
              <h2
                id={`section-${section.slug}`}
                className="flex items-baseline gap-2 text-sm font-medium"
              >
                <Link
                  href={`/library/${section.slug}`}
                  className="hover:text-foreground/70 focus-visible:ring-ring/50 rounded-sm transition-colors outline-none focus-visible:ring-1"
                >
                  {section.name}
                </Link>
                <span className="text-muted-foreground text-xs tabular-nums">
                  {section.total}
                </span>
              </h2>
              <p className="text-muted-foreground mt-0.5 text-xs leading-relaxed">
                {SECTION_NOTES[section.slug]}
              </p>
              <ul className="-mx-3 mt-1 grid gap-x-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {section.categories.map((category) => (
                  <li key={category.slug}>
                    <Link
                      href={`/library/${section.slug}#group-${category.slug}`}
                      className="hover:bg-foreground/[0.04] focus-visible:ring-ring/50 flex h-full flex-col gap-0.5 rounded-[var(--lib-field,12px)] px-3 py-2.5 transition-colors outline-none focus-visible:ring-1 motion-reduce:transition-none"
                    >
                      <span className="flex items-baseline gap-2 text-[13px] font-medium">
                        {category.name}
                        <span className="text-muted-foreground text-xs font-normal tabular-nums">
                          {category.items.length}
                        </span>
                      </span>
                      <span className="text-muted-foreground line-clamp-2 text-xs leading-relaxed">
                        {category.items
                          .slice(0, 4)
                          .map((item) => item.title)
                          .join(", ")}
                        {category.items.length > 4 && " and more"}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </article>
    </PageFrame>
  );
}
