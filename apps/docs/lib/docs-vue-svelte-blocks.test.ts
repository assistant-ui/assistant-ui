import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import {
  checkVueSvelteBlocks,
  type FrameworkBlockResult,
} from "./vue-svelte-blocks";

const ROOT = path.resolve(__dirname, "../../..");

const PAGES = ["docs", "elements", "examples", "ui-libs"]
  .flatMap((section) =>
    readdirSync(path.join(ROOT, "apps/docs/content", section), {
      recursive: true,
    }).map(
      (file) =>
        `apps/docs/content/${section}/${String(file).replaceAll("\\", "/")}`,
    ),
  )
  .filter((file) => /\.mdx?$/.test(file))
  .filter((file) =>
    /^\s*(`{3,}|~{3,})(vue|svelte)\b[^\n]*title="/m.test(
      readFileSync(path.join(ROOT, file), "utf8"),
    ),
  )
  .sort();

function formatErrors(results: FrameworkBlockResult[]) {
  return results.flatMap((result) =>
    result.errors.map((error) => `${result.page}:${error} (${result.title})`),
  );
}

describe("Vue and Svelte titled blocks in the docs", () => {
  let checked: Awaited<ReturnType<typeof checkVueSvelteBlocks>>;
  beforeAll(async () => {
    checked = await checkVueSvelteBlocks(PAGES);
  }, 180_000);

  it("finds the titled vue and svelte blocks", () => {
    expect(checked.results.length).toBeGreaterThan(80);
  });

  it("produces no checker errors", () => {
    expect(checked.checkerErrors).toEqual([]);
  });

  it("typechecks all titled vue and svelte blocks without errors", () => {
    expect(formatErrors(checked.results)).toEqual([]);
  });
});

describe("the Vue and Svelte block checker", () => {
  const page = "apps/docs/content/docs/__vue-svelte-fixture__.mdx";
  const fence = "```";

  it("skips untitled blocks, prevents path traversal, and reports script and template errors", async () => {
    const source = [
      `${fence}vue`,
      "<MissingFragment />",
      fence,
      `${fence}svelte`,
      "<MissingFragment />",
      fence,
      `${fence}vue title="${"../".repeat(12)}escaped-docs-block.vue"`,
      '<script setup lang="ts">',
      'import { MissingVueExport } from "@assistant-ui/vue";',
      "const bad: string = 1;",
      "</script>",
      "<template><div /></template>",
      fence,
      `${fence}svelte title="src/Bad.svelte"`,
      '<script lang="ts">',
      '  import { missingSvelteExport } from "@assistant-ui/svelte";',
      "  const bad: string = 1;",
      "</script>",
      "<p>{bad}</p>",
      fence,
    ].join("\n");

    const { results, checkerErrors } = await checkVueSvelteBlocks(
      [page],
      () => source,
    );
    expect(checkerErrors).toEqual([]);
    expect(
      [ROOT, path.dirname(ROOT), path.join(ROOT, "apps/docs")].some((dir) =>
        existsSync(path.join(dir, "escaped-docs-block.vue")),
      ),
    ).toBe(false);
    expect(results).toHaveLength(2);
    expect(results[0]!.errors.some((e) => e.includes("TS2305"))).toBe(true);
    expect(results[0]!.errors.some((e) => e.includes("TS2322"))).toBe(true);
    expect(
      results[1]!.errors.some((e) => e.includes("missingSvelteExport")),
    ).toBe(true);
    expect(results[1]!.errors.some((e) => e.includes("not assignable"))).toBe(
      true,
    );
  }, 120_000);
});
