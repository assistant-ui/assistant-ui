import { agentSetupPrompt } from "@/lib/agent-setup-prompt";
import { ELEMENT_INDEX } from "@/lib/catalog/element-index";
import { elementProductSlug } from "@/lib/catalog/products/elements";
import { BASE_URL } from "@/lib/constants";
import type { LibraryItem } from "@/lib/registry";

/** The setup product behind each registry item an element installs. Where elements share an item, the first one listed stands for it. */
const ELEMENT_PRODUCTS = new Map<string, string>();
for (const [slug, , registryItem] of ELEMENT_INDEX) {
  if (!ELEMENT_PRODUCTS.has(registryItem))
    ELEMENT_PRODUCTS.set(registryItem, elementProductSlug(slug));
}

/** What a reader pastes into a coding agent to get the item. Null when no command installs it. */
export function libraryAgentPrompt(item: LibraryItem): string | null {
  if (item.command === null) return null;

  const product =
    item.category === "elements" ? ELEMENT_PRODUCTS.get(item.name) : undefined;
  if (product !== undefined) return agentSetupPrompt([product]);

  const run = `with \`${item.command}\``;
  if (item.section === "skills")
    return `install the assistant-ui ${item.title} skill ${run}`;
  if (item.section === "examples" && item.category !== "pages-and-backends")
    return `create a new project from the assistant-ui ${item.title} ${item.category === "templates" ? "template" : "example"} ${run}`;
  if (item.category === "primitives" && item.link)
    return `build with the assistant-ui ${item.title} primitive: install it ${run} and follow ${new URL(`${item.link.href}.md`, BASE_URL).href}`;
  return `add ${item.title} from assistant-ui to this project ${run}`;
}
