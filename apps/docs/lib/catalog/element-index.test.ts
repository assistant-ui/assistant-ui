import { readdirSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { registry } from "../../../registry/src/registry";
import {
  ELEMENTS,
  elementRegistryName,
} from "@/components/pages/elements/registry";
import { ELEMENT_INDEX } from "./element-index";

it("mirrors every static element that has a page", () => {
  const pages = new Set(
    readdirSync(join(process.cwd(), "content/elements")).map((file) =>
      file.replace(/\.mdx$/, ""),
    ),
  );
  expect(ELEMENT_INDEX).toEqual(
    ELEMENTS.filter((entry) => !entry.generative && pages.has(entry.slug)).map(
      (entry) => [
        entry.slug,
        entry.title,
        elementRegistryName(entry),
        entry.connection === "AUI",
      ],
    ),
  );
});

it("names only items the registry can install", () => {
  const installable = new Set(registry.map((item) => item.name));
  expect(
    ELEMENT_INDEX.map(([, , item]) => item).filter(
      (item) => !installable.has(item),
    ),
  ).toEqual([]);
});
