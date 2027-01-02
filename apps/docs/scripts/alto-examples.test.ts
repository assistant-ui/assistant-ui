import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import { getAltoExamples } from "../lib/examples";

// lib/examples.ts names the examples the docs run as Alto apps. Each is a
// workspace devDependency of the docs, so Vercel installs it with the docs;
// nothing else lists them.
const docs = resolve(import.meta.dirname, "..");
const readJson = (file: string) =>
  JSON.parse(readFileSync(resolve(docs, file), "utf8")) as {
    name: string;
    scripts?: Record<string, string>;
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
const names = getAltoExamples();

it("makes each Alto example a workspace devDependency of the docs", () => {
  const { devDependencies = {} } = readJson("package.json");
  for (const name of names) {
    expect(devDependencies[name], `apps/docs/package.json ${name}`).toBe(
      "workspace:*",
    );
    expect(readJson(`../../examples/${name}/package.json`).name).toBe(name);
  }
});

// The docs' typecheck, tests and dev depend on `^build:dependency`, which is
// each dependency's `build` (root turbo.json). An example overrides it to
// build only what it imports, since those tasks never use the example's own
// `next build`.
it("keeps each Alto example's own build out of the docs' other tasks", () => {
  for (const name of names) {
    const turbo = JSON.parse(
      readFileSync(resolve(docs, `../../examples/${name}/turbo.json`), "utf8"),
    ) as { tasks?: Record<string, { dependsOn?: string[] }> };
    expect(turbo.tasks?.["build:dependency"]?.dependsOn, name).toEqual([
      "^build",
    ]);
  }
});

// The examples are create-CLI templates: scripts/build-alto-examples.mjs
// builds them with Alto's adapter from outside, so a scaffolded app carries
// nothing it doesn't need.
it("keeps the docs' Alto build out of each example", () => {
  for (const name of names) {
    const pkg = readJson(`../../examples/${name}/package.json`);
    expect(Object.keys(pkg.scripts ?? {}), name).not.toContain("build:alto");
    expect(
      { ...pkg.dependencies, ...pkg.devDependencies },
      name,
    ).not.toHaveProperty("@alto-os/sdk");
    expect(
      existsSync(resolve(docs, `../../examples/${name}/scripts/pack-alto.mjs`)),
      name,
    ).toBe(false);
  }
});

// Alto passes the docs theme to an example only as its `prefers-color-scheme`.
it("styles each Alto example's dark mode by color scheme, not by class", () => {
  for (const name of names) {
    const css = readFileSync(
      resolve(docs, `../../examples/${name}/app/globals.css`),
      "utf8",
    );
    expect(css, name).toContain(
      "@custom-variant dark (@media (prefers-color-scheme: dark));",
    );
    expect(css, name).not.toMatch(/\.dark\b/);
  }
});
