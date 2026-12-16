import { unstable_cache } from "@farm.js/core/cache";
import { missingMarkdownResponse } from "@/lib/docs-markdown";
import { getLLMText } from "@/lib/get-llm-text";
import { examples } from "@/lib/source";
import { createMarkdownResponse } from "@/lib/markdown-response";

const getMarkdown = unstable_cache(
  async function getMarkdown(slug: string[] | undefined) {
    const page = examples.getPage(slug)!;
    return getLLMText(page);
  },
  ["app/(home)/llms.mdx/examples/[[...slug]]/route.ts#getMarkdown"],
  { revalidate: false },
);

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug?: string[] }> },
) {
  const { slug } = await params;
  if (!examples.getPage(slug)) {
    return missingMarkdownResponse(
      ["/examples", ...(slug ?? [])].join("/"),
      examples.getPages(),
    );
  }
  return createMarkdownResponse(await getMarkdown(slug));
}
