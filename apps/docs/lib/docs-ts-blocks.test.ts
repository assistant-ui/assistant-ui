import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import {
  checkTsBlocks,
  docsSamplePages,
  ROOT,
  type TsBlockResult,
} from "./ts-blocks";

const BASELINE = path.join(__dirname, "docs-ts-blocks.baseline.json");

const INCOMPLETE_PAGES = new Set(
  [
    "docs-sites/diagrammatic/(figures)/axes-and-scales.mdx",
    "docs-sites/diagrammatic/(figures)/legends-and-copy.mdx",
    "docs-sites/diagrammatic/(figures)/sizing.mdx",
    "docs-sites/diagrammatic/(figures)/small-multiples.mdx",
    "docs-sites/diagrammatic/(guides)/accessibility.mdx",
    "docs-sites/diagrammatic/(guides)/ai-specs.mdx",
    "docs-sites/diagrammatic/(guides)/migrating-from-recharts.mdx",
    "docs-sites/diagrammatic/(interaction)/motion.mdx",
    "docs-sites/diagrammatic/(interaction)/zoom.mdx",
    "docs-sites/generative-frame/api-reference.mdx",
    "docs-sites/generative-frame/index.mdx",
    "docs-sites/generative-frame/quickstart.mdx",
    "docs-sites/generative-frame/react.mdx",
    "docs-sites/generative-frame/repair.mdx",
    "docs-sites/generative-frame/security.mdx",
    "docs-sites/generative-frame/theming.mdx",
    "docs-sites/generative-frame/tools.mdx",
    "docs-sites/remote-components/(concepts)/keyboard.mdx",
    "docs-sites/remote-components/(concepts)/layout.mdx",
    "docs-sites/remote-components/(concepts)/loading.mdx",
    "docs-sites/remote-components/(concepts)/network.mdx",
    "docs-sites/remote-components/(concepts)/overlays.mdx",
    "docs-sites/remote-components/(concepts)/props.mdx",
    "docs-sites/remote-components/(concepts)/security.mdx",
    "docs-sites/remote-components/(concepts)/theming.mdx",
    "docs-sites/remote-components/(get-started)/cli.mdx",
    "docs-sites/remote-components/(get-started)/pages.mdx",
    "docs-sites/remote-components/(guides)/html.mdx",
    "docs-sites/remote-components/(guides)/serving.mdx",
    "docs-sites/remote-components/(reference)/page-api.mdx",
    "docs-sites/remote-components/(reference)/vite.mdx",
    "docs/(reference)/api-reference/tools/component-tools.mdx",
    "docs/(reference)/api-reference/tools/interactables.mdx",
    "docs/(reference)/api-reference/tools/rendering.mdx",
    "docs/(reference)/api-reference/tools/toolkits.mdx",
    "docs/tools/generative-ui-primitive.mdx",
    "docs/tools/generative-ui-slack.mdx",
    "docs/tools/generative-ui-spec-migration.mdx",
    "docs/tools/generative-ui-teams.mdx",
    "docs/tools/mcp-apps.mdx",
    "docs/tools/mcp.mdx",
    "docs/tools/multi-agent.mdx",
    "docs/tools/tool-ui.mdx",
    "docs/tools/user-managed-mcp.mdx",
  ].map((page) => `apps/docs/content/${page}`),
);

const PAGES = docsSamplePages().filter(
  (page) =>
    !/^apps\/docs\/content\/docs\/runtimes\/ai-sdk\/v\d-legacy\.mdx$/.test(
      page,
    ),
);

/** An error named by its code and the page line it sits on, so the list
 *  survives edits elsewhere on the page and changes in type text. */
function signatures(results: TsBlockResult[]) {
  const byPage: Record<string, string[]> = {};
  const messages = new Map<string, string>();
  const lines = new Map<string, string[]>();
  for (const result of results) {
    if (!result.errors.length) continue;
    if (!lines.has(result.page))
      lines.set(
        result.page,
        readFileSync(path.join(ROOT, result.page), "utf8").split("\n"),
      );
    for (const error of result.errors) {
      const [, line, code] = /^(\d+):\d+ (TS\d+)/.exec(error)!;
      const text = lines.get(result.page)![Number(line) - 1]!.trim();
      const signature = `${code} ${text.slice(0, 120)}`;
      (byPage[result.page] ??= []).push(signature);
      messages.set(`${result.page}\0${signature}`, `${result.page}:${error}`);
    }
  }
  for (const list of Object.values(byPage)) list.sort();
  return { byPage, messages };
}

const difference = (a: string[], b: string[]) => {
  const left = [...b];
  return a.filter((item) => {
    const index = left.indexOf(item);
    if (index === -1) return true;
    left.splice(index, 1);
    return false;
  });
};

describe("TypeScript blocks in the docs", () => {
  let checked: Awaited<ReturnType<typeof checkTsBlocks>>;
  beforeAll(async () => {
    checked = await checkTsBlocks(PAGES);
  }, 180_000);

  it("finds the blocks", () => {
    expect(checked.results.length).toBeGreaterThan(1500);
    for (const section of [
      "docs/tools",
      "docs/(reference)/api-reference/tools",
      "docs-sites",
    ]) {
      expect(
        checked.results.some(
          ({ page, fragment }) =>
            !fragment &&
            !INCOMPLETE_PAGES.has(page) &&
            page.startsWith(`apps/docs/content/${section}/`),
        ),
        section,
      ).toBe(true);
    }
  });

  it("keeps exceptions only for pages that still have errors", () => {
    const fixed = new Set(INCOMPLETE_PAGES);
    for (const { page, errors } of checked.results) {
      if (errors.length) fixed.delete(page);
    }
    expect([...fixed], "remove these pages from INCOMPLETE_PAGES").toEqual([]);
  });

  it("compiles the checker's own files", () => {
    expect(checked.checkerErrors).toEqual([]);
  });

  // Every block must type-check against the workspace's packages. Blocks
  // that failed when this check landed are listed in the baseline, by page;
  // the list may only shrink. Run with UPDATE_DOCS_TS_BASELINE=1 to rewrite
  // it after fixing a block.
  it("fail only where the baseline says", () => {
    const { byPage: current, messages } = signatures(
      checked.results.filter(({ page }) => !INCOMPLETE_PAGES.has(page)),
    );
    if (process.env.UPDATE_DOCS_TS_BASELINE === "1") {
      writeFileSync(BASELINE, `${JSON.stringify(current, null, 2)}\n`);
      return;
    }
    const baseline: Record<string, string[]> = JSON.parse(
      readFileSync(BASELINE, "utf8"),
    );
    const added: string[] = [];
    const fixed: string[] = [];
    for (const page of new Set([
      ...Object.keys(current),
      ...Object.keys(baseline),
    ])) {
      const now = current[page] ?? [];
      const before = baseline[page] ?? [];
      added.push(
        ...difference(now, before).map((signature) =>
          messages.get(`${page}\0${signature}`)!,
        ),
      );
      fixed.push(...difference(before, now).map((sig) => `${page}: ${sig}`));
    }
    expect(added, "new type errors in docs code blocks").toEqual([]);
    expect(
      fixed,
      "fixed: remove these from docs-ts-blocks.baseline.json (UPDATE_DOCS_TS_BASELINE=1)",
    ).toEqual([]);
  });
});

describe("the TypeScript block checker", () => {
  const page = "apps/docs/content/docs/__checker-fixture__.mdx";
  const fence = "```";
  const source = [
    // a title can't place a file outside the checker's folder
    `${fence}ts title="${"../".repeat(12)}escaped-docs-block.ts"`,
    "export const escaped: number = 1;",
    fence,
    // a package nobody installs is `any`, also when imported whole
    `${fence}ts`,
    'import * as Picker from "a-package-nobody-installs";',
    "Picker.pick({ any: 1 });",
    fence,
    // a later block sees an earlier block's names with their types
    `${fence}ts`,
    "const local = 1;",
    "export const exported = 2;",
    fence,
    `${fence}ts`,
    "const text: string = local;",
    fence,
  ].join("\n");

  it("keeps files in its folder, stubs missing packages and carries names", async () => {
    const { results, checkerErrors } = await checkTsBlocks(
      [page],
      () => source,
    );
    expect(checkerErrors).toEqual([]);
    expect(
      [ROOT, path.dirname(ROOT), path.join(ROOT, "apps/docs")].some((dir) =>
        existsSync(path.join(dir, "escaped-docs-block.ts")),
      ),
    ).toBe(false);
    expect(
      results.map((result) => result.errors.map((e) => e.split(" ")[1])),
    ).toEqual([[], [], [], ["TS2322"]]);
  }, 120_000);
  it("resolves public exports and upstream types in integration signatures", async () => {
    const integrationPages =
      "apps/docs/content/docs/(reference)/api-reference/integrations";
    const sources: Record<string, string> = {
      [`${integrationPages}/flue.mdx`]: [
        `${fence}ts`,
        "const useFlueRuntimeExtras: () => FlueRuntimeExtras;",
        fence,
        `${fence}ts`,
        "const invalidExtras: FlueRuntimeExtras = 123;",
        fence,
        `${fence}ts`,
        "const convertFlueMessage: (message: FlueConversationMessage) => void;",
        fence,
        `${fence}ts`,
        'const convertFlueMessages: (message: Pick<FlueConversationMessage, "missing">) => void;',
        fence,
        `${fence}ts`,
        "const example: FlueConversationMessage = {};",
        fence,
      ].join("\n"),
      [`${integrationPages}/assistant-cloud-ai-sdk.mdx`]: [
        `${fence}ts`,
        "const format: AISDKStorageFormat;",
        fence,
      ].join("\n"),
    };
    const { results, checkerErrors } = await checkTsBlocks(
      Object.keys(sources),
      (page) => sources[page]!,
    );
    expect(checkerErrors).toEqual([]);
    expect(
      results.map((result) => result.errors.map((e) => e.split(" ")[1])),
    ).toEqual([[], ["TS2322"], [], ["TS2344"], ["TS2304"], []]);
  }, 120_000);

  it("borrows types only for documented signatures on API reference pages", async () => {
    const marker =
      "{/* AUTO-GENERATED PAGE by scripts/generate-api-reference.mts */}";
    const rootType =
      "function useAssistantTransportState(): UserExternalState;";
    const blocks = [
      "const unstable_createExternalMessageConversionCache: () => ExternalMessageConversionCache;",
      rootType,
      'const unstable_useTriggerPopoverRootContext: () => Pick<TriggerPopoverRootContextValue, "missing">;',
      "function useAssistantTransportState(): GenerativeUIComponent;",
      "const example: UserExternalState = {};",
      "const unknownSignature: UserExternalState;",
    ];
    const fenced = (code: string) => [`${fence}ts`, code, fence].join("\n");
    const sources: Record<string, string> = {
      [page]: [marker, ...blocks.map(fenced)].join("\n"),
      "apps/docs/content/docs/vue/__checker-fixture__.mdx": fenced(rootType),
      "apps/docs/content/docs/vue/api-reference/__checker-fixture__.mdx":
        fenced(
          "function useAuiState<T>(selector: (state: AssistantState) => T): ComputedRef<T>;",
        ),
      "apps/docs/content/docs/__checker-fixture__/api-reference.mdx": [
        "function useClientResource<TMethods extends ClientMethods>(element: ResourceElement<TMethods>): { state: InferClientState<TMethods> };",
        "function getClientId(client: object): getClientId.ClientId;",
      ]
        .map(fenced)
        .join("\n"),
      "apps/docs/content/docs/(reference)/api-reference/generative-ui/components.mdx":
        [
          marker,
          fenced(
            'type GenerativeUILibrary = Pick<GenerativeUIComponent, "render">;',
          ),
        ].join("\n"),
    };
    const { results, checkerErrors } = await checkTsBlocks(
      Object.keys(sources),
      (file) => sources[file]!,
    );
    expect(checkerErrors).toEqual([]);
    expect(
      results.map((result) => result.errors.map((e) => e.split(" ")[1])),
    ).toEqual([
      [],
      [],
      ["TS2344"],
      ["TS2304"],
      ["TS2304"],
      ["TS2304"],
      ["TS2304"],
      [],
      [],
      ["TS2503"],
      [],
    ]);
  }, 120_000);
});
