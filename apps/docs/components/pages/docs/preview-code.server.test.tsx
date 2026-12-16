import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { ReactElement, ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PreviewCode } from "./preview-code.server";
import type { LLMRenderContext } from "@/lib/get-llm-text";

const PreviewCodeClient = vi.hoisted(() => () => null);

vi.mock("./preview-code", () => ({
  PreviewCodeClient,
}));

type PreviewCodeElement = ReactElement<{
  code: string;
  baseCode?: string;
}>;

const PreviewCodeLLM = (
  PreviewCode as typeof PreviewCode & {
    llm: (
      props: Parameters<typeof PreviewCode>[0],
      ctx?: LLMRenderContext,
    ) => ReactNode;
  }
).llm;

async function getPreviewCode(
  file: string,
  name: string,
): Promise<PreviewCodeElement["props"]> {
  const element = (await PreviewCode({
    file,
    name,
    children: null,
    base: null,
  })) as PreviewCodeElement;
  return element.props;
}

describe("PreviewCode", () => {
  it("keeps a leading client directive in the extracted snippet", async () => {
    const { code, baseCode } = await getPreviewCode(
      "components/pages/docs/samples/badge",
      "BadgeAnimatedSample",
    );

    expect(code.startsWith('"use client";\n\n')).toBe(true);
    expect(baseCode?.startsWith('"use client";\n\n')).toBe(true);
    expect(code).toContain('import { useEffect, useState } from "react";');
    expect(code).toContain("function BadgeAnimatedSample()");
  });

  it("does not add a client directive to directive-free samples", async () => {
    const { code } = await getPreviewCode(
      "components/pages/docs/samples/mermaid",
      "MermaidSample",
    );

    expect(code).not.toMatch(/^["']use client["'];?/);
    expect(code).toContain(
      'import { renderMermaidSVG } from "beautiful-mermaid";',
    );
    expect(code).toContain("function MermaidSample()");
  });

  it("keeps an import the sample binds under an inline type specifier", async () => {
    const { code } = await getPreviewCode(
      "components/pages/design/specimens",
      "TooltipSpecimen",
    );

    expect(code).toContain('import { useState, type ReactNode } from "react";');
    expect(code).toContain("): ReactNode {");
  });

  it.each([
    "KbdSpecimen",
    "SkeletonSpecimen",
    "SkeletonCardSpecimen",
    "CalloutSpecimen",
    "CalloutTitledSpecimen",
    "StepsSpecimen",
    "CodeBlockSpecimen",
    "CodeBlockBareSpecimen",
    "TableSpecimen",
    "DefinitionListSpecimen",
  ])("reads the shared %s source for both flavors", async (name) => {
    const { code, baseCode } = await getPreviewCode(
      "components/pages/design/specimens",
      name,
    );

    expect(code).toContain(`function ${name}(`);
    expect(code).not.toContain("Could not find function");
    expect(baseCode).toBe(code);
  });

  it("shows the defining module's valid imports for shared specimens", async () => {
    const { code, baseCode } = await getPreviewCode(
      "components/pages/design/specimens",
      "CalloutSpecimen",
    );

    expect(code).toContain(
      'import { Callout } from "@/components/ui/callout";',
    );
    expect(baseCode).toBe(code);
  });

  it("keeps only the type import used by the preview function", async () => {
    const { code } = await getPreviewCode(
      "components/pages/docs/samples/tool-ui/custom-renderer",
      "WeatherToolUI",
    );

    expect(code).toContain(
      'import type { ToolCallMessagePartProps } from "@assistant-ui/react";',
    );
    expect(code).not.toContain("AssistantRuntime");
  });

  it.each([
    ["rn", "@assistant-ui/react-native"],
    ["ink", "@assistant-ui/react-ink"],
  ] as const)(
    "rewrites LLM preview imports for %s",
    (platform, packageName) => {
      const markup = renderToStaticMarkup(
        PreviewCodeLLM(
          {
            file: "components/pages/docs/samples/tool-ui/custom-renderer",
            name: "WeatherToolUI",
            children: null,
          },
          { flavor: "base", platform },
        ),
      );

      expect(markup).toContain(packageName);
      expect(markup).not.toContain("@assistant-ui/react&quot;");
    },
  );
});

describe("PreviewCode in production", () => {
  let root: string | undefined;

  afterEach(async () => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    if (root) await rm(root, { recursive: true, force: true });
    root = undefined;
  });

  // A deployed function's working directory is its own root, where
  // scripts/repo-source-output.mts puts generated/; the app's sources are not there.
  it("reads the sample from the repository snapshot", async () => {
    root = await mkdtemp(path.join(tmpdir(), "preview-code-"));
    const sample = path.join(
      root,
      "generated/.repo-source/apps/docs/components/samples/demo.tsx",
    );
    await mkdir(path.dirname(sample), { recursive: true });
    await writeFile(
      sample,
      "export function DemoSample() {\n  return null;\n}\n",
    );
    vi.stubEnv("NODE_ENV", "production");
    vi.spyOn(process, "cwd").mockReturnValue(root);

    const { code } = await getPreviewCode(
      "components/samples/demo",
      "DemoSample",
    );

    expect(code).toContain("function DemoSample()");
  });
});
