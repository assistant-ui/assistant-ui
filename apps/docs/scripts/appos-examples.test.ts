import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import { getAppOSExamples } from "../lib/examples";

// Turbo can only depend on another package's task by name, so each appOS
// example is listed again in turbo.json besides its entry in lib/examples.ts.
// This keeps the two in step. Vercel's install reads lib/examples.ts itself
// (scripts/vercel-install.mjs).
const docs = resolve(import.meta.dirname, "..");
const read = (file: string) => readFileSync(resolve(docs, file), "utf8");
const names = getAppOSExamples();

it("lists each appOS example's build as a prerequisite of docs build and dev", () => {
  const { tasks } = JSON.parse(read("turbo.json")) as {
    tasks: Record<string, { dependsOn?: string[] }>;
  };
  for (const task of ["build", "dev"]) {
    const listed = (tasks[task]?.dependsOn ?? [])
      .filter((dep) => dep.endsWith("#build:appos"))
      .map((dep) => dep.slice(0, -"#build:appos".length));
    expect(
      listed.toSorted(),
      `apps/docs/turbo.json tasks.${task}.dependsOn`,
    ).toEqual(names.toSorted());
  }
});

it("gives each appOS example a build:appos script", () => {
  for (const name of names) {
    const pkg = JSON.parse(read(`../../examples/${name}/package.json`)) as {
      name: string;
      scripts?: Record<string, string>;
    };
    expect(pkg.name).toBe(name);
    expect(pkg.scripts?.["build:appos"]).toBeDefined();
  }
});
