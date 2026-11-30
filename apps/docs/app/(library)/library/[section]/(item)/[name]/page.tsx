import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRightIcon } from "lucide-react";
import { BlockElements } from "@/components/pages/blocks/sections";
import { BlockDisplay } from "@/components/pages/library/block-display";
import { createOgMetadata } from "@/lib/og";
import {
  getBlockElements,
  getLibraryCategories,
  getLibraryItem,
  getLibraryItems,
  getUnusedBlockElements,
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

  const isBlock = component.section === "blocks";
  const elements = isBlock ? getBlockElements(component.name) : [];
  const unused = isBlock ? getUnusedBlockElements(component.name) : [];
  const category = (await getLibraryCategories(component.section)).find(
    (entry) => entry.slug === component.category,
  );

  return (
    <article>
      <header>
        {(category || component.link) && (
          <div className="flex items-baseline gap-4">
            {category && (
              <p className="text-muted-foreground text-[13px]">
                {category.name}
              </p>
            )}
            {component.link && (
              <Link
                href={component.link.href}
                className="text-foreground ms-auto inline-flex items-center gap-1 text-[13px] underline underline-offset-4 hover:no-underline"
              >
                {component.link.label}
                <ArrowUpRightIcon aria-hidden className="size-3.5" />
              </Link>
            )}
          </div>
        )}
        <h1 className="font-display tracking-section mt-2 text-2xl font-[550]">
          {component.title}
        </h1>
        <p className="text-muted-foreground mt-1 max-w-full text-[14px] leading-relaxed text-pretty">
          {component.description}
        </p>
      </header>
      <div className="mt-5">
        <BlockDisplay
          item={component}
          {...(isBlock
            ? {
                elements: {
                  used: elements,
                  unused,
                },
              }
            : {})}
        />
      </div>
      {elements.length > 0 && (
        <div className="mt-4">
          <BlockElements elements={elements} unused={unused} />
        </div>
      )}
    </article>
  );
}
