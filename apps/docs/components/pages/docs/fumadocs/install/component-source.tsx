import { unstable_cache } from "@farm.js/core/cache";
import fs from "node:fs/promises";
import path from "node:path";
import { Highlight } from "@/components/shared/highlight";
import { CodeBlock } from "@/components/ui/code-block";
import { CodeCollapsible } from "@/components/pages/docs/fumadocs/code-collapsible";

type RegistryFile = {
  content: string;
  type: string;
  path: string;
  target?: string;
  sourcePath: string;
};

type RegistryItem = {
  name: string;
  type: string;
  files: RegistryFile[];
  dependencies?: string[];
  registryDependencies?: string[];
};

export type ResolvedFile = {
  name: string;
  path: string;
  content: string;
  /** Repo-root-relative location of the shipped content. */
  sourcePath: string;
};

export type ResolvedGroup = {
  files: ResolvedFile[];
  dependencies: string[];
};

export type ResolvedComponents = {
  main: ResolvedGroup;
  auiDeps: ResolvedGroup;
  shadcn: ResolvedGroup;
};

export type RegistryFlavor = "radix" | "base";

const isProduction = process.env.NODE_ENV === "production";

// The built server runs from Farm's output, which carries the repository's
// tracked files and the built registry items under generated/
// (scripts/generate-source-snapshot.mts and scripts/repo-source-output.mts).
const repoRoot = () =>
  path.join(
    process.cwd(),
    ...(isProduction ? ["generated", ".repo-source"] : ["..", ".."]),
  );
const registryItems = () =>
  path.join(
    process.cwd(),
    ...(isProduction ? ["generated", "registry"] : ["..", "registry", "dist"]),
  );

const RADIX_IMPORT = /(?:from|import)\s*\(?\s*["'](?:radix-ui["']|@radix-ui\/)/;

async function readFile(filePath: string): Promise<string | null> {
  try {
    return await fs.readFile(filePath, "utf-8");
  } catch {
    return null;
  }
}

const readLocalRegistry = unstable_cache(
  async function readLocalRegistry(
    name: string,
    flavor: RegistryFlavor,
  ): Promise<RegistryItem | null> {
    const localPath = path.join(
      registryItems(),
      flavor === "base" ? "base" : ".",
      `${name}.json`,
    );

    try {
      const content = await fs.readFile(localPath, "utf-8");
      return JSON.parse(content) as RegistryItem;
    } catch {
      return null;
    }
  },
  [
    "components/pages/docs/fumadocs/install/component-source.tsx#readLocalRegistry",
  ],
  { revalidate: false },
);

const readLocalShadcnComponent = unstable_cache(
  async function readLocalShadcnComponent(
    name: string,
    flavor: RegistryFlavor,
  ): Promise<{ content: string; sourcePath: string } | null> {
    const radixSourcePath = `packages/ui/src/components/react/ui/radix/${name}.tsx`;
    const uiPath = path.join(repoRoot(), radixSourcePath);

    if (flavor === "base") {
      const baseSourcePath = `packages/ui/src/components/react/ui/base/${name}.tsx`;
      const vendoredContent = await readFile(
        path.join(repoRoot(), baseSourcePath),
      );
      if (vendoredContent !== null) {
        return { content: vendoredContent, sourcePath: baseSourcePath };
      }

      const fallbackContent = await readFile(uiPath);
      return fallbackContent !== null && !RADIX_IMPORT.test(fallbackContent)
        ? {
            content: fallbackContent.replaceAll(
              "@/components/ui/radix/",
              "@/components/ui/",
            ),
            sourcePath: radixSourcePath,
          }
        : null;
    }

    const radixContent = await readFile(uiPath);
    return radixContent !== null
      ? {
          content: radixContent.replaceAll(
            "@/components/ui/radix/",
            "@/components/ui/",
          ),
          sourcePath: radixSourcePath,
        }
      : null;
  },
  [
    "components/pages/docs/fumadocs/install/component-source.tsx#readLocalShadcnComponent",
  ],
  { revalidate: false },
);

function parseRegistryDependency(dep: string): {
  source: "assistant-ui" | "shadcn";
  name: string;
} {
  if (dep.startsWith("https://r.assistant-ui.com/")) {
    return {
      source: "assistant-ui",
      name: dep
        .replace("https://r.assistant-ui.com/", "")
        .replace(/^base\//, "")
        .replace(".json", ""),
    };
  }
  return { source: "shadcn", name: dep };
}

const PRIMITIVE_BACKED_SHADCN = new Set([
  "button",
  "tooltip",
  "collapsible",
  "dialog",
  "popover",
  "dropdown-menu",
  "avatar",
  "select",
  "separator",
  "tabs",
  "toggle",
  "toggle-group",
  "checkbox",
  "label",
  "progress",
  "slider",
  "switch",
  "scroll-area",
  "context-menu",
  "alert-dialog",
  "hover-card",
  "menubar",
  "navigation-menu",
  "radio-group",
  "accordion",
  "aspect-ratio",
  "sidebar",
]);

const NEUTRAL_SHADCN_DEPENDENCIES: Record<string, string[]> = {
  form: ["react-hook-form", "@hookform/resolvers", "zod"],
  resizable: ["react-resizable-panels"],
  sonner: ["sonner"],
  drawer: ["vaul"],
  carousel: ["embla-carousel-react"],
  "input-otp": ["input-otp"],
};

function shadcnDependencies(
  name: string,
  flavor: RegistryFlavor,
): string[] | undefined {
  if (PRIMITIVE_BACKED_SHADCN.has(name)) {
    return flavor === "base" ? ["@base-ui/react"] : ["radix-ui"];
  }
  return NEUTRAL_SHADCN_DEPENDENCIES[name];
}

export async function resolveAllComponents(
  components: string[],
  flavor: RegistryFlavor = "base",
): Promise<ResolvedComponents> {
  const visited = new Set<string>();
  const mainNpmDeps = new Set<string>();
  const auiNpmDeps = new Set<string>();
  const shadcnNpmDeps = new Set<string>();

  const result: ResolvedComponents = {
    main: { files: [], dependencies: [] },
    auiDeps: { files: [], dependencies: [] },
    shadcn: { files: [], dependencies: [] },
  };

  async function resolveAssistantUI(
    name: string,
    isMain: boolean,
  ): Promise<void> {
    const key = `assistant-ui:${name}`;
    if (visited.has(key)) return;
    visited.add(key);

    const item = await readLocalRegistry(name, flavor);
    if (!item) return;

    if (item.dependencies) {
      for (const dep of item.dependencies) {
        if (isMain) {
          mainNpmDeps.add(dep);
        } else {
          auiNpmDeps.add(dep);
        }
      }
    }

    if (item.files) {
      for (const file of item.files) {
        const filePath = file.target ?? file.path;
        if (filePath === "lib/utils.ts") continue;

        const targetGroup = isMain ? result.main : result.auiDeps;
        targetGroup.files.push({
          name,
          path: filePath,
          content: file.content,
          sourcePath: file.sourcePath,
        });
      }
    }

    if (item.registryDependencies) {
      for (const dep of item.registryDependencies) {
        const parsed = parseRegistryDependency(dep);
        if (parsed.source === "assistant-ui") {
          await resolveAssistantUI(parsed.name, false);
        } else {
          await resolveShadcn(parsed.name);
        }
      }
    }
  }

  async function resolveShadcn(name: string): Promise<void> {
    const key = `shadcn:${name}`;
    if (visited.has(key)) return;
    visited.add(key);

    const local = await readLocalShadcnComponent(name, flavor);
    if (!local) return;

    const deps = shadcnDependencies(name, flavor);
    if (deps) {
      for (const dep of deps) {
        shadcnNpmDeps.add(dep);
      }
    }

    result.shadcn.files.push({
      name,
      path: `components/ui/${name}.tsx`,
      content: local.content,
      sourcePath: local.sourcePath,
    });
  }

  for (const component of components) {
    await resolveAssistantUI(component, true);
  }

  const ignoredDeps = new Set(["clsx", "tailwind-merge", "lucide-react"]);

  result.main.dependencies = Array.from(mainNpmDeps)
    .filter((dep) => !ignoredDeps.has(dep))
    .sort();
  result.auiDeps.dependencies = Array.from(auiNpmDeps)
    .filter((dep) => !ignoredDeps.has(dep))
    .sort();
  result.shadcn.dependencies = Array.from(shadcnNpmDeps)
    .filter((dep) => !ignoredDeps.has(dep))
    .sort();

  return result;
}

/**
 * The source travels to the client once, as the highlighter's input. The copy
 * button reads the rendered code instead of taking its own copy, because these
 * files run to tens of kilobytes and a page can list a dozen of them per
 * flavor.
 */
function SourceBlock({
  title,
  path: filePath,
  content,
  collapsible,
}: {
  title: string;
  path: string;
  content: string;
  collapsible: boolean;
}) {
  const code = content.replaceAll("export default", "export");
  const lang = (filePath.split(".").pop() ?? "tsx") as "tsx" | "ts" | "js";

  const block = (
    <CodeBlock title={title} viewportClassName="max-h-[450px]">
      <Highlight language={lang} code={code} />
    </CodeBlock>
  );

  return collapsible ? <CodeCollapsible>{block}</CodeCollapsible> : block;
}

export async function ComponentSource({
  name,
  title,
  collapsible = true,
  flavor = "base",
}: {
  name: string;
  title?: string;
  collapsible?: boolean;
  flavor?: RegistryFlavor;
}) {
  const item = await readLocalRegistry(name, flavor);

  if (!item?.files?.[0]?.content) {
    return (
      <div className="border-destructive bg-destructive/10 text-destructive rounded-md border p-4 text-sm">
        Component &quot;{name}&quot; not found in registry
      </div>
    );
  }

  const filePath = item.files[0].target ?? item.files[0].path;
  return (
    <SourceBlock
      title={title ?? filePath}
      path={filePath}
      content={item.files[0].content}
      collapsible={collapsible}
    />
  );
}

export function ComponentSourceFromFile({
  file,
  collapsible = true,
}: {
  file: Pick<ResolvedFile, "name" | "path" | "content">;
  collapsible?: boolean;
}) {
  return (
    <SourceBlock
      title={file.path}
      path={file.path}
      content={file.content}
      collapsible={collapsible}
    />
  );
}
