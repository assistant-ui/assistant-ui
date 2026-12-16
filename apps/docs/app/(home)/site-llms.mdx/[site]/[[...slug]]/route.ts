import { unstable_cache } from "@farm.js/core/cache";
import { missingMarkdownResponse } from "@/lib/docs-markdown";
import { getLLMText } from "@/lib/get-llm-text";
import { docsSiteSources } from "@/lib/source";
import {
  docsSiteBaseUrl,
  getDocsSite,
  type DocsSiteId,
} from "@/lib/docs-sites";
import { createMarkdownResponse } from "@/lib/markdown-response";

const getMarkdown = unstable_cache(
  async function getMarkdown(siteId: DocsSiteId, slug: string[] | undefined) {
    const site = getDocsSite(siteId)!;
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

    return getLLMText(loader.getPage(slug)!);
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
  const loader = docsSiteSources[site.id];
  if (slug && slug.length > 0 && !loader.getPage(slug)) {
    return missingMarkdownResponse(
      [docsSiteBaseUrl(site.id), ...slug].join("/"),
      loader.getPages(),
    );
  }
  return createMarkdownResponse(await getMarkdown(site.id, slug));
}
