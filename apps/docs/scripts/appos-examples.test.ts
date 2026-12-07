import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import { getAppOSExamples } from "../lib/examples";

// lib/examples.ts names the examples the docs run as appOS apps. Each is a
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
const names = getAppOSExamples();

it("makes each appOS example a workspace devDependency of the docs", () => {
  const { devDependencies = {} } = readJson("package.json");
  for (const name of names) {
    expect(devDependencies[name], `apps/docs/package.json ${name}`).toBe(
      "workspace:*",
    );
    expect(readJson(`../../examples/${name}/package.json`).name).toBe(name);
  }
});

// The docs tasks depend on `^build:dependency`, which is each dependency's
// `build` (root turbo.json). An example overrides it to build only what it
// imports: the docs build runs the example's `next build` itself, and the
// docs' typecheck and tests never need it.
it("keeps each appOS example's own build out of the docs tasks", () => {
  for (const name of names) {
    const turbo = JSON.parse(
      readFileSync(resolve(docs, `../../examples/${name}/turbo.json`), "utf8"),
    ) as { tasks?: Record<string, { dependsOn?: string[] }> };
    expect(turbo.tasks?.["build:dependency"]?.dependsOn, name).toEqual([
      "^build",
    ]);
  }
});

// The examples are create-CLI templates: scripts/build-appos-examples.mjs
// builds them with appOS's adapter from outside, so a scaffolded app carries
// nothing it doesn't need.
it("keeps the docs' appOS build out of each example", () => {
  for (const name of names) {
    const pkg = readJson(`../../examples/${name}/package.json`);
    expect(Object.keys(pkg.scripts ?? {}), name).not.toContain("build:appos");
    expect(
      { ...pkg.dependencies, ...pkg.devDependencies },
      name,
    ).not.toHaveProperty("@assistant-ui/appos");
    expect(
      existsSync(
        resolve(docs, `../../examples/${name}/scripts/pack-appos.mjs`),
      ),
      name,
    ).toBe(false);
  }
});
