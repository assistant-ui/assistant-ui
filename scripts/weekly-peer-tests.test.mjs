import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const shared = readFileSync(
  new URL("../.github/workflows/scheduled-failure-issue.yaml", import.meta.url),
  "utf8",
);

const declarations = shared
  .split("    inputs:\n")[1]
  .split("\npermissions:\n")[0];
const declaredInputs = Object.fromEntries(
  [...declarations.matchAll(/^      (\w+):\n((?:        .*\n)*)/gm)].map(
    ([, name, body]) => [
      name,
      {
        required: /^        required: true$/m.test(body),
        type: body.match(/^        type: (\w+)$/m)?.[1],
      },
    ],
  ),
);
test("the shared reporter requires a title and a failure flag", () => {
  assert.deepEqual(declaredInputs, {
    title: { required: true, type: "string" },
    failed: { required: true, type: "boolean" },
  });
});

for (const [job, label] of [
  ["react18", "React 18"],
  ["web-015", "Web 0.15"],
]) {
  const workflow = readFileSync(
    new URL(`../.github/workflows/${job}-weekly.yaml`, import.meta.url),
    "utf8",
  );
  const [header, jobs] = workflow.split("\njobs:\n");
  const [peerTests, report = ""] = jobs.split("\n  report:\n");
  const inputs = report.split("    with:\n")[1] ?? "";
  const suppliedInputs = Object.fromEntries(
    [...inputs.matchAll(/^      (\w+): (.+)$/gm)].map(([, name, value]) => [
      name,
      value,
    ]),
  );
  test(`${label} calls the failure reporter with its declared inputs`, () => {
    assert.ok(report, "missing report job");

    assert.match(
      report,
      /^    uses: \.\/\.github\/workflows\/scheduled-failure-issue\.yaml$/m,
    );
    assert.deepEqual(
      Object.keys(suppliedInputs).sort(),
      Object.keys(declaredInputs).sort(),
    );
    assert.equal(suppliedInputs.title, `${label} peer tests are failing`);
    assert.equal(report.match(/^    needs: (.+)$/m)?.[1], job);
  });

  test(`${label} only reports uncancelled scheduled runs`, () => {
    const condition = report.match(/^    if: \$\{\{ (.+) \}\}$/m)?.[1];
    assert.ok(condition);
    for (const [event, cancelled, expected] of [
      ["schedule", false, true],
      ["schedule", true, false],
      ["workflow_dispatch", false, false],
      ["pull_request", false, false],
    ]) {
      assert.equal(
        runInNewContext(condition, {
          github: { event_name: event },
          cancelled: () => cancelled,
        }),
        expected,
      );
    }
  });

  test(`${label} grants issue writes only to the reporter`, () => {
    assert.match(header, /^permissions:\n  contents: read$/m);
    assert.doesNotMatch(header, /issues: write/);
    assert.match(peerTests, /pnpm install --frozen-lockfile/);
    assert.doesNotMatch(peerTests, /issues: write/);
    assert.match(report, /^    permissions:\n      issues: write$/m);
  });

  test(`${label} reports recovery only on success`, () => {
    const expression = suppliedInputs.failed?.match(/^\$\{\{ (.+) \}\}$/)?.[1];
    assert.ok(expression);
    for (const [result, expected] of [
      ["success", false],
      ["failure", true],
      ["skipped", true],
      ["cancelled", true],
    ]) {
      assert.equal(
        runInNewContext(expression, { needs: { [job]: { result } } }),
        expected,
      );
    }
  });
}
