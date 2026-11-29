import Link from "next/link";
import { InstallButton } from "@/components/pages/library/landing/install-button";
import { LibraryPicker } from "@/components/pages/library/landing/library-picker";
import { SectionGlyph } from "@/components/pages/library/landing/section-glyph";
import type {
  IndexItem,
  IndexSection,
} from "@/components/pages/library/section/types";
import { typeDeck, typePage } from "@/components/shared/type";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function LibraryLanding({
  sections,
  featured,
}: {
  sections: IndexSection[];
  featured: IndexItem[];
}) {
  const total = sections.reduce((count, section) => count + section.count, 0);
  const components = sections.find((section) => section.slug === "components");
  const groups = (components?.categories ?? [])
    .map((category) => ({
      name: category.name,
      items: category.items.filter((item) => item.demo && !item.wide),
    }))
    .filter((group) => group.items.length > 0);
  const initial = featured[0]?.slug ?? groups[0]?.items[0]?.slug;

  return (
    <>
      <div className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,32rem)] lg:gap-16">
        <header className="max-w-2xl">
          <h1 className={typePage}>The frontend library for AI agents.</h1>
          <p className={cn(typeDeck, "mt-4 max-w-[52ch]")}>
            {total} components, examples, packages, utilities and skills, each
            with its source and the command that installs it.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button
              className="rounded-full"
              size="lg"
              nativeButton={false}
              render={<Link href="/library/components" />}
            >
              Browse components
            </Button>
            <InstallButton command="npx assistant-ui@latest init" />
          </div>
        </header>
        {initial && (
          <div className="min-w-0">
            <LibraryPicker groups={groups} initial={initial} />
          </div>
        )}
      </div>

      <ul className="border-foreground/10 mt-16 grid gap-x-8 gap-y-6 border-t pt-6 sm:grid-cols-2 md:mt-20 lg:grid-cols-5">
        {sections.map((section) => (
          <li key={section.slug}>
            <Link
              href={section.href}
              data-nav-glyph-motion
              className="group/navlink flex flex-col gap-3"
            >
              <SectionGlyph section={section.slug} />
              <span>
                <span className="flex items-baseline gap-2 text-sm font-medium">
                  <span className="underline-offset-4 group-hover/navlink:underline">
                    {section.name}
                  </span>
                  <span className="text-muted-foreground text-xs font-normal tabular-nums">
                    {section.count}
                  </span>
                </span>
                <span className="text-muted-foreground mt-1 block text-[13px] leading-relaxed">
                  {section.description}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
