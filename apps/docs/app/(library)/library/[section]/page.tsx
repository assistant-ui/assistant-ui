import { notFound, redirect } from "@farm.js/core/navigation";
import { getLibraryCategories, getLibrarySection } from "@/lib/registry";

export const instant = false;

export default async function LibrarySectionPage(props: {
  params: Promise<{ section: string }>;
}): Promise<never> {
  const { section: slug } = await props.params;
  const section = getLibrarySection(slug);
  const first =
    section && (await getLibraryCategories(section.slug))[0]?.items[0];
  if (!section || !first) notFound();
  redirect(`/library/${section.slug}/${first.slug}`);
}
