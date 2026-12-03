import {
  ELEMENTS,
  elementRegistryName,
} from "@/components/pages/elements/registry";
import { libraryAgentPrompt } from "@/components/pages/library/agent-prompt";
import type {
  InstallBuild,
  InstallSource,
} from "@/components/pages/library/install";
import { getLibraryItems, type LibraryItem } from "@/lib/registry";

const NPM_INSTALL = "npm install ";

function isRegistryItem(item: LibraryItem) {
  return (
    item.section === "components" ||
    item.section === "utilities" ||
    item.section === "blocks" ||
    item.category === "pages-and-backends"
  );
}

function sourceOf(item: LibraryItem, command: string): InstallSource {
  if (isRegistryItem(item)) return { kind: "registry", item: item.name };
  if (command.startsWith(NPM_INSTALL))
    return {
      kind: "packages",
      packages: command.slice(NPM_INSTALL.length).split(" "),
    };
  return { kind: "command", command };
}

function buildOf(
  key: string,
  label: string,
  target: LibraryItem | undefined,
): InstallBuild | null {
  return !target || target.command === null
    ? null
    : {
        key,
        label,
        prompt: libraryAgentPrompt(target),
        source: sourceOf(target, target.command),
        runtime: key === "runtime",
      };
}

/** Each build the item installs as, the page's own first. Empty when no command installs it. */
export async function libraryInstallBuilds(
  item: LibraryItem,
): Promise<InstallBuild[]> {
  const element = isRegistryItem(item)
    ? ELEMENTS.find(
        (entry) =>
          elementRegistryName(entry) === item.name ||
          entry.standaloneItem === item.name,
      )
    : undefined;
  const runtimeName =
    element?.connection === "AUI" ? elementRegistryName(element) : undefined;
  const standaloneName = element
    ? (element.standaloneItem ??
      (runtimeName ? undefined : elementRegistryName(element)))
    : undefined;

  const siblings =
    runtimeName && standaloneName
      ? await getLibraryItems(item.section)
      : [item];
  const itemNamed = (name: string | undefined) =>
    siblings.find((entry) => entry.name === name);

  const builds = [
    buildOf("runtime", "Runtime", itemNamed(runtimeName)),
    buildOf("standalone", "Standalone", itemNamed(standaloneName)),
  ].filter((build) => build !== null);
  if (builds.length === 0) {
    const own = buildOf("item", item.title, item);
    return own ? [own] : [];
  }
  return item.name === standaloneName ? builds.reverse() : builds;
}
