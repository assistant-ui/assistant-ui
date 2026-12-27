import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { testAdvice } from "./check-test-quality.mjs";

test("only added lines of a multiline assertion receive advice", () => {
  const source = `expect(old?.field).toBeUndefined();
expect(
  rows.find(row => row.id === id)?.field,
).toBeUndefined();
expect(row.field).toBeUndefined();
vi.waitFor(() => expect(saved).toBe(true));
vi.waitFor(check, { interval: 5 });
const text = "vi.waitFor(check)";
// expect(other?.field).toBeUndefined();`;
  const hints = testAdvice(
    "list.test.ts",
    source,
    "@@ -2 +3 @@\n@@ -5,2 +5,5 @@",
  );
  assert.deepEqual(
    hints.map((h) => h.line),
    [3, 6],
  );
  assert.match(
    hints[0].message,
    /item exists if only its field should be absent/,
  );
  assert.match(hints[1].message, /completion signal/);
  assert.deepEqual(testAdvice("list.test.ts", source, "@@ -2,3 +2,0 @@"), []);
});

test("warns on a new copy of setup and leaves unrelated assertion changes alone", () => {
  const body = `const client = makeClient({
    id: "t1",
    messages: [
      { id: "user" },
      { id: "assistant" },
    ],
  });`;
  const source = `it("loads", () => {
  ${body}
  expect(client.ready).toBe(true);
});
test("appends", () => {
  ${body}
  client.append("more");
});`;
  const hints = testAdvice("client.test.tsx", source, "@@ -10,0 +11,10 @@");
  assert.equal(hints.length, 1);
  assert.match(hints[0].message, /shared fixture/);
  assert.deepEqual(testAdvice("client.test.tsx", source, "@@ -9 +9 @@"), []);
  assert.deepEqual(
    testAdvice(
      "client.test.tsx",
      source.replace('"t1"', '"t2"'),
      "@@ -10,0 +11,10 @@",
    ),
    [],
  );
});

test("ignores configured polls, explicit reads, unrelated receivers and noncode", () => {
  const source = `expect(row.field).toBeUndefined();
vi.waitFor(check, { interval: 5 });
service.waitFor(check);
const text = "vi.waitFor(check)";
// expect(other?.field).toBeUndefined();`;
  assert.deepEqual(testAdvice("list.spec.ts", source, "@@ -0,0 +1,5 @@"), []);
});

test("reports a multiline poll when only its argument changed", () => {
  const hints = testAdvice(
    "list.test.ts",
    "vi.waitFor(\n check,\n);",
    "@@ -2 +2 @@",
  );
  assert.equal(hints.length, 1);
  assert.equal(hints[0].line, 2);
  assert.match(hints[0].message, /completion signal/);
});

test("the command annotates new test lines and skips a pure rename", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "test-advice-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...args) =>
    execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
  git("init", "-q");
  writeFileSync(join(cwd, "old.test.ts"), "vi.waitFor(check);\n");
  git("add", ".");
  const before = git("write-tree");
  renameSync(join(cwd, "old.test.ts"), join(cwd, "renamed.test.ts"));
  writeFileSync(
    join(cwd, "new,case.spec.tsx"),
    "expect(found?.value).toBeUndefined();\n",
  );
  writeFileSync(join(cwd, "source.ts"), "vi.waitFor(check);\n");
  git("add", "-A");
  const script = fileURLToPath(
    new URL("./check-test-quality.mjs", import.meta.url),
  );
  const result = execFileSync(process.execPath, [script, before], {
    cwd,
    encoding: "utf8",
  });
  assert.match(
    result,
    /^::notice file=new%2Ccase\.spec\.tsx,line=1::Check that the item/,
  );
  assert.equal(result.trim().split("\n").length, 1);
});
