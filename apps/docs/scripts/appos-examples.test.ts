import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import { getAppOSExamples } from "../lib/examples";

// Turbo can only depend on another package's task by name, and Vercel installs
// only the packages it is told about, so each appOS example is listed twice
// more besides its entry in lib/examples.ts. This keeps the three in step.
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

it("installs each appOS example on Vercel", () => {
  const { installCommand } = JSON.parse(read("vercel.json")) as {
    installCommand: string;
  };
  for (const name of names) {
    expect(installCommand, "apps/docs/vercel.json installCommand").toContain(
      ` --filter ${name}...`,
    );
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
