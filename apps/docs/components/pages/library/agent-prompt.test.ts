import { describe, expect, it } from "vitest";
import type { LibraryItem } from "@/lib/registry";
import { libraryAgentPrompt } from "./agent-prompt";

const item = (overrides: Partial<LibraryItem>): LibraryItem => ({
  name: "thread",
  slug: "thread",
  title: "Thread",
  description: "",
  category: "elements",
  theme: null,
  section: "components",
  command: "npx assistant-ui@latest add thread",
  examples: [],
  ...overrides,
});

describe("libraryAgentPrompt", () => {
  it("hands an element in the setup catalog to the guided setup", () => {
    expect(
      libraryAgentPrompt(
        item({
          name: "elements-loading-state",
          command: "npx assistant-ui@latest add elements-loading-state",
        }),
      ),
    ).toBe(
      "install and set up assistant-ui with `npx assistant-ui@latest setup --products elements/loading-state`",
    );
  });

  it("sets up the composer for the registry item its variants share", () => {
    expect(
      libraryAgentPrompt(
        item({
          name: "elements-composer",
          command: "npx assistant-ui@latest add elements-composer",
        }),
      ),
    ).toBe(
      "install and set up assistant-ui with `npx assistant-ui@latest setup --products elements/composer`",
    );
  });

  it("names the item and its own command when the setup catalog has no entry for it", () => {
    expect(libraryAgentPrompt(item({ category: "hooks" }))).toBe(
      "add Thread from assistant-ui to this project with `npx assistant-ui@latest add thread`",
    );
    expect(
      libraryAgentPrompt(
        item({
          name: "setup",
          title: "setup",
          category: "skills",
          section: "skills",
          command: "npx skills add assistant-ui/skills --skill setup",
        }),
      ),
    ).toBe(
      "install the assistant-ui setup skill with `npx skills add assistant-ui/skills --skill setup`",
    );
    expect(
      libraryAgentPrompt(
        item({
          name: "with-ag-ui",
          title: "AG-UI",
          category: "example-apps",
          section: "examples",
          command: "npx assistant-ui@latest create -e with-ag-ui",
        }),
      ),
    ).toBe(
      "create a new project from the assistant-ui AG-UI example with `npx assistant-ui@latest create -e with-ag-ui`",
    );
  });

  it("points a primitive at its docs page as markdown", () => {
    expect(
      libraryAgentPrompt(
        item({
          name: "primitive-thread",
          category: "primitives",
          command: "npm install @assistant-ui/react",
          link: { label: "Docs", href: "/docs/primitives/thread" },
        }),
      ),
    ).toBe(
      "build with the assistant-ui Thread primitive: install it with `npm install @assistant-ui/react` and follow https://www.assistant-ui.com/docs/primitives/thread.md",
    );
  });

  it("offers no prompt for an item no command installs", () => {
    expect(libraryAgentPrompt(item({ command: null }))).toBeNull();
  });
});
