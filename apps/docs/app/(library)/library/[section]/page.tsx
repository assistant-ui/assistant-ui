import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getIndexSection } from "@/components/pages/library/section/data";
import { SectionBrowser } from "@/components/pages/library/section/section-browser";
import { createOgMetadata } from "@/lib/og";
import { getLibrarySection, getSetupSteps } from "@/lib/registry";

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

  const [section, setup] = await Promise.all([
    getIndexSection(slug),
    getSetupSteps(),
  ]);
  return (
    <div className="pb-24">
      <SectionBrowser section={section} setup={setup} />
    </div>
  );
}
