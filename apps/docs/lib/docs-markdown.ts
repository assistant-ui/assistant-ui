import { getLLMText, type LLMRenderContext } from "@/lib/get-llm-text";
import { source } from "@/lib/source";
import { notFound } from "@farm.js/core/navigation";

export async function getDocsMarkdown(
  slug: string[] | undefined,
  options: LLMRenderContext,
) {
  const page = source.getPage(slug);
  if (!page) notFound();

  return getLLMText(page, options);
}

export { nearestPages, missingMarkdownResponse } from "./missing-markdown";

/**
 * The page a slug in the wrong case names: the page whose slug matches when
 * case is ignored, or else the kebab-case form of an API name. The markdown
 * routes answer `/docs/guides/Attachments.md` with the attachments page and
 * redirect `/docs/primitives/ThreadList.md` to the thread-list page.
 */
export function pageInAnyCase<Page extends { slugs: string[] }>(
  pages: readonly Page[],
  slug: readonly string[],
): Page | undefined {
  const wanted = slug.join("/").toLowerCase();
  const kebab = (kebabCaseSlug(slug) ?? slug).join("/");
  return (
    pages.find((page) => page.slugs.join("/").toLowerCase() === wanted) ??
    pages.find((page) => page.slugs.join("/") === kebab)
  );
}

export function sameIgnoringCase(
  left: readonly string[],
  right: readonly string[],
): boolean {
  return left.join("/").toLowerCase() === right.join("/").toLowerCase();
}

/**
 * The kebab-case slug for one an agent wrote in another case, as API names
 * appear in code: `primitives/ThreadList` and `primitives/thread_list` both
 * name `primitives/thread-list`. Null when the slug is already kebab-case.
 * Only the markdown routes and MCP use it; browser urls stay exact.
 */
export function kebabCaseSlug(slug: readonly string[]): string[] | null {
  const kebab = slug.map((segment) =>
    segment
      .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
      .replace(/([A-Z]+)([A-Z][a-z])/g, "$1-$2")
      .replace(/[_\s]+/g, "-")
      .toLowerCase(),
  );
  return kebab.every((segment, i) => segment === slug[i]) ? null : kebab;
}
