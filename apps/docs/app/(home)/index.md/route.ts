import { unstable_cache } from "@farm.js/core/cache";
import { AGENT_DOCS_DIRECTIVE_MARKDOWN } from "@/lib/agent-docs-directive";
import {
  HOME_DESCRIPTION,
  HOME_LIBRARY,
  HOME_TITLE,
  SETUP_SNIPPETS,
} from "@/lib/home-setup";
import { createMarkdownResponse } from "@/lib/markdown-response";

const getMarkdown = unstable_cache(
  async function getMarkdown() {
    const markdown = [
      `# ${HOME_TITLE}`,
      AGENT_DOCS_DIRECTIVE_MARKDOWN,
      HOME_DESCRIPTION,
      `## ${HOME_LIBRARY.title}`,
      HOME_LIBRARY.description,
      ...SETUP_SNIPPETS.flatMap((snippet) => {
        const { label, caption, code, docs } = snippet;
        return [
          `### ${label}`,
          caption,
          ...("excerptNote" in snippet ? [snippet.excerptNote] : []),
          ["```tsx", code, "```"].join("\n"),
          `[Read the ${label} guide](${docs})`,
        ];
      }),
      "[Examples](/examples) · [Components](/components) · [Contact sales](/contact-sales) · [Privacy](/privacy-policy)",
    ].join("\n\n");

    return `${markdown}\n`;
  },
  ["app/(home)/index.md/route.ts#getMarkdown"],
  { revalidate: false },
);

export async function GET() {
  return createMarkdownResponse(await getMarkdown());
}
