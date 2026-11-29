import type { Metadata } from "next";
import { LibraryLanding } from "@/components/pages/library/landing/library-landing";
import { getIndexSections } from "@/components/pages/library/section/data";
import { PageFrame } from "@/components/shared/page-frame";
import { createOgMetadata } from "@/lib/og";

const title = "Library";
const description =
  "Every component, example, package, utility and skill assistant-ui ships, each with its source and the command that installs it.";

export const metadata: Metadata = {
  title,
  description,
  ...createOgMetadata(title, description),
};

export default async function LibraryPage() {
  return (
    <PageFrame className="pt-14 pb-24 md:pt-20">
      <LibraryLanding {...await getIndexSections()} />
    </PageFrame>
  );
}
