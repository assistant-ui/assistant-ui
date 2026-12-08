import { BLOCK_LOOKS } from "@/components/pages/library/blocks/blocks";
import type { CheckGroup } from "@/components/pages/library/checks/element-checks";
import { hasLibraryStates } from "@/components/pages/library/demos/states";
import type { InstallBuild } from "@/components/pages/library/install";
import type { SidebarItem } from "@/components/pages/library/library-sidebar";
import { WIRED_LOOKS } from "@/components/pages/library/demos/wired/wired";
import { libraryItemPlatforms } from "@/components/pages/library/item-extras";
import { getLibraryItemUpdatedAt, type LibraryItem } from "@/lib/registry";

const isWired = (name: string) => name.startsWith("wired/");

/** The kinds of demo an item shows, as the viewer's Mode, Look and State rows offer them. */
async function demoKinds(item: LibraryItem): Promise<string[]> {
  const { examples } = item;
  if (examples.length === 0) return ["No demo"];
  const kinds: string[] = [];
  if (examples.filter((example) => !isWired(example.name)).length > 1)
    kinds.push("Variants");
  if (examples.some((example) => isWired(example.name))) kinds.push("Wired");
  if (
    examples.some(
      (example) =>
        (WIRED_LOOKS[example.name] ?? BLOCK_LOOKS[example.name] ?? []).length >
        1,
    )
  )
    kinds.push("Looks");
  const slug = examples[0]!.name.split("/")[0]!;
  if (hasLibraryStates(slug)) kinds.push("States");
  return kinds;
}

/** What the Library's filters and sort read from an item, beyond its title and group. */
export async function sidebarFacets(
  item: LibraryItem,
  builds: readonly InstallBuild[],
  checks: readonly CheckGroup[],
): Promise<
  Required<
    Pick<
      SidebarItem,
      | "demoKinds"
      | "platforms"
      | "buildKinds"
      | "usedIn"
      | "checkResults"
      | "updatedAt"
    >
  >
> {
  return {
    demoKinds: await demoKinds(item),
    platforms: await libraryItemPlatforms(item),
    buildKinds: builds
      .filter((build) => build.key !== "item")
      .map((build) => build.label),
    usedIn: (item.related ?? []).some((group) => group.label === "Used in"),
    checkResults:
      checks.length > 0
        ? checks.flatMap((group) =>
            group.items.map((check) => ({
              group: group.label,
              label: check.label,
              pass: check.found.length === 0,
            })),
          )
        : null,
    updatedAt: await getLibraryItemUpdatedAt(item.name),
  };
}
