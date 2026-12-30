import { readFile } from "node:fs/promises";
import path from "node:path";
import { unstable_cache } from "@farm.js/core/cache";
import { design, elementsDocs, examples } from "@/lib/source";
import { allDocsPages } from "@/lib/docs-pages";
import { getLLMText } from "@/lib/get-llm-text";
import { LLMS_FULL_FILE } from "@/lib/llms-full-file";
import { createMarkdownResponse } from "@/lib/markdown-response";
import { mapBounded } from "@/lib/repo-source";

// Each page reads a file per code block. All pages at once pass the deployed
// function's 1024 descriptor limit, and a block whose read fails renders as a
// property list instead of code.
const PAGE_CONCURRENCY = 8;

const getFullText = unstable_cache(
  async function getFullText() {
    try {
      return await readFile(path.join(process.cwd(), LLMS_FULL_FILE), "utf8");
    } catch {}
    const pages = [
      ...allDocsPages(),
      ...examples.getPages(),
      ...design.getPages(),
      ...elementsDocs.getPages(),
    ];
    const scanned = await mapBounded(
      pages,
      (page) => getLLMText(page),
      PAGE_CONCURRENCY,
    );

    return scanned.join("\n\n");
  },
  ["app/(home)/llms-full.txt/route.ts#getFullText"],
  { revalidate: false },
);

export async function GET() {
  return createMarkdownResponse(
    await getFullText(),
    "text/plain; charset=utf-8",
  );
}
