import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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

// `vercel build` reruns the install command on top of the job's install, and
// pnpm refuses to relink node_modules from a different store.
test("the registry's Vercel install links from the store the deploy job installed with", () => {
  const storeDir = (command) => command.match(/--store-dir[= ](\S+)/)?.[1];
  const { installCommand } = readJson(
    new URL("../apps/registry/vercel.json", import.meta.url),
  );
  assert.equal(
    storeDir(installCommand),
    storeDir(installStep("registry.yaml", "deploy-production")),
    `apps/registry/vercel.json and registry.yaml install into different stores: ${installCommand}`,
  );
});

test("the docs Vercel install selects the root with its workspace dependencies", () => {
  const { name } = readJson(new URL("../package.json", import.meta.url));
  const { installCommand } = readJson(
    new URL("../apps/docs/vercel.json", import.meta.url),
  );
  const filters = [
    ...installCommand.matchAll(/--filter[= ](["']?)(\S+?)\1(?=\s|$)/g),
  ].map(([, , filter]) => filter);
  assert.ok(
    filters.includes(`${name}...`),
    `missing root filter in ${installCommand}`,
  );
  // The docs' dependencies include the examples they run as appOS apps.
  const docs = readJson(new URL("../apps/docs/package.json", import.meta.url));
  assert.ok(
    filters.includes(`${docs.name}...`),
    `missing docs filter in ${installCommand}`,
  );
});
