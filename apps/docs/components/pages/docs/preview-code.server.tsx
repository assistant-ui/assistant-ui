import fs from "node:fs";
import path from "node:path";
import type { ReactNode } from "react";
import { PreviewCodeClient } from "./preview-code";
import {
  cleanupCode,
  cleanupImports,
  extractImports,
  extractUseClientDirective,
  filterRelevantImports,
  resolveFunctionSource,
} from "./preview-code-extract";
import type { LLMRenderContext } from "@/lib/get-llm-text";
import { describeDemo } from "@/lib/demo-description";
import { DEFAULT_PLATFORM } from "@/lib/constants";
import { rewritePlatformPackages } from "./platform/rewrite";

type PreviewCodeProps = {
  /** Path relative to apps/docs, e.g. "components/pages/docs/samples/select" */
  file: string;
  /** Function name to extract, e.g. "SelectScrollableSample" */
  name: string;
  children: React.ReactNode;
  /** Base UI flavored twin of children; enables the flavor switcher. */
  base?: React.ReactNode;
  /** One line saying what the demo shows; agent markdown prints it in place of the live preview. */
  description?: string;
  className?: string;
};

// The built server runs from Farm's output, which carries the app's sources
// only in the repository snapshot (scripts/repo-source-output.mts).
function appPath(file: string): string {
  return process.env.NODE_ENV === "production"
    ? path.join(
        process.cwd(),
        "generated",
        ".repo-source",
        "apps",
        "docs",
        file,
      )
    : path.join(process.cwd(), file);
}

function buildPreviewCode(file: string, name: string): string {
  const filePath = appPath(`${file}.tsx`);
  try {
    const { source, code } = resolveFunctionSource(filePath, name);
    const cleanedCode = cleanupCode(code);

    const allImports = extractImports(source);
    const relevantImports = filterRelevantImports(allImports, cleanedCode);
    const cleanedImports = cleanupImports(relevantImports);
    const useClientDirective = extractUseClientDirective(source);
    const previewCode =
      cleanedImports.length > 0
        ? `${cleanedImports.join("\n")}\n\n${cleanedCode}`
        : cleanedCode;

    return useClientDirective
      ? `${useClientDirective}\n\n${previewCode}`
      : previewCode;
  } catch {
    return `// Error reading file: ${file}`;
  }
}

export async function PreviewCode({
  file,
  name,
  children,
  base,
  className,
}: PreviewCodeProps) {
  const hasRadixVariant = fs.existsSync(appPath(`${file}.radix.tsx`));
  const code = hasRadixVariant
    ? buildPreviewCode(`${file}.radix`, name)
    : buildPreviewCode(file, name);
  const baseCode =
    base !== undefined && hasRadixVariant
      ? buildPreviewCode(file, name)
      : undefined;

  return (
    <PreviewCodeClient
      code={code}
      codeVariant={hasRadixVariant ? "radix" : "base"}
      {...(base !== undefined && { base })}
      {...(baseCode !== undefined && { baseCode })}
      {...(className && { className })}
    >
      {children}
    </PreviewCodeClient>
  );
}

// PreviewCode is imported directly in MDX, so the LLM map can't swap it; it
// carries its text variant as a `.llm` static instead. Drop the live preview,
// keep the source.
(
  PreviewCode as typeof PreviewCode & {
    llm: (props: PreviewCodeProps, ctx?: LLMRenderContext) => ReactNode;
  }
).llm = ({ file, name, description }: PreviewCodeProps, ctx) => {
  const sourceFile =
    (ctx?.flavor ?? "base") === "radix" &&
    fs.existsSync(appPath(`${file}.radix.tsx`))
      ? `${file}.radix`
      : file;

  return (
    <>
      <p>{describeDemo(name, { description })}</p>
      <p>{`Code for the ${name} demo:`}</p>
      <pre>
        <code className="language-tsx">
          {rewritePlatformPackages(
            buildPreviewCode(sourceFile, name),
            ctx?.platform ?? DEFAULT_PLATFORM,
          )}
        </code>
      </pre>
    </>
  );
};
