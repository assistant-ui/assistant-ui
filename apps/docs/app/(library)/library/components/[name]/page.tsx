import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlockDisplay } from "@/components/pages/library/block-display";
import { createOgMetadata } from "@/lib/og";
import {
  getLibraryCategories,
  getLibraryItem,
  getLibraryItems,
} from "@/lib/registry";

export function generateStaticParams() {
  return getLibraryItems().map((item) => ({ name: item.slug }));
}

export async function generateMetadata(props: {
  params: Promise<{ name: string }>;
}): Promise<Metadata> {
  const { name } = await props.params;
  const component = getLibraryItem(name);
  if (!component) return { title: "Not Found" };

  const description = component.description;
  return {
    title: component.title,
    description,
    ...createOgMetadata(component.title, description),
  };
}

export default async function LibraryComponentPage(props: {
  params: Promise<{ name: string }>;
}) {
  const { name } = await props.params;
  const component = getLibraryItem(name);
  if (!component) notFound();

  const category = getLibraryCategories().find(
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
      </header>
      <div className="mt-5">
        <BlockDisplay item={component} />
      </div>
    </article>
  );
}
