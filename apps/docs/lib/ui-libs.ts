import type { UiLibRegistry } from "@/components/ui-libs/types";

/**
 * UI libraries built on the elements family that keep a gallery of their own
 * at /ui/<id>, apart from /elements: their items install under their own
 * prefix, and neither the elements registry nor the site nav lists them.
 * `listed` names the one page that links to the gallery.
 */
export interface UiLib {
  id: string;
  title: string;
  description: string;
  /** Every registry item of the library starts with this. */
  registryPrefix: string;
  /** Where the source lives, from the repository root. */
  path: string;
  listed?: "oss";
  registry: () => Promise<UiLibRegistry>;
}

export const UI_LIBS = [
  {
    id: "atif-ui",
    title: "atif-ui",
    description:
      "Blocks that render any agent run recorded in ATIF v2.0: the transcript, a summary, and a timeline.",
    registryPrefix: "atif-ui-",
    path: "packages/ui/src/components/react/assistant-ui/atif-ui",
    listed: "oss",
    registry: () =>
      import("@/components/ui-libs/atif-ui/registry").then((m) => m.registry),
  },
] as const satisfies readonly UiLib[];

export type UiLibId = (typeof UI_LIBS)[number]["id"];

export function getUiLib(id: string): UiLib | undefined {
  return UI_LIBS.find((lib) => lib.id === id);
}

export function uiLibRegistryName(lib: UiLib, slug: string): string {
  return `${lib.registryPrefix}${slug}`;
}
