import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getIndexSection } from "@/components/pages/library/section/data";
import {
  SectionCards,
  SectionHeader,
} from "@/components/pages/library/section/section-layouts";
import { createOgMetadata } from "@/lib/og";
import { getLibrarySection } from "@/lib/registry";

export async function generateMetadata(props: {
  params: Promise<{ section: string }>;
}): Promise<Metadata> {
  const section = getLibrarySection((await props.params).section);
  if (!section) return { title: "Not Found" };

  const { description } = await getIndexSection(section.slug);
  return {
    title: section.name,
    description,
    ...createOgMetadata(section.name, description),
  };
}

export default async function LibrarySectionPage(props: {
  params: Promise<{ section: string }>;
}) {
  const slug = getLibrarySection((await props.params).section)?.slug;
  if (!slug) notFound();

  const section = await getIndexSection(slug);
  return (
    <div className="pb-24">
      <SectionHeader section={section} />
      <SectionCards section={section} />
    </div>
  );
}
