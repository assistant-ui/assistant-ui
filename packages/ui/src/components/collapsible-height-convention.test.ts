// @vitest-environment node
/// <reference types="node" />

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
const elements = join(here, "react/assistant-ui/elements");

// Base UI publishes --collapsible-panel-height and Radix publishes
// --radix-collapsible-content-height, so a file that reads only one of them
// sizes panels under only one flavor. The collapsible-down/up keyframes read both.
const readsOneFlavorHeight = (source: string) =>
  source.includes("--collapsible-panel-height") !==
  source.includes("--radix-collapsible-content-height");

it("elements shared by both flavors never size a panel from one flavor's height variable", () => {
  const offenders = readdirSync(elements).filter(
    (file) =>
      file.endsWith(".tsx") &&
      !file.endsWith(".test.tsx") &&
      !file.endsWith(".radix.tsx") &&
      !existsSync(join(elements, file.replace(/\.tsx$/, ".radix.tsx"))) &&
      readsOneFlavorHeight(readFileSync(join(elements, file), "utf8")),
  );

  expect(offenders).toEqual([]);
});
