import { unstable_cache } from "@farm.js/core/cache";
import { notFound, redirect } from "@farm.js/core/navigation";
import { docsMarkdownRedirect } from "@/lib/docs-fallback";
import { isPlatform } from "@/lib/docs-platform";
import {
  getDocsMarkdown,
  missingMarkdownResponse,
  pageInAnyCase,
  sameIgnoringCase,
} from "@/lib/docs-markdown";
import type { LLMRenderContext } from "@/lib/get-llm-text";
import { createMarkdownResponse } from "@/lib/markdown-response";
import { elementsMarkdownPages } from "@/lib/elements-markdown";
import { source } from "@/lib/source";

const getMarkdown = unstable_cache(
  async function getMarkdown(
    slug: string[] | undefined,
    platform: LLMRenderContext["platform"],
    flavor: LLMRenderContext["flavor"],
  ) {
    return getDocsMarkdown(slug, { platform, flavor });
  },
  [
    "app/(home)/platform-llms.mdx/[platform]/[flavor]/[[...slug]]/route.ts#getMarkdown",
  ],
  { revalidate: false },
);

export async function GET(
  _req: Request,
  {
    params,
  }: {
    params: Promise<{
      platform: string;
      flavor: string;
      slug?: string[];
    }>;
  },
) {
  const { platform, flavor, slug } = await params;
  if (!isPlatform(platform) || (flavor !== "base" && flavor !== "radix")) {
    notFound();
  }

  if (slug?.length && !source.getPage(slug)) {
    // The query that picked this platform and flavor (lib/markdown-rewrites.ts).
    const query = new URLSearchParams();
    if (platform !== "react") query.set("platform", platform);
    if (flavor === "radix") query.set("view", "radix-ui");
    const overview = docsMarkdownRedirect(source, slug, query.toString());
    if (overview) redirect(overview);
    const search = query.toString();
    const page = pageInAnyCase(source.getPages(), slug);
    // A url that differs only in case is answered in place, so it can never
    // redirect to itself where urls are matched without case.
    if (page && sameIgnoringCase(page.slugs, slug)) {
      return createMarkdownResponse(
        await getMarkdown(page.slugs, platform, flavor),
      );
    }
    if (page) redirect(`${page.url}.md${search ? `?${search}` : ""}`);
    // Many old /docs/ui pages are elements now, so those are candidates.
    return missingMarkdownResponse(
      `/docs/${slug.join("/")}`,
      [...source.getPages(), ...elementsMarkdownPages()],
      search,
    );
  }

  return createMarkdownResponse(await getMarkdown(slug, platform, flavor));
}

// One prerendered page keeps the route cacheable: every other platform, flavor
// and page renders on its first request and stays cached until the next deploy.
// See `llms.mdx/[[...slug]]/route.ts`.
export function generateStaticParams() {
  return [{ platform: "react", flavor: "base", slug: [] }];
}
