import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { readJson } from "./lib/workspace.mjs";

const workflow = (name) =>
  readFileSync(
    new URL(`../.github/workflows/${name}`, import.meta.url),
    "utf8",
  );
const installStep = (file, job) => {
  const body = workflow(file).split(new RegExp(`^  ${job}:\\n`, "m"))[1];
  assert(body, `${file} has no ${job} job`);
  const step = body
    .split(/^  [a-z-]+:\n/m)[0]
    .split(/^      - /m)
    .find((step) => step.startsWith("name: Install dependencies\n"));
  assert(step, `${file} ${job} has no Install dependencies step`);
  return step;
};

// The root depends on a workspace package, so with `verifyDepsBeforeRun: install`
// a pnpm command after an install that left it out reinstalls the whole workspace.
for (const [file, job] of [
  ["code-quality.yaml", "build"],
  ["code-quality.yaml", "lint"],
  ["code-quality.yaml", "typecheck"],
  ["durable-example-tests.yaml", "server"],
  ["expo-native-bundle.yaml", "bundle"],
  ["perf.yaml", "measure"],
  ["perf-nightly.yaml", "measure"],
  ["template-metrics.yaml", "report"],
  ["vscode-test-bed.yaml", "probes"],
]) {
  test(`${file} ${job} installs the root with its workspace dependencies`, () => {
    const step = installStep(file, job);
    assert.match(step, /--filter[= ](["']?)\{\.\}\.\.\.\1(?=\s)/);
    assert.doesNotMatch(step, /--filter[= ](["']?)\.\1(?=\s)/);
  });
}

test("the app build installs the full workspace with the frozen lockfile", () => {
  assert.match(
    installStep("code-quality.yaml", "build-apps"),
    /^        run: pnpm install --frozen-lockfile$/m,
  );
});

test("the docs Vercel install selects the root with its workspace dependencies", async () => {
  const { name } = readJson(new URL("../package.json", import.meta.url));
  const { installCommand } = readJson(
    new URL("../apps/docs/vercel.json", import.meta.url),
  );
  assert.equal(installCommand, "node scripts/vercel-install.mjs");
  const { installArgs } =
    await import("../apps/docs/scripts/vercel-install.mjs");
  const args = installArgs();
  const filters = args.flatMap((arg, i) =>
    args[i - 1] === "--filter" ? [arg] : [],
  );
  assert.ok(
    filters.includes(`${name}...`),
    `missing root filter in ${args.join(" ")}`,
  );
});

// Vercel's schema caps both commands at 256 characters; a longer one fails the
// deploy before it builds, with no other CI signal (assistant-ui#11219).
test("every app's and example's vercel.json keeps its commands within Vercel's 256 characters", () => {
  const files = ["apps", "examples"].flatMap((dir) =>
    readdirSync(new URL(`../${dir}/`, import.meta.url))
      .map((name) => new URL(`../${dir}/${name}/vercel.json`, import.meta.url))
      .filter((file) => existsSync(file)),
  );
  assert.ok(files.length > 0, "no vercel.json found");
  for (const file of files) {
    const config = readJson(file);
    for (const key of ["installCommand", "buildCommand"]) {
      const command = config[key];
      if (command === undefined) continue;
      assert.ok(
        command.length <= 256,
        `${file.pathname.split("/").slice(-3).join("/")} ${key} is ${command.length} characters`,
      );
    }
  }
});
