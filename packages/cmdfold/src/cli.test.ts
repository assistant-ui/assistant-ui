import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const cli = fileURLToPath(new URL("./cli.ts", import.meta.url));
const run = (args: string[], input = "") =>
  execFileSync(process.execPath, [cli, ...args], { input, encoding: "utf8" });

it("folds a command from stdin", () => {
  expect(run([], "a && b\n")).toBe("a &&\n  b\n");
});

it("folds a command from its arguments", () => {
  expect(run(["a", "&&", "b | c"])).toBe("a &&\n  b |\n  c\n");
});

it("keeps control characters in piped output, which is still the command", () => {
  const command = "touch pwned # \x1b[2K\recho ok";
  expect(run([], command)).toBe(`${command}\n`);
});
