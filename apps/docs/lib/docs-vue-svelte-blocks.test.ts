import { existsSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { docsSamplePages, ROOT } from "./ts-blocks";
import {
  checkVueSvelteBlocks,
  extractTitledBlocks,
  type FrameworkBlockResult,
} from "./vue-svelte-blocks";

function formatErrors(results: FrameworkBlockResult[]) {
  return results.flatMap((result) =>
    result.errors.map((error) => `${result.page}:${error} (${result.title})`),
  );
}

describe("Vue and Svelte titled blocks in the docs", () => {
  let checked: Awaited<ReturnType<typeof checkVueSvelteBlocks>>;
  beforeAll(async () => {
    checked = await checkVueSvelteBlocks(docsSamplePages());
  }, 180_000);

  it("finds the titled vue and svelte blocks", () => {
    for (const lang of ["vue", "svelte"]) {
      expect(checked.results.some((block) => block.lang === lang)).toBe(true);
    }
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

  // Starting both checkers dominates the cost, so independent pages share one run.
  const fixtures = new Map<string, string>();
  let fixturesCheck: ReturnType<typeof checkVueSvelteBlocks> | undefined;
  const addFixture = (name: string, lines: string[]) => {
    const file = `apps/docs/content/docs/__vue-svelte-${name}__.mdx`;
    fixtures.set(file, lines.join("\n"));
    return async () => {
      fixturesCheck ??= checkVueSvelteBlocks([...fixtures.keys()], (fixture) =>
        fixtures.get(fixture)!,
      );
      await expect(fixturesCheck).resolves.toHaveProperty("checkerErrors", []);
      const { results } = await fixturesCheck;
      return results.filter((result) => result.page === file);
    };
  };

  it("parses spaced info strings and ignores mismatched closing fences", () => {
    const source = [
      `${fence} vue title="app/Spaced.vue"`,
      "<template>",
      "  <pre>",
      `${fence}~~~`,
      "  </pre>",
      "</template>",
      fence,
    ].join("\n");

    const { blocks } = extractTitledBlocks(page, source);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]!.code).toContain(`${fence}~~~`);
    expect(blocks[0]!.code).toContain("</template>");
  });

  const brokenLines = [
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
    "const count: number = 1;",
    "</script>",
    "<template><div>{{ count.toUpperCase() }}</div></template>",
    fence,
    `${fence}svelte title="src/Bad.svelte"`,
    '<script lang="ts">',
    '  import { missingSvelteExport } from "@assistant-ui/svelte";',
    "  const bad: string = 1;",
    "  const count: number = 1;",
    "</script>",
    "<p>{bad}</p>",
    "<p>{count.toUpperCase()}</p>",
    fence,
  ];
  const checkBroken = addFixture("broken", brokenLines);

  it("skips untitled blocks, prevents path traversal, and reports script and template errors", async () => {
    const vueTemplateLine =
      brokenLines.indexOf(
        "<template><div>{{ count.toUpperCase() }}</div></template>",
      ) + 1;
    const svelteTemplateLine =
      brokenLines.indexOf("<p>{count.toUpperCase()}</p>") + 1;

    const results = await checkBroken();
    expect(
      [
        path.parse(ROOT).root,
        ROOT,
        path.dirname(ROOT),
        path.join(ROOT, "apps/docs"),
      ].some((dir) => existsSync(path.join(dir, "escaped-docs-block.vue"))),
    ).toBe(false);
    expect(results).toHaveLength(2);
    expect(results[0]!.errors.some((e) => e.includes("TS2305"))).toBe(true);
    expect(results[0]!.errors.some((e) => e.includes("TS2322"))).toBe(true);
    expect(
      results[0]!.errors.some(
        (e) => e.startsWith(`${vueTemplateLine}:`) && e.includes("toUpperCase"),
      ),
    ).toBe(true);
    expect(
      results[1]!.errors.some((e) => e.includes("missingSvelteExport")),
    ).toBe(true);
    expect(results[1]!.errors.some((e) => e.includes("not assignable"))).toBe(
      true,
    );
    expect(
      results[1]!.errors.some(
        (e) =>
          e.startsWith(`${svelteTemplateLine}:`) && e.includes("toUpperCase"),
      ),
    ).toBe(true);
  }, 120_000);

  const checkRepeated = addFixture("repeated", [
    `${fence}vue title="App"`,
    '<script setup lang="ts">',
    "const ok: number = 1;",
    "</script>",
    "<template><div>{{ ok }}</div></template>",
    fence,
    `${fence}vue title="App"`,
    '<script setup lang="ts">',
    'const bad: number = "no";',
    "</script>",
    "<template><div>{{ bad }}</div></template>",
    fence,
    `${fence}svelte title="Counter"`,
    '<script lang="ts">',
    "  const ok: number = 1;",
    "</script>",
    "<p>{ok}</p>",
    fence,
    `${fence}svelte title="Counter"`,
    '<script lang="ts">',
    '  const bad: number = "no";',
    "</script>",
    "<p>{bad}</p>",
    fence,
    `${fence}vue title="App"`,
    '<script setup lang="ts">',
    "const last: number = 2;",
    "</script>",
    "<template><div>{{ last }}</div></template>",
    fence,
    `${fence}svelte title="Counter"`,
    '<script lang="ts">',
    "  const last: number = 2;",
    "</script>",
    "<p>{last}</p>",
    fence,
  ]);

  it("handles repeated extensionless titles without hanging", async () => {
    const results = await checkRepeated();
    expect(results).toHaveLength(6);
    expect(results[0]!.errors).toEqual([]);
    expect(results[1]!.errors.some((e) => e.includes("TS2322"))).toBe(true);
    expect(results[2]!.errors).toEqual([]);
    expect(results[3]!.errors.some((e) => e.includes("not assignable"))).toBe(
      true,
    );
    expect(results[4]!.errors).toEqual([]);
    expect(results[5]!.errors).toEqual([]);
  }, 120_000);

  it("checks imports and reports errors in the TypeScript files on the same page", async () => {
    const source = [
      `${fence}ts title="app/toolkit.ts"`,
      "const brokenCompanion: number = 'bad';",
      'export const toolkit = { name: "ok" };',
      fence,
      `${fence}tsx title="app/jsx-helper.tsx"`,
      'export const label = "hi";',
      fence,
      `${fence}ts title="app/components/types.ts"`,
      "export interface Item { id: number }",
      fence,
      `${fence}ts title="app/lib/index.ts"`,
      'export const value = "abc";',
      fence,
      `${fence}vue title="app/components/Comp.vue"`,
      '<script setup lang="ts">',
      'import { toolkit } from "~/toolkit.ts";',
      'import { label } from "~/jsx-helper.tsx";',
      'import type { Item } from "./types";',
      'import { value } from "~/lib";',
      "const bad1: number = toolkit.name;",
      "const bad2: number = label;",
      'const bad3: Item = { id: "no" };',
      "const bad4 = value.toFixed();",
      "</script>",
      "<template><div>{{ bad1 }}{{ bad2 }}{{ bad3.id }}{{ bad4 }}</div></template>",
      fence,
      `${fence}svelte title="src/Comp.svelte"`,
      '<script lang="ts">',
      '  import { toolkit } from "~/toolkit.ts";',
      "  const bad: number = toolkit.name;",
      "</script>",
      "<p>{bad}</p>",
      fence,
    ].join("\n");

    const { results, checkerErrors } = await checkVueSvelteBlocks(
      [page],
      () => source,
    );
    expect(checkerErrors.join("\n")).toContain(`${page}:2:`);
    expect(checkerErrors.join("\n")).toContain("app/toolkit.ts");
    expect(results).toHaveLength(2);
    expect(results[0]!.errors.filter((e) => e.includes("TS2322"))).toHaveLength(
      3,
    );
    expect(results[0]!.errors.some((e) => e.includes("toFixed"))).toBe(true);
    expect(results[1]!.errors.some((e) => e.includes("not assignable"))).toBe(
      true,
    );
  }, 120_000);

  const relativeLines = [
    `${fence}vue title="app/components/Child.vue"`,
    '<script setup lang="ts">',
    "defineProps<{ label: string }>();",
    "</script>",
    "<template><span /></template>",
    fence,
    `${fence}vue title="app/components/Parent.vue"`,
    '<script setup lang="ts">',
    'import Child from "./Child.vue";',
    'import MissingComp from "./MissingComp.vue";',
    'const loadAlias = () => import("~/lib/dynamic");',
    'const loadRel = () => import("./dynamic-rel");',
    "void loadAlias;",
    "void loadRel;",
    "</script>",
    '<template><div><Child label="ok" /><MissingComp /></div></template>',
    fence,
    `${fence}svelte title="src/SvelteParent.svelte"`,
    '<script lang="ts">',
    '  import MissingSvelte from "./MissingSvelte.svelte";',
    '  const loadAlias = () => import("~/lib/dynamic-svelte");',
    "  void loadAlias;",
    "</script>",
    "<MissingSvelte />",
    fence,
    `${fence}vue title="app/components/BadParent.vue"`,
    '<script setup lang="ts">',
    'import Child from "./Child.vue";',
    "</script>",
    '<template><Child :label="1" /></template>',
    fence,
  ];
  const checkRelative = addFixture("relative", relativeLines);

  it("stubs missing relative and dynamic imports while resolving same-page relative blocks", async () => {
    const results = await checkRelative();
    expect(results).toHaveLength(4);
    expect(results.slice(0, 3).map((r) => r.errors)).toEqual([[], [], []]);
    const mismatchLine =
      relativeLines.indexOf('<template><Child :label="1" /></template>') + 1;
    expect(
      results[3]!.errors.some(
        (e) => e.startsWith(`${mismatchLine}:`) && e.includes("TS2322"),
      ),
    ).toBe(true);
  }, 120_000);

  const checkUninstalled = addFixture("uninstalled", [
    `${fence}vue title="app/components/UninstalledBare.vue"`,
    '<script setup lang="ts">',
    'import { join } from "node:path";',
    'import DefaultWidget, { makeWidget, type WidgetOpts } from "a-package-nobody-installs";',
    'import * as SubPkg from "a-package-nobody-installs/subpath";',
    'import { scopedHelper } from "@scope-nobody-installs/pkg/client";',
    "const opts: WidgetOpts<string> = { label: join('a', 'b') };",
    "const built = makeWidget(opts);",
    "const picked = SubPkg.pick(built);",
    "void scopedHelper(picked);",
    "</script>",
    "<template><DefaultWidget /></template>",
    fence,
    `${fence}svelte title="src/UninstalledBare.svelte"`,
    '<script lang="ts">',
    '  import { join } from "node:path";',
    '  import DefaultWidget, { makeWidget, type WidgetOpts } from "a-package-nobody-installs";',
    '  import * as SubPkg from "a-package-nobody-installs/subpath";',
    '  import { scopedHelper } from "@scope-nobody-installs/pkg/client";',
    "  const opts: WidgetOpts<string> = { label: join('a', 'b') };",
    "  const built = makeWidget(opts);",
    "  const picked = SubPkg.pick(built);",
    "  void scopedHelper(picked);",
    "</script>",
    "<DefaultWidget />",
    fence,
  ]);

  it("stubs uninstalled bare packages and subpaths as any without suppressing installed or node: imports", async () => {
    const results = await checkUninstalled();
    expect(results.map((r) => r.errors)).toEqual([[], []]);
  }, 120_000);

  it("isolates same-named $lib imports across pages", async () => {
    const other = "apps/docs/content/docs/other.mdx";
    const { results, checkerErrors } = await checkVueSvelteBlocks(
      [page, other],
      (file) =>
        [
          `${fence}ts title="src/lib/helper.ts"`,
          file === page
            ? 'export const value = "wrong";'
            : "export const value = 1;",
          fence,
          `${fence}svelte title="src/App.svelte"`,
          '<script lang="ts">',
          'import { value } from "$lib/helper";',
          "const count: number = value;",
          "</script>",
          "<p>{count}</p>",
          fence,
        ].join("\n"),
    );
    expect(checkerErrors).toEqual([]);
    expect(results[0]!.errors.join("\n")).toContain("not assignable");
    expect(results[1]!.errors).toEqual([]);
  }, 120_000);

  it("does not stub node: imports or installed workspace packages", async () => {
    const source = [
      `${fence}vue title="app/components/BadNodeAndInstalled.vue"`,
      '<script setup lang="ts">',
      'import { x } from "node:nonexistent-builtin";',
      'import { y } from "@assistant-ui/vue/nonexistent-subpath";',
      'import { a } from "@assistant-ui/vuue";',
      "void [x, y];",
      "</script>",
      "<template><div /></template>",
      fence,
      `${fence}svelte title="src/BadNodeAndInstalled.svelte"`,
      '<script lang="ts">',
      '  import { x } from "node:nonexistent-builtin";',
      '  import { y } from "@assistant-ui/svelte/nonexistent-subpath";',
      '  import { goto, missingNavigation } from "$app/navigation";',
      '  import { PUBLIC_SITE } from "$app/env/public";',
      "  void goto(PUBLIC_SITE);",
      "  void [x, y];",
      "</script>",
      "<div />",
      fence,
    ].join("\n");

    const { results, checkerErrors } = await checkVueSvelteBlocks(
      [page],
      () => source,
    );
    expect(checkerErrors).toEqual([]);
    expect(results).toHaveLength(2);
    expect(results[0]!.errors.filter((e) => e.includes("TS2307"))).toHaveLength(
      3,
    );
    expect(results[1]!.errors.join("\n")).toContain("missingNavigation");
    expect(results[1]!.errors.join("\n")).not.toContain("PUBLIC_SITE");
    expect(results[1]!.errors.filter((e) => e.includes("TS2307"))).toHaveLength(
      2,
    );
  }, 120_000);
});
