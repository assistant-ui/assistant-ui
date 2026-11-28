import { notFound, redirect } from "next/navigation";
import { getLibraryComponents } from "@/lib/registry";

export const instant = false;

export default function LibraryComponentsPage(): never {
  const first = getLibraryComponents()[0];
  if (!first) notFound();
  redirect(`/library/components/${first.slug}`);
}
