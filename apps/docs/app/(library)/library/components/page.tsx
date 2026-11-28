import { notFound, redirect } from "next/navigation";
import { getLibraryItems } from "@/lib/registry";

export const instant = false;

export default function LibraryComponentsPage(): never {
  const first = getLibraryItems()[0];
  if (!first) notFound();
  redirect(`/library/components/${first.slug}`);
}
