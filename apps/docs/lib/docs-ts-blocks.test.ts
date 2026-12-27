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
            !fragment && page.startsWith(`apps/docs/content/${section}/`),
        ),
        section,
      ).toBe(true);
    }
  });

  it("compiles the checker's own files", () => {
    expect(checked.checkerErrors).toEqual([]);
  });

  // Every block must type-check against the workspace's packages. Blocks
  // that failed when this check landed are listed in the baseline, by page;
  // the list may only shrink. Run with UPDATE_DOCS_TS_BASELINE=1 to rewrite
  // it after fixing a block.
  it("fail only where the baseline says", () => {
    const { byPage: current, messages } = signatures(checked.results);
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

  it("resolves native exports only for native files on a mixed page", async () => {
    const mixed = ["widget.native.tsx", "widget.tsx"].flatMap((title) => [
      `${fence}tsx title="${title}"`,
      'import { useListViewItemText } from "@assistant-ui/generative-ui/spec";',
      fence,
    ]);
    const { results, checkerErrors } = await checkTsBlocks([page], () =>
      mixed.join("\n"),
    );
    expect(checkerErrors).toEqual([]);
    expect(
      results.map((result) => result.errors.map((e) => e.split(" ")[1])),
    ).toEqual([[], ["TS2305"]]);
  }, 120_000);

  const marker =
    "{/* AUTO-GENERATED PAGE by scripts/generate-api-reference.mts */}";
  const rootType = "function useAssistantTransportState(): UserExternalState;";
  const fenced = (...blocks: string[]) =>
    blocks.map((code) => [`${fence}ts`, code, fence].join("\n")).join("\n");

  const fluePage =
    "apps/docs/content/docs/(reference)/api-reference/integrations/flue.mdx";
  const cloudPage =
    "apps/docs/content/docs/(reference)/api-reference/integrations/assistant-cloud-ai-sdk.mdx";
  const vuePage = "apps/docs/content/docs/vue/__checker-fixture__.mdx";
  const vueReferencePage =
    "apps/docs/content/docs/vue/api-reference/__checker-fixture__.mdx";
  const referencePage =
    "apps/docs/content/docs/__checker-fixture__/api-reference.mdx";
  const generativeUIPage =
    "apps/docs/content/docs/(reference)/api-reference/generative-ui/components.mdx";
  const signaturePages: Record<string, string> = {
    [fluePage]: fenced(
      "const useFlueRuntimeExtras: () => FlueRuntimeExtras;",
      "const invalidExtras: FlueRuntimeExtras = 123;",
      "const convertFlueMessage: (message: FlueConversationMessage) => void;",
      'const convertFlueMessages: (message: Pick<FlueConversationMessage, "missing">) => void;',
      "const example: FlueConversationMessage = {};",
    ),
    [cloudPage]: fenced("const format: AISDKStorageFormat;"),
    [page]: [
      marker,
      fenced(
        "const unstable_createExternalMessageConversionCache: () => ExternalMessageConversionCache;",
        rootType,
        'const unstable_useTriggerPopoverRootContext: () => Pick<TriggerPopoverRootContextValue, "missing">;',
        "function useAssistantTransportState(): GenerativeUIComponent;",
        "const example: UserExternalState = {};",
        "const unknownSignature: UserExternalState;",
      ),
    ].join("\n"),
    [vuePage]: fenced(rootType),
    [vueReferencePage]: fenced(
      "function useAuiState<T>(selector: (state: AssistantState) => T): ComputedRef<T>;",
    ),
    [referencePage]: fenced(
      "function useClientResource<TMethods extends ClientMethods>(element: ResourceElement<TMethods>): { state: InferClientState<TMethods> };",
      "function getClientId(client: object): getClientId.ClientId;",
    ),
    [generativeUIPage]: [
      marker,
      fenced(
        'type GenerativeUILibrary = Pick<GenerativeUIComponent, "render">;',
      ),
    ].join("\n"),
  };

  // Compiling the workspace types dominates the cost, so these pages share one run.
  let signatureCheck: ReturnType<typeof checkTsBlocks> | undefined;
  const signatureErrorCodes = async (file: string) => {
    signatureCheck ??= checkTsBlocks(
      Object.keys(signaturePages),
      (source) => signaturePages[source]!,
    );
    await expect(signatureCheck).resolves.toHaveProperty("checkerErrors", []);
    const { results } = await signatureCheck;
    return results
      .filter((result) => result.page === file)
      .map((result) => result.errors.map((e) => e.split(" ")[1]));
  };

  it("resolves public exports and upstream types in integration signatures", async () => {
    expect(await signatureErrorCodes(fluePage)).toEqual([
      [],
      ["TS2322"],
      [],
      ["TS2344"],
      ["TS2304"],
    ]);
    expect(await signatureErrorCodes(cloudPage)).toEqual([[]]);
  }, 120_000);

  it("borrows types only for documented signatures on API reference pages", async () => {
    expect(await signatureErrorCodes(page)).toEqual([
      [],
      [],
      ["TS2344"],
      ["TS2304"],
      ["TS2304"],
      ["TS2304"],
    ]);
    expect(await signatureErrorCodes(vuePage)).toEqual([["TS2304"]]);
    expect(await signatureErrorCodes(vueReferencePage)).toEqual([[]]);
    expect(await signatureErrorCodes(referencePage)).toEqual([[], ["TS2503"]]);
    expect(await signatureErrorCodes(generativeUIPage)).toEqual([[]]);
  }, 120_000);
});
