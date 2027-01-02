/// <reference types="node" />
import { readdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { compile } from "tailwindcss";
import { expect, it } from "vitest";

// Tailwind's `divide-*` and `space-*` end in a bare `:not(:last-child)`, so
// every parent on the page depends on which child is its last. WebKit then
// restyles the whole run when a response's popover joins or leaves the body.
it("uses no class that makes every parent depend on its last child", async () => {
  const files = (await readdir(import.meta.dirname)).filter(
    (name) => /\.tsx?$/.test(name) && !name.includes(".test."),
  );
  const sources = await Promise.all(
    files.map((name) => readFile(`${import.meta.dirname}/${name}`, "utf8")),
  );
  const { build } = await compile(
    await readFile(
      createRequire(import.meta.url).resolve("tailwindcss/index.css"),
      "utf8",
    ),
  );
  const css = build(sources.flatMap((source) => source.split(/[\s"'`]+/)));
  expect(css).toContain(".flex {");
  expect(css).not.toContain("> :not(:last-child)");
});
