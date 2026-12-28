import {
  elementRegistryName,
  getElement,
} from "@/components/pages/elements/registry";
import { ELEMENT_DEMOS } from "@/components/pages/elements/element-demos";
import { expect, it } from "vitest";
import { registry } from "../../../registry/src/registry";
import { CATALOG_ITEMS } from "./index";
import { assistantUi } from "./products/assistant-ui";

it("previews every product with an element that has a demo", () => {
  const previews = CATALOG_ITEMS.flatMap((item) =>
    item.preview === undefined ? [] : [item.preview],
  );
  expect(previews.length).toBeGreaterThan(0);
  expect(
    previews.filter((slug) => !getElement(slug) || !ELEMENT_DEMOS[slug]),
  ).toEqual([]);
});

it("lists in the bundle exactly the elements the thread installs", () => {
  const thread = registry.find((item) => item.name === "thread");
  const installed = [
    "thread",
    ...(thread?.registryDependencies ?? []).flatMap((dependency) => {
      const name = dependency.match(
        /^https:\/\/r\.assistant-ui\.com\/(.+)\.json$/,
      )?.[1];
      return name === undefined ? [] : [name];
    }),
  ];
  expect(
    (assistantUi.bundle ?? [])
      .map((slug) => {
        const element = getElement(slug);
        if (!element) throw new Error(`Unknown bundle element: ${slug}`);
        return elementRegistryName(element);
      })
      .sort(),
  ).toEqual(installed.sort());
});
