import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const workflow = (name) =>
  readFileSync(path.join(root, ".github/workflows", name), "utf8");
const steps = (text) => text.split(/^      - /m).slice(1);
const field = (step, name) =>
  step.match(new RegExp(`^ {8,10}${name}: (.+)$`, "m"))?.[1];
const jobSteps = (text, job) => {
  const body = text.split(new RegExp(`^  ${job}:\\n`, "m"))[1];
  assert(body, `job ${job}`);
  return steps(body.split(/^  [a-z-]+:\n/m)[0]);
};

const actionField = (step, name) =>
  step.match(new RegExp(`^ {6,8}${name}: (.+)$`, "m"))?.[1];
const restoreAction = "./.github/actions/restore-coverage-turbo-cache";
const restoreActionSteps = readFileSync(
  path.join(root, restoreAction, "action.yml"),
  "utf8",
)
  .split(/^ {4}- /m)
  .slice(1);

const coverage = workflow("test-coverage.yaml");
const save = steps(coverage).find((step) =>
  step.startsWith("name: Save the Turbo cache for pull requests\n"),
);
assert(save);
const saveKey = field(save, "key");
const shards = coverage
  .match(/^ {8}shard: \[(.+)\]$/m)?.[1]
  .split(",")
  .map((shard) => shard.trim());

const jobs = [
  [
    "code-quality.yaml",
    "build",
    "Build packages",
    "github.event_name == 'pull_request' && steps.package_build_inputs.outputs.run == 'true'",
  ],
  [
    "code-quality.yaml",
    "typecheck",
    "Typecheck",
    "github.event_name == 'pull_request' && steps.tasks.outputs.run == 'true'",
  ],
  [
    "code-quality.yaml",
    "build-apps",
    "Build apps",
    "github.event_name == 'pull_request' && steps.app_build_inputs.outputs.run == 'true'",
  ],
  [
    "autofix.yaml",
    "autofix",
    "Update API surface snapshots",
    "github.event_name == 'pull_request'",
  ],
  [
    "pkg-pr-new.yaml",
    "publish-preview",
    "Build packages",
    "github.event_name == 'pull_request'",
  ],
  [
    "template-metrics.yaml",
    "report",
    "Build templates (bundle subset)",
    "github.event_name == 'pull_request' && steps.bundles.outputs.run == 'true'",
  ],
  [
    "vscode-test-bed.yaml",
    "probes",
    "Build workspace packages",
    "github.event_name == 'pull_request'",
  ],
  [
    "expo-native-bundle.yaml",
    "bundle",
    "Build workspace packages",
    "github.event_name == 'pull_request'",
  ],
  [
    "durable-example-tests.yaml",
    "server",
    "Build workspace dependencies",
    "github.event_name == 'pull_request'",
  ],
];

test("the restore action restores every coverage shard's Turbo cache", () => {
  assert(saveKey?.includes("${{ matrix.shard }}"));
  assert(shards?.length);
  const names = restoreActionSteps.map(
    (step) => step.match(/^name: (.+)$/m)?.[1],
  );
  assert.equal(names.length, shards.length);
  for (const shard of shards) {
    const index = names.indexOf(
      `Restore main's coverage Turbo cache, shard ${shard}`,
    );
    assert.notEqual(index, -1, `shard ${shard}`);
    const restore = restoreActionSteps[index];
    assert.match(actionField(restore, "uses"), /^actions\/cache\/restore@/);
    assert.equal(actionField(restore, "path"), ".turbo/cache");
    const key = saveKey.replace("${{ matrix.shard }}", shard);
    assert.equal(actionField(restore, "key"), key);
    assert.equal(
      actionField(restore, "restore-keys"),
      key.replace("${{ github.sha }}", ""),
    );
  }
});

for (const [file, job, turboStep, restoreGate] of jobs) {
  test(`${job} restores the coverage Turbo cache on pull requests before ${turboStep}`, () => {
    const all = jobSteps(workflow(file), job);
    const names = all.map((step) => step.match(/^name: (.+)$/m)?.[1]);
    const turbo = names.indexOf(turboStep);
    assert.notEqual(turbo, -1);
    const restores = all.filter(
      (step) => field(step, "uses") === restoreAction,
    );
    assert.equal(restores.length, 1);
    const index = all.indexOf(restores[0]);
    const gateStepId = restoreGate.match(/steps\.(\w+)\.outputs/)?.[1];
    if (gateStepId) {
      assert(
        all.slice(0, index).some((step) => field(step, "id") === gateStepId),
      );
    }
    assert(index < turbo);
    assert.equal(field(restores[0], "if"), restoreGate);
  });
}

test("workflows that restore main's coverage cache never save a Turbo cache", () => {
  for (const file of new Set(jobs.map(([file]) => file))) {
    for (const step of steps(workflow(file))) {
      if (/^\s*uses:\s*actions\/cache(?:\/save)?@/m.test(step)) {
        assert.doesNotMatch(step, /\.turbo/, file);
      }
    }
  }
});
