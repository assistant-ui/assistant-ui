import * as fs from "node:fs";
import * as path from "node:path";

const REGISTRY_BASE_URL = "https://r.assistant-ui.com";
export const SHARED_REGISTRY_ITEMS = new Set(["utils"]);

export function detectRegistryPlatform(cwd: string): "web" | "native" {
  try {
    const packageJsonPath = path.join(cwd, "package.json");
    const packageJson = JSON.parse(
      fs.readFileSync(packageJsonPath, "utf8"),
    ) as {
      dependencies?: unknown;
      devDependencies?: unknown;
    };
    const dependencyGroups = [
      packageJson.dependencies,
      packageJson.devDependencies,
    ];

    return dependencyGroups.some(
      (dependencies) =>
        typeof dependencies === "object" &&
        dependencies !== null &&
        Object.hasOwn(dependencies, "react-native"),
    )
      ? "native"
      : "web";
  } catch {
    return "web";
  }
}

export function getComponentsJsonStyle(cwd: string): string | undefined {
  try {
    const configPath = path.join(cwd, "components.json");
    const config = JSON.parse(fs.readFileSync(configPath, "utf8")) as {
      style?: unknown;
    };

    return typeof config.style === "string" ? config.style : undefined;
  } catch {
    return undefined;
  }
}

export function resolveQuickStartRegistryUrl(style?: string): string {
  // The shadcn CLI appends a literal /json segment to fetched URLs containing
  // /chat/b/ unless they already end with it, so this item must use the direct
  // tree URLs rather than the /styles/ template.
  if (style === undefined || style.startsWith("base-")) {
    return `${REGISTRY_BASE_URL}/base/chat/b/ai-sdk-quick-start/json`;
  }

  return `${REGISTRY_BASE_URL}/chat/b/ai-sdk-quick-start/json`;
}

export function resolveRegistryItemUrl(
  component: string,
  style?: string,
  platform: "web" | "native" = "web",
): string {
  if (platform === "native") {
    return SHARED_REGISTRY_ITEMS.has(component)
      ? `${REGISTRY_BASE_URL}/${encodeURIComponent(component)}.json`
      : `${REGISTRY_BASE_URL}/native/${encodeURIComponent(component)}.json`;
  }

  if (style === undefined) {
    return `${REGISTRY_BASE_URL}/base/${encodeURIComponent(component)}.json`;
  }

  const registryUrl = style.startsWith("base-")
    ? `${REGISTRY_BASE_URL}/styles/${encodeURIComponent(style)}`
    : REGISTRY_BASE_URL;

  return `${registryUrl}/${encodeURIComponent(component)}.json`;
}

/**
 * True when shadcn installs every item at `urls` in a project without a
 * components.json. For any other item it asks whether to create one, and
 * exits with code 0 and nothing added when its input ends before an answer.
 */
export async function installsWithoutConfig(urls: string[]): Promise<boolean> {
  try {
    const types = await Promise.all(
      urls.map(async (url) => {
        const item = (await (await fetch(url)).json()) as { type?: unknown };
        return item.type;
      }),
    );
    return types.every(
      (type) => type === "registry:item" || type === "registry:file",
    );
  } catch {
    return false;
  }
}
