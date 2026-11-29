import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  createFileTreeForRegistryItemFiles,
  getLibraryItem,
  getLibraryItemFiles,
  getLibraryItems,
} from "./registry";

describe("getLibraryItemFiles", () => {
  it("lists registry dependency files and the demo for an element", async () => {
    const item = await getLibraryItem("components", "elements-loading-state");
    expect(item).toBeDefined();

    const files = await getLibraryItemFiles(item!);
    expect(files).not.toBeNull();
    const targets = files!.files.map((file) => file.target);

    expect(targets).toContain(
      "components/assistant-ui/elements/loading-state.tsx",
    );
    expect(targets).toContain("components/assistant-ui/elements/surfaces.tsx");
    expect(targets).toContain("demo/loading-state.tsx");

    const tree = createFileTreeForRegistryItemFiles(files!.files);
    expect(tree.some((node) => node.name === "demo")).toBe(true);
    expect(tree.some((node) => node.name === "components")).toBe(true);
  });
});

describe("example screenshots", () => {
  it("points a starter at a still in public/screenshot when one exists", async () => {
    const items = await getLibraryItems("examples");
    const shots = Object.fromEntries(
      items.flatMap((item) =>
        item.screenshot ? [[item.name, item.screenshot]] : [],
      ),
    );

    expect(shots).toEqual({
      langchain: "/screenshot/chat-langchain.png",
      "with-article-assistant": "/screenshot/examples/article-assistant.png",
      "with-artifacts": "/screenshot/examples/artifacts.png",
      "with-expo": "/screenshot/examples/expo.png",
      "with-generative-ui": "/screenshot/examples/generative-ui.png",
      "with-interactables": "/screenshot/examples/interactables.png",
      "with-react-hook-form": "/screenshot/examples/form-demo.png",
    });
    for (const src of Object.values(shots)) {
      expect(existsSync(path.join(process.cwd(), "public", src.slice(1)))).toBe(
        true,
      );
    }
  });
});
