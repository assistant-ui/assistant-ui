import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { vi } from "vitest";

interface FakeShadcn {
  /** The files `add` writes, by path, with their text. */
  files: Record<string, string>;
  frameworkName?: string;
  importAlias?: string | null;
  previewFails?: boolean;
  /** Answers no to each question and goes on, as `yes n |` does. */
  declines?: boolean;
  /** Exits with code 0 after this many files, as at a question nobody answers. */
  stopsAfter?: number;
}

/**
 * Puts an `npx` on PATH that does what shadcn does with files: `info`, `init`
 * (which always replaces lib/utils.ts) and `add`, which without --overwrite stops at a file with other content.
 */
export function installFakeShadcn() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "aui-fake-shadcn-"));
  const config = path.join(dir, "config.json");
  const log = path.join(dir, "log");
  fs.writeFileSync(log, "");
  fs.writeFileSync(
    path.join(dir, "npx"),
    `#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");
const args = process.argv.slice(2).filter((arg) => arg !== "--yes").slice(1);
const config = JSON.parse(fs.readFileSync(${JSON.stringify(config)}, "utf8"));
const dryRun = args.includes("--dry-run");
fs.appendFileSync(${JSON.stringify(log)}, args[0] + (dryRun ? " --dry-run" : "") + "\\n");
const entries = Object.entries(config.files);
const write = ([file, text]) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
};
const LABELS = { create: "+ create", overwrite: "~ overwrite", skip: "= skip (identical)" };
const action = ([file, text]) =>
  !fs.existsSync(file) ? "create" : fs.readFileSync(file, "utf8") === text ? "skip" : "overwrite";
if (args[0] === "info") {
  console.log(JSON.stringify({ project: {
    frameworkName: config.frameworkName ?? "next-app",
    tailwindCss: "app/globals.css",
    importAlias: config.importAlias === undefined ? "@" : config.importAlias,
  } }, null, 2));
} else if (args[0] === "init") {
  if (config.importAlias === null) process.exit(1);
  entries.filter(([file]) => file === "lib/utils.ts").forEach(write);
  fs.writeFileSync("components.json", JSON.stringify({ style: "base-nova" }));
} else if (dryRun) {
  if (config.previewFails || !fs.existsSync("components.json")) process.exit(1);
  console.log("┌ shadcn add (dry run)\\n├ Files (" + entries.length + ")");
  for (const entry of entries) {
    const [marker, ...label] = LABELS[action(entry)].split(" ");
    console.log("│ " + marker + " " + entry[0] + "  " + label.join(" "));
  }
  console.log("└ Run without --dry-run to apply.");
} else {
  for (const [i, entry] of entries.entries()) {
    if (i === config.stopsAfter) break;
    if (action(entry) === "overwrite" && !args.includes("--overwrite")) {
      if (config.declines) continue;
      break;
    }
    write(entry);
  }
}
`,
    { mode: 0o755 },
  );
  vi.stubEnv("PATH", `${dir}${path.delimiter}${process.env["PATH"]}`);
  const output = [
    vi.spyOn(console, "log").mockImplementation(() => {}),
    vi.spyOn(console, "error").mockImplementation(() => {}),
  ];
  return {
    set: (value: FakeShadcn) => fs.writeFileSync(config, JSON.stringify(value)),
    calls: () => fs.readFileSync(log, "utf8").split("\n").filter(Boolean),
    printed: () => output.flatMap((spy) => spy.mock.calls.flat()).join("\n"),
    restore: () => {
      vi.unstubAllEnvs();
      vi.restoreAllMocks();
      process.exitCode = undefined;
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}
