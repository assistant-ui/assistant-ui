import { describe, expect, it } from "vitest";
import {
  createFileTreeForRegistryItemFiles,
  getLibraryItem,
  getLibraryItemFiles,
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
