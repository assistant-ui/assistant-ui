import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlockDisplay } from "@/components/pages/library/block-display";
import { createOgMetadata } from "@/lib/og";
import { getLibraryComponent, getLibraryComponents } from "@/lib/registry";
import { registryCategories } from "@/lib/registry-categories";

export function generateStaticParams() {
  return getLibraryComponents().map((component) => ({ name: component.slug }));
}

export async function generateMetadata(props: {
  params: Promise<{ name: string }>;
}): Promise<Metadata> {
  const { name } = await props.params;
  const component = getLibraryComponent(name);
  if (!component?.title) return { title: "Not Found" };

  const description = component.description ?? "";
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
  const component = getLibraryComponent(name);
  if (!component) notFound();

  const category = registryCategories.find((entry) =>
    component.categories?.includes(entry.slug),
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
        <BlockDisplay component={component} />
      </div>
    </article>
  );
}
