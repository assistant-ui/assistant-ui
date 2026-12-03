import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createOgMetadata } from "@/lib/og";
import { getLibraryCategories, getLibrarySection } from "@/lib/registry";

export async function generateMetadata(props: {
  params: Promise<{ section: string }>;
}): Promise<Metadata> {
  const { section: slug } = await props.params;
  const section = getLibrarySection(slug);
  if (!section) return { title: "Not Found" };
  const description = `Every item in the Library's ${section.name}.`;
  return {
    title: section.name,
    description,
    ...createOgMetadata(section.name, description),
  };
}

export default async function LibrarySectionPage(props: {
  params: Promise<{ section: string }>;
}) {
  const { section: slug } = await props.params;
  const section = getLibrarySection(slug);
  if (!section) notFound();
  const categories = await getLibraryCategories(section.slug);
  const total = categories.reduce(
    (count, category) => count + category.items.length,
    0,
  );

  return (
    <article className="pb-16">
      <header>
        <h1 className="font-display tracking-section text-2xl font-[550]">
          {section.name}
        </h1>
        <p className="text-muted-foreground mt-1 text-[14px] leading-relaxed">
          {total} {total === 1 ? "item" : "items"} in {categories.length}{" "}
          {categories.length === 1 ? "group" : "groups"}.
        </p>
      </header>
      <div className="mt-8 flex flex-col gap-10">
        {categories.map((category) => (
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
                {category.items.length}
              </span>
            </h2>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {category.items.map((item) => (
                <li key={item.slug}>
                  <Link
                    href={`/library/${item.section}/${item.slug}`}
                    className="border-foreground/10 hover:bg-foreground/[0.03] focus-visible:ring-ring/50 flex h-full flex-col gap-0.5 rounded-xl border px-3.5 py-3 transition-colors outline-none focus-visible:ring-1"
                  >
                    <span className="text-[13px] font-medium">
                      {item.title}
                    </span>
                    <span className="text-muted-foreground line-clamp-2 text-xs leading-relaxed">
                      {item.description}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </article>
  );
}
