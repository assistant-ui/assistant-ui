import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { PageFrame } from "@/components/shared/page-frame";
import { getLibrarySection, LIBRARY_SECTIONS } from "@/lib/registry";

export function generateStaticParams() {
  return LIBRARY_SECTIONS.map((section) => ({ section: section.slug }));
}

export default async function LibrarySectionLayout(props: {
  children: ReactNode;
  params: Promise<{ section: string }>;
}) {
  if (!getLibrarySection((await props.params).section)) notFound();

  return <PageFrame className="pt-10 md:pt-12">{props.children}</PageFrame>;
}
