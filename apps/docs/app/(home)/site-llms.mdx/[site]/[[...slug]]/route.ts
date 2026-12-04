import { unstable_cache } from "@farm.js/core/cache";
import { missingMarkdownResponse } from "@/lib/docs-markdown";
import { getLLMText } from "@/lib/get-llm-text";
import { docsSiteSources } from "@/lib/source";
import {
  DOCS_SITES,
  docsSiteBaseUrl,
  getDocsSite,
  type DocsSite,
} from "@/lib/docs-sites";
import { createMarkdownResponse } from "@/lib/markdown-response";

const getMarkdown = unstable_cache(
  async function getMarkdown(site: DocsSite, slug: string[] | undefined) {
    const loader = docsSiteSources[site.id];

    if (!slug || slug.length === 0) {
      const index = loader.getPage([]);
      if (index) return getLLMText(index);

      return [
        `# ${site.title}`,
        `URL: ${docsSiteBaseUrl(site.id)}`,
        "",
        ...loader.getPages().map((page) => {
          const description = page.data.description
            ? `: ${page.data.description}`
            : "";
          return `- [${page.data.title}](${page.url}.md)${description}`;
        }),
      ].join("\n");
    }

    const page = loader.getPage(slug);
    if (!page) return null;
    return getLLMText(page);
  },
  ["app/(home)/site-llms.mdx/[site]/[[...slug]]/route.ts#getMarkdown"],
  { revalidate: false },
);

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ site: string; slug?: string[] }> },
) {
  const { site: siteId, slug } = await params;
  const site = getDocsSite(siteId);
  if (!site) {
    return missingMarkdownResponse(
      [`/site-llms.mdx/${siteId}`, ...(slug ?? [])].join("/"),
      [],
    );
  }
  const markdown = await getMarkdown(site, slug);
  if (markdown === null) {
    return missingMarkdownResponse(
      [docsSiteBaseUrl(site.id), ...(slug ?? [])].join("/"),
      docsSiteSources[site.id].getPages(),
    );
  }
  return createMarkdownResponse(markdown);
}

export function generateStaticParams() {
  return DOCS_SITES.flatMap((site) => [
    { site: site.id, slug: [] },
    ...docsSiteSources[site.id]
      .getPages()
      .map((page) => ({ site: site.id, slug: page.slugs })),
  ]);
}
