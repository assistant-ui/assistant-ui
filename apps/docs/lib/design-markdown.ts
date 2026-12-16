import { unstable_cache } from "@farm.js/core/cache";
import { missingMarkdownResponse } from "@/lib/docs-markdown";
import { getLLMText, type LLMRenderContext } from "@/lib/get-llm-text";
import { createMarkdownResponse } from "@/lib/markdown-response";
import { design } from "@/lib/source";

const getCachedDesignMarkdown = unstable_cache(
  async function getDesignMarkdown(
    slug: string[] | undefined,
    flavor: LLMRenderContext["flavor"],
  ) {
    // /design/components lists the same components as /design.
    if (!slug || slug.length === 0 || slug.join("/") === "components") {
      return [
        "# Design",
        "",
        "The design system: actions, inputs, display, overlays, and navigation.",
        "",
        ...design.getPages().map((page) => {
          const description = page.data.description
            ? `: ${page.data.description}`
            : "";
          return `- [${page.data.title}](${page.url})${description}`;
        }),
      ].join("\n");
    }

    return getLLMText(design.getPage(slug)!, { flavor });
  },
  ["lib/design-markdown.ts#getDesignMarkdown"],
  { revalidate: false },
);

export async function getDesignMarkdown(
  slug: string[] | undefined,
  flavor: LLMRenderContext["flavor"],
) {
  const isIndex = !slug || slug.length === 0 || slug.join("/") === "components";
  if (!isIndex && !design.getPage(slug)) return null;
  return getCachedDesignMarkdown(slug, flavor);
}

export async function getDesignMarkdownResponse(
  slug: string[] | undefined,
  flavor: LLMRenderContext["flavor"],
) {
  const markdown = await getDesignMarkdown(slug, flavor);
  if (markdown === null) {
    return missingMarkdownResponse(
      ["/design", ...(slug ?? [])].join("/"),
      design.getPages(),
      flavor === "radix" ? "view=radix-ui" : "",
    );
  }
  return createMarkdownResponse(markdown);
}
