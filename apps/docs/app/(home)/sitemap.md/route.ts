import { unstable_cache } from "@farm.js/core/cache";
import {
  buildMarkdownSitemap,
  createDiscoveryResponse,
} from "@/lib/agent-discovery";
import { design, examples, source } from "@/lib/source";
import { elementsMarkdownPages } from "@/lib/elements-markdown";
import { docsSitePages } from "@/lib/docs-pages";

const sitemapDocument = unstable_cache(
  async function sitemapDocument() {
    return buildMarkdownSitemap([
      { title: "Documentation", pages: source.getPages() },
      ...docsSitePages().map(({ site, pages }) => ({
        title: site.title,
        pages,
      })),
      { title: "Examples", pages: examples.getPages() },
      { title: "Design", pages: design.getPages() },
      { title: "Elements", pages: elementsMarkdownPages() },
    ]);
  },
  ["app/(home)/sitemap.md/route.ts#sitemapDocument"],
  { revalidate: false },
);

export async function GET() {
  return createDiscoveryResponse(await sitemapDocument(), {
    contentType: "text/markdown; charset=utf-8",
  });
}

export async function HEAD() {
  return createDiscoveryResponse(await sitemapDocument(), {
    contentType: "text/markdown; charset=utf-8",
    head: true,
  });
}
