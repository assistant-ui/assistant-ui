import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { isExecutedAsMain } from "./lib/main.mjs";

const ts = createRequire(
  new URL("../packages/x-buildutils/package.json", import.meta.url),
)("typescript");
const printer = ts.createPrinter({ removeComments: true });

export function testAdvice(file, text, patch) {
  const ranges = Array.from(
    patch.matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm),
    ([, start, count = "1"]) => [Number(start), Number(start) + Number(count)],
  );
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const line = (pos) => source.getLineAndCharacterOfPosition(pos).line + 1;
  const advice = new Map();
  const setups = new Map();
  function suggest(node, message) {
    const first = line(node.getStart(source));
    const last = line(node.end - 1);
    const hit = ranges.find(
      ([start, end]) => start < end && start <= last && first < end,
    );
    if (hit && !advice.has(message))
      advice.set(message, Math.max(first, hit[0]));
  }

  function checkSetup(test) {
    const body = test.arguments[1]?.body;
    if (!body || !ts.isBlock(body)) return;
    const prefix = [];
    for (const statement of body.statements) {
      if (!ts.isVariableStatement(statement)) break;
      prefix.push(
        printer.printNode(ts.EmitHint.Unspecified, statement, source),
      );
      const first = body.statements[0];
      if (line(statement.end - 1) - line(first.getStart(source)) < 6) continue;
      const key = prefix.join("\n");
      const other = setups.get(key);
      if (other) {
        const message =
          "Check whether repeated setup can use a fresh shared fixture.";
        for (const member of [
          ...other,
          ...body.statements.slice(0, prefix.length),
        ])
          suggest(member, message);
      } else {
        setups.set(key, body.statements.slice(0, prefix.length));
      }
      break;
    }
  }

  function visit(node) {
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      if (
        ts.isIdentifier(callee) &&
        (callee.text === "it" || callee.text === "test")
      )
        checkSetup(node);
      if (ts.isPropertyAccessExpression(callee)) {
        const receiver = callee.expression;
        if (
          callee.name.text === "waitFor" &&
          ts.isIdentifier(receiver) &&
          receiver.text === "vi" &&
          node.arguments.length === 1
        ) {
          suggest(
            node,
            "Prefer a completion signal when the test controls the operation.",
          );
        }
        if (
          callee.name.text === "toBeUndefined" &&
          ts.isCallExpression(receiver) &&
          ts.isIdentifier(receiver.expression) &&
          receiver.expression.text === "expect" &&
          receiver.arguments[0] &&
          ts.isOptionalChain(receiver.arguments[0])
        ) {
          suggest(
            node,
            "Check that the item exists before asserting an optional field is absent.",
          );
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return Array.from(advice, ([message, line]) => ({ line, message }));
}

if (isExecutedAsMain(import.meta.url, process.argv[1])) {
  const base = process.argv[2] ?? "HEAD";
  const diff = (...args) =>
    execFileSync(
      "git",
      ["--literal-pathspecs", "diff", "--find-renames", "--no-color", ...args],
      { encoding: "utf8", maxBuffer: 16 * 1024 * 1024 },
    );
  const fields = diff("--name-status", "--diff-filter=AMR", "-z", base).split(
    "\0",
  );
  for (let i = 0; i < fields.length - 1;) {
    const status = fields[i++];
    const previous = status.startsWith("R") ? [fields[i++]] : [];
    const file = fields[i++];
    if (
      !/\.(?:spec|test)\.[cm]?[jt]sx?$/.test(file) ||
      !lstatSync(file, { throwIfNoEntry: false })?.isFile()
    )
      continue;
    const patch = diff("--unified=0", base, "--", ...previous, file);
    if (!patch) continue;
    const path = file.replace(/[%\r\n,:]/g, encodeURIComponent);
    for (const { line, message } of testAdvice(
      file,
      readFileSync(file, "utf8"),
      patch,
    )) {
      console.log(`::notice file=${path},line=${line}::${message}`);
    }
  }
}
