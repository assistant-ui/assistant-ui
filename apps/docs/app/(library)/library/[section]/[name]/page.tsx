import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlockDisplay } from "@/components/pages/library/block-display";
import { ThemeActions } from "@/components/pages/library/themes/theme-actions";
import { LibraryPager } from "@/components/pages/library/library-pager";
import { libraryItemPlatforms } from "@/components/pages/library/item-extras";
import { PlatformBadge } from "@/components/pages/library/platform-badge";
import { UpdatedBadge } from "@/components/pages/library/updated-badge";
import { getSkill } from "@/lib/agent-skills";
import { createOgMetadata } from "@/lib/og";
import { cn } from "@/lib/utils";
import {
  getLibraryCategories,
  getLibraryItem,
  getLibraryItemUpdatedAt,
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

  const categories = await getLibraryCategories(component.section);
  const updatedAt =
    component.section === "skills"
      ? (getSkill(component.name)?.updatedAt ?? null)
      : await getLibraryItemUpdatedAt(component.name);
  const platforms = await libraryItemPlatforms(component);
  // A skill has no demo, so what a title's badges say goes under its frame, where a demo has its caption.
  const captioned = component.section === "skills";
  const group = categories.find(
    (category) => category.slug === component.category,
  )?.name;
  const itemHref = (item: { section: string; slug: string }) =>
    `/library/${item.section}/${item.slug}`;

  return (
    <article>
      <header>
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="font-display tracking-section text-2xl font-[550]">
              {component.title}
            </h1>
            {!captioned &&
              platforms.map((platform) => (
                <PlatformBadge key={platform} platform={platform} />
              ))}
            {!captioned && updatedAt && <UpdatedBadge time={updatedAt} />}
          </div>
          <LibraryPager
            href={itemHref(component)}
            label={component.section}
            groups={categories.map((entry) => ({
              name: entry.name,
              items: entry.items.map((item) => ({
                title: item.title,
                href: itemHref(item),
              })),
            }))}
          />
        </div>
        <p
          title={component.description}
          className="text-muted-foreground mt-1 truncate text-sm leading-relaxed"
        >
          {component.description}
        </p>
      </header>
      <div
        className={cn(
          "mt-5",
          // The offset also clears ThemeActions (mt-4 h-7) under the viewer.
          component.category === "themes" && "[--viewer-offset:21.75rem]",
          // The offset also clears the caption under the frame.
          captioned && "[--viewer-offset:20.75rem]",
        )}
      >
        <BlockDisplay item={component} />
        {captioned && (
          <p className="text-muted-foreground mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            {group && <span>{group}</span>}
            {platforms.map((platform) => (
              <PlatformBadge key={platform} platform={platform} />
            ))}
            {group && updatedAt && <span aria-hidden>·</span>}
            {updatedAt && <UpdatedBadge time={updatedAt} plain />}
          </p>
        )}
      </div>
      {component.category === "themes" && (
        <ThemeActions theme={component.slug} />
      )}
    </article>
  );
}
