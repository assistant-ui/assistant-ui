import type { Metadata } from "@farm.js/core";
import { Link } from "@farm.js/core/client";
import { notFound } from "@farm.js/core/navigation";
import { ArrowUpRightIcon } from "lucide-react";
import { BlockDisplay } from "@/components/pages/library/block-display";
import { createOgMetadata } from "@/lib/og";
import {
  getLibraryCategories,
  getLibraryItem,
  getLibraryItems,
  LIBRARY_SECTIONS,
} from "@/lib/registry";

export async function generateStaticParams() {
  const items = await Promise.all(
    LIBRARY_SECTIONS.map((section) => getLibraryItems(section.slug)),
  );
  return items.flat().map((item) => ({
    section: item.section,
    name: item.slug,
  }));
}

export async function generateMetadata(props: {
  params: Promise<{ section: string; name: string }>;
}): Promise<Metadata> {
  const { section, name } = await props.params;
  const component = await getLibraryItem(section, name);
  if (!component) return { title: "Not Found" };

  const description = component.description;
  return {
    title: component.title,
    description,
    ...createOgMetadata(component.title, description),
  };
}

export default async function LibraryComponentPage(props: {
  params: Promise<{ section: string; name: string }>;
}) {
  const { section, name } = await props.params;
  const component = await getLibraryItem(section, name);
  if (!component) notFound();

  const category = (await getLibraryCategories(component.section)).find(
    (entry) => entry.slug === component.category,
  );

  return (
    <article>
      <header>
        {category && (
          <p className="text-muted-foreground text-[13px]">{category.name}</p>
        )}
        <h1 className="font-display tracking-section mt-2 text-2xl font-[550]">
          {component.title}
        </h1>
        <p className="text-muted-foreground mt-1 max-w-[60ch] text-[14px] leading-relaxed text-pretty">
          {component.description}
        </p>
        {component.link && (
          <Link
            href={component.link.href}
            className="text-foreground mt-2 inline-flex items-center gap-1 text-[13px] underline underline-offset-4 hover:no-underline"
          >
            {component.link.label}
            <ArrowUpRightIcon aria-hidden className="size-3.5" />
          </Link>
        )}
      </header>
      <div className="mt-5">
        <BlockDisplay item={component} />
      </div>
    </article>
  );
}
