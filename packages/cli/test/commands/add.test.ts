import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { add, createAddComponentsPlan } from "../../src/commands/add";
import { SHADCN_PACKAGE } from "../../src/lib/utils/package-manager";

describe("add command", () => {
  it("exposes package manager override options", () => {
    expect(
      add.options.find((option) => option.long === "--use-npm"),
    ).toBeDefined();
    expect(
      add.options.find((option) => option.long === "--use-pnpm"),
    ).toBeDefined();
    expect(
      add.options.find((option) => option.long === "--use-yarn"),
    ).toBeDefined();
    expect(
      add.options.find((option) => option.long === "--use-bun"),
    ).toBeDefined();
  });
});

describe("createAddComponentsPlan", () => {
  it("uses npx --yes for npm", () => {
    expect(
      createAddComponentsPlan({
        components: ["thread"],
        packageManager: "npm",
        yes: true,
      }),
    ).toEqual({
      command: "npx",
      args: [
        "--yes",
        SHADCN_PACKAGE,
        "add",
        "https://r.assistant-ui.com/base/thread.json",
        "--yes",
      ],
    });
  });

  it("uses pnpm dlx for pnpm", () => {
    expect(
      createAddComponentsPlan({
        components: ["thread", "markdown-text"],
        packageManager: "pnpm",
        overwrite: true,
        path: "components/assistant-ui",
      }),
    ).toEqual({
      command: "pnpm",
      args: [
        "dlx",
        SHADCN_PACKAGE,
        "add",
        "https://r.assistant-ui.com/base/thread.json",
        "https://r.assistant-ui.com/base/markdown-text.json",
        "--overwrite",
        "--path",
        "components/assistant-ui",
      ],
    });
  });

  it("uses bunx for bun", () => {
    expect(
      createAddComponentsPlan({
        components: ["thread"],
        packageManager: "bun",
      }),
    ).toEqual({
      command: "bunx",
      args: [
        SHADCN_PACKAGE,
        "add",
        "https://r.assistant-ui.com/base/thread.json",
      ],
    });
  });

  it("uses native registry URLs for native projects", () => {
    expect(
      createAddComponentsPlan({
        components: ["thread", "markdown-text"],
        packageManager: "pnpm",
        style: "base-nova",
        platform: "native",
      }),
    ).toEqual({
      command: "pnpm",
      args: [
        "dlx",
        SHADCN_PACKAGE,
        "add",
        "https://r.assistant-ui.com/native/thread.json",
        "https://r.assistant-ui.com/native/markdown-text.json",
      ],
    });
  });

  it("rejects invalid component names", () => {
    expect(() =>
      createAddComponentsPlan({
        components: ["../thread"],
        packageManager: "pnpm",
      }),
    ).toThrow("Invalid component name: ../thread");
  });
});

describe("add directory selection", () => {
  let root: string;
  let projectDir: string;
  let binDir: string;
  let recordPath: string;
  let originalCwd: string;
  let originalPath: string | undefined;
  let exitSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    exitSpy = vi.spyOn(process, "exit").mockImplementation((code) => {
      throw new Error(`process.exit(${String(code)})`);
    });
  });

  afterEach(() => {
    exitSpy.mockRestore();
  });

  beforeAll(() => {
    root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "aui-add-")));
    projectDir = path.join(root, "app");
    binDir = path.join(root, "bin");
    recordPath = path.join(root, "record.json");

    fs.mkdirSync(projectDir, { recursive: true });
    fs.mkdirSync(binDir, { recursive: true });
    fs.writeFileSync(path.join(projectDir, "package.json"), "{}");
    fs.writeFileSync(
      path.join(projectDir, "components.json"),
      JSON.stringify({ style: "new-york" }),
    );

    for (const command of ["npx", "yarn"]) {
      const shim = path.join(binDir, command);
      // A project's .yarnrc.yml can hand a global Yarn Classic over to the
      // release it pins, so the version depends on the directory.
      fs.writeFileSync(
        shim,
        `#!/usr/bin/env node
const fs = require("node:fs");
const argv = process.argv.slice(2);
if (argv[0] === "--version") {
  console.log(fs.existsSync(".yarnrc.yml") ? "4.12.0" : "1.22.22");
} else {
  fs.writeFileSync(
    ${JSON.stringify(recordPath)},
    JSON.stringify({ command: "${command}", cwd: fs.realpathSync(process.cwd()), argv }),
  );
}
`,
      );
      fs.chmodSync(shim, 0o755);
      fs.writeFileSync(`${shim}.cmd`, `@node "%~dp0${command}" %*\r\n`);
    }

    originalCwd = process.cwd();
    originalPath = process.env["PATH"];
    process.chdir(root);
    process.env["PATH"] = `${binDir}${path.delimiter}${originalPath ?? ""}`;
  });

  afterAll(() => {
    process.chdir(originalCwd);
    process.env["PATH"] = originalPath ?? "";
    fs.rmSync(root, { recursive: true, force: true });
  });

  it("resolves a relative directory once, against the caller", async () => {
    await add.parseAsync(["thread", "--cwd", "app", "--use-npm"], {
      from: "user",
    });

    const record = JSON.parse(fs.readFileSync(recordPath, "utf8"));
    // shadcn resolves its own `--cwd` against `process.cwd()`, defaulting to it,
    // so this is the directory it operates on.
    const flag = record.argv.indexOf("--cwd");
    const target =
      flag === -1
        ? record.cwd
        : path.resolve(record.cwd, record.argv[flag + 1] as string);

    expect(target).toBe(projectDir);
  });

  it.each([
    { version: "1.22.22", pinned: false, runner: ["npx", "--yes"] },
    { version: "4.12.0", pinned: true, runner: ["yarn", "dlx"] },
  ])(
    "runs shadcn with $runner.0 when the project uses Yarn $version",
    async ({ pinned, runner }) => {
      const yarnrcPath = path.join(projectDir, ".yarnrc.yml");
      if (pinned) fs.writeFileSync(yarnrcPath, "");

      try {
        await add.parseAsync(["thread", "--cwd", "app", "--use-yarn"], {
          from: "user",
        });

        const record = JSON.parse(fs.readFileSync(recordPath, "utf8"));
        expect([record.command, ...record.argv].slice(0, 4)).toEqual([
          ...runner,
          SHADCN_PACKAGE,
          "add",
        ]);
      } finally {
        fs.rmSync(yarnrcPath, { force: true });
      }
    },
  );

  it("uses the native registry tree for React Native projects", async () => {
    const packageJsonPath = path.join(projectDir, "package.json");
    const original = fs.readFileSync(packageJsonPath, "utf8");
    fs.writeFileSync(
      packageJsonPath,
      JSON.stringify({ dependencies: { "react-native": "0.86.3" } }),
    );

    try {
      await add.parseAsync(["thread", "--cwd", "app", "--use-npm"], {
        from: "user",
      });

      const record = JSON.parse(fs.readFileSync(recordPath, "utf8"));
      expect(record.argv).toContain(
        "https://r.assistant-ui.com/native/thread.json",
      );
      expect(record.argv).not.toContain(
        "https://r.assistant-ui.com/thread.json",
      );
    } finally {
      fs.writeFileSync(packageJsonPath, original);
    }
  });
});
