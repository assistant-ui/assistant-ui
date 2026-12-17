import { registry as atifUiRegistry } from "@/components/ui-libs/atif-ui/registry";
import type { UiLibRegistry } from "@/components/ui-libs/types";

/**
 * UI libraries built on the elements family that keep a gallery of their own
 * at /ui/<id>, apart from /elements: their items install under their own
 * prefix, and neither the elements registry nor the site nav lists them.
 * /oss is the one page that links to each gallery.
 */
export interface UiLib {
  id: string;
  title: string;
  description: string;
  /** Every registry item of the library starts with this. */
  registryPrefix: string;
  /** Where the source lives, from the repository root. */
  path: string;
  registry: UiLibRegistry;
}

export const UI_LIBS = [
  {
    id: "atif-ui",
    title: "atif-ui",
    description:
      "Render any agent run recorded in ATIF v2.0 as a chat: the prompt, then every word, thought, and tool call of the agent.",
    registryPrefix: "atif-ui-",
    path: "packages/ui/src/components/react/assistant-ui/atif-ui",
    registry: atifUiRegistry,
  },
] as const satisfies readonly UiLib[];

export type UiLibId = (typeof UI_LIBS)[number]["id"];

export function getUiLib(id: string): UiLib | undefined {
  return UI_LIBS.find((lib) => lib.id === id);
}

export function uiLibRegistryName(lib: UiLib, slug: string): string {
  return `${lib.registryPrefix}${slug}`;
}
