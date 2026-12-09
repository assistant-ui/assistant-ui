import { existsSync } from "node:fs";
import path from "node:path";
import { registry } from "../../../../registry/src/registry";
import { ELEMENT_INDEX } from "@/lib/catalog/element-index";
import {
  cssText,
  getLibraryItemFiles,
  getNativeElementSource,
  type CssTree,
  type LibraryItem,
} from "@/lib/registry";

const uiSource = (...segments: string[]) =>
  existsSync(
    path.join(
      /* turbopackIgnore: true */ process.cwd(),
      "..",
      "..",
      "packages",
      "ui",
      "src",
      "components",
      ...segments,
    ),
  );

/** The platforms a component ships on: the web always, then each twin the kit has for it. */
export async function libraryItemPlatforms(
  item: LibraryItem,
): Promise<string[]> {
  if (item.section !== "components") return [];
  if (item.category === "ui" || item.category === "kit")
    return [
      "Web",
      ...(uiSource("react-native", "ui", `${item.name}.tsx`)
        ? ["React Native"]
        : []),
    ];
  if (item.category !== "elements") return ["Web"];
  const target = (await getLibraryItemFiles(item))?.files[0]?.target;
  if (!target) return ["Web"];
  const base = path.basename(target).replace(/\.tsx?$/, "");
  return [
    "Web",
    ...((await getNativeElementSource(target)) !== null
      ? ["React Native"]
      : []),
    ...(uiSource("vue", "assistant-ui", `${base}.vue`) ? ["Vue"] : []),
  ];
}

/** Whether a component reads the assistant-ui runtime itself, where the others take props. */
export function libraryItemConnected(item: LibraryItem) {
  return (
    item.section === "components" &&
    ELEMENT_INDEX.some(
      ([, , registryItem, runtimeWired]) =>
        runtimeWired && registryItem === item.name,
    )
  );
}

/** The CSS an item adds to a project: its registry entry's variables and rules, then any stylesheet it installs. */
export async function libraryItemCss(
  item: LibraryItem,
): Promise<string | null> {
  const entry = registry.find((published) => published.name === item.name) as
    | {
        cssVars?: { theme?: CssTree; light?: CssTree; dark?: CssTree };
        css?: CssTree;
      }
    | undefined;
  const stylesheets = ((await getLibraryItemFiles(item))?.files ?? []).filter(
    (file) => file.target.endsWith(".css"),
  );
  const blocks = [
    entry?.cssVars?.theme && cssText({ "@theme inline": entry.cssVars.theme }),
    entry?.cssVars?.light && cssText({ ":root": entry.cssVars.light }),
    entry?.cssVars?.dark && cssText({ ".dark": entry.cssVars.dark }),
    entry?.css && cssText(entry.css),
    ...stylesheets.map((file) => `/* ${file.target} */\n${file.content}`),
  ].filter((block): block is string => !!block);
  return blocks.length > 0 ? blocks.join("\n\n") : null;
}
