import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { registry } from "../../registry/src/registry";
import {
  ELEMENTS,
  elementRegistryName,
} from "@/components/pages/elements/registry";
import { ELEMENT_INDEX } from "./catalog/element-index";
import { OSS_PROJECTS } from "./oss";
import { UI_LIBS, getUiLib, uiLibRegistryName } from "./ui-libs";

const installable = new Set(registry.map((item) => item.name));

describe.each(UI_LIBS.map((lib) => [lib.id, lib] as const))("%s", (id, lib) => {
  it("installs every entry under its own prefix, with a page for each", async () => {
    const { sections } = await lib.registry();
    const slugs = sections.flatMap((section) =>
      section.elements.map((entry) => entry.slug),
    );
    expect(slugs.length).toBeGreaterThan(0);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) {
      expect(installable, slug).toContain(uiLibRegistryName(lib, slug));
    }
    const pages = readdirSync(join(process.cwd(), "content/ui-libs", id)).map(
      (file) => file.replace(/\.mdx$/, ""),
    );
    expect(pages.sort()).toEqual([...slugs].sort());
  });

  it("stays out of the elements catalog", () => {
    const named = (name: string) => name.startsWith(lib.registryPrefix);
    expect(ELEMENTS.map(elementRegistryName).filter(named)).toEqual([]);
    expect(ELEMENT_INDEX.map(([, , item]) => item).filter(named)).toEqual([]);
  });

  it("is linked from /oss when listed there", () => {
    const project = OSS_PROJECTS.find((entry) => entry.id === id);
    if (lib.listed === "oss") expect(project?.site).toBe(`/ui/${id}`);
    else expect(project).toBeUndefined();
  });
});

it("finds a library by id", () => {
  expect(getUiLib("atif-ui")?.registryPrefix).toBe("atif-ui-");
  expect(getUiLib("elements")).toBeUndefined();
});
