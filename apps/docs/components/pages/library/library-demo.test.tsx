// @vitest-environment jsdom

import { existsSync } from "node:fs";
import path from "node:path";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { registry as publishedItems } from "../../../../registry/src/registry";
import { ELEMENT_DEMOS } from "@/components/pages/elements/element-demos";
import { LIBRARY_DEMOS } from "./library-demo";
import { LIBRARY_ITEM_DEMOS } from "./library-demos";

// The app directory's `next/dynamic`, as in element-demos.test.tsx.
vi.mock("next/dynamic", async () => ({
  default: (await import("next/dist/shared/lib/app-dynamic")).default,
}));
// The chunk behind the Library's `select` preview fails to load.
vi.mock("@/components/pages/docs/samples/select", () => {
  throw new Error("chunk failed to load");
});

afterEach(() => {
  cleanup();
});

const primitiveNames = new Set(
  Object.keys(LIBRARY_ITEM_DEMOS).filter((name) =>
    name.startsWith("primitive-"),
  ),
);

describe("Library demos", () => {
  it("loads every demo an item lists", () => {
    const missing = Object.values(LIBRARY_ITEM_DEMOS)
      .flat()
      .filter((demo) => !LIBRARY_DEMOS[demo.key] && !ELEMENT_DEMOS[demo.key])
      .map((demo) => demo.key);
    expect(missing).toEqual([]);
  });

  it("loads no demo that no item lists", () => {
    const listed = new Set(
      Object.values(LIBRARY_ITEM_DEMOS)
        .flat()
        .map((demo) => demo.key),
    );
    expect(
      Object.keys(LIBRARY_DEMOS).filter((key) => !listed.has(key)),
    ).toEqual([]);
  });

  it("shadows no /elements demo", () => {
    expect(
      Object.keys(LIBRARY_DEMOS).filter((key) => key in ELEMENT_DEMOS),
    ).toEqual([]);
  });

  it("gives a primitive a demo only with its docs page and Library demo", () => {
    const missing = [...primitiveNames].flatMap((name) => {
      const slug = name.replace(/^primitive-/, "");
      return [
        `content/docs/primitives/${slug}.mdx`,
        `components/pages/library/demos/primitives/${slug}.tsx`,
      ].filter((file) => !existsSync(path.join(process.cwd(), file)));
    });
    expect(missing).toEqual([]);
  });

  it("lists demos only for items the registry app publishes, the kit installs, or the kit ships as an icon", () => {
    const published = new Set(publishedItems.map((item) => item.name));
    const inKit = (name: string) =>
      ["base", "radix"].some((flavor) =>
        existsSync(
          path.join(
            process.cwd(),
            "../../packages/ui/src/components/react/ui",
            flavor,
            `${name}.tsx`,
          ),
        ),
      );
    const kitIcon = (name: string) =>
      name.endsWith("-icon") &&
      existsSync(
        path.join(
          process.cwd(),
          "../../packages/ui/src/components/react/icons",
          `${name.slice(0, -"-icon".length)}.tsx`,
        ),
      );
    const unknown = Object.keys(LIBRARY_ITEM_DEMOS).filter(
      (name) =>
        !published.has(name) &&
        !primitiveNames.has(name) &&
        !inKit(name) &&
        !kitIcon(name),
    );
    expect(unknown).toEqual([]);
  });
});

describe("LIBRARY_DEMOS", () => {
  it("leaves the page up wherever a demo whose chunk fails to load renders", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    onTestFinished(() => consoleError.mockRestore());
    const Select = LIBRARY_DEMOS.select!;

    render(
      <main>
        <Select />
        <p>The rest of the page</p>
      </main>,
    );

    expect(await screen.findByText("The rest of the page")).toBeTruthy();
    expect(screen.getByRole("main").textContent).toBe("The rest of the page");
  });
});
