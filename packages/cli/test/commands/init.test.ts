import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  init,
  createExistingProjectInitPlan,
  isNonInteractiveShell,
} from "../../src/commands/init";
import { SHADCN_PACKAGE } from "../../src/lib/utils/package-manager";
import { create } from "../../src/commands/create";
import { installFakeShadcn } from "../fake-shadcn";

describe("init command", () => {
  it("defaults --yes to false for interactive human flow", () => {
    const yesOption = init.options.find((option) => option.long === "--yes");
    expect(yesOption?.defaultValue).toBe(false);
  });

  it("accepts --preset as a hidden compatibility option", () => {
    const presetOption = init.options.find(
      (option) => option.long === "--preset",
    );
    expect(presetOption).toBeDefined();
    expect((presetOption as { hidden?: boolean } | undefined)?.hidden).toBe(
      true,
    );
  });

  it("uses interactive init and add flow when --yes is not passed", () => {
    const plan = createExistingProjectInitPlan({
      yes: false,
      overwrite: false,
    });

    expect(plan.initArgs).toEqual([SHADCN_PACKAGE, "init"]);
    expect(plan.addArgs).toEqual([SHADCN_PACKAGE, "add"]);
  });

  it("uses non-interactive init+add flow when --yes is passed and config is missing", () => {
    const plan = createExistingProjectInitPlan({
      yes: true,
      overwrite: true,
    });

    expect(plan.initArgs).toEqual([
      SHADCN_PACKAGE,
      "init",
      "--defaults",
      "--yes",
    ]);
    expect(plan.addArgs).toEqual([
      SHADCN_PACKAGE,
      "add",
      "--yes",
      "--overwrite",
    ]);
  });

  it("detects non-interactive mode from stdin TTY only", () => {
    expect(isNonInteractiveShell(false)).toBe(true);
    expect(isNonInteractiveShell(true)).toBe(false);
  });

  it("delegates to create.parseAsync with correct args when no package.json exists", async () => {
    const parseAsyncSpy = vi
      .spyOn(create, "parseAsync")
      .mockResolvedValue(create);

    await init.parseAsync(["node", "init", "my-app", "--use-pnpm"], {
      from: "node",
    });

    expect(parseAsyncSpy).toHaveBeenCalledWith(
      [path.resolve("my-app"), "--use-pnpm"],
      { from: "user" },
    );

    parseAsyncSpy.mockRestore();
  });

  it("forwards the directory selected with --cwd to create", async () => {
    const selected = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), "aui-init-")),
    );
    const parseAsyncSpy = vi
      .spyOn(create, "parseAsync")
      .mockResolvedValue(create);

    try {
      await init.parseAsync(
        ["node", "init", "my-app", "--cwd", selected, "--use-pnpm"],
        { from: "node" },
      );

      expect(parseAsyncSpy).toHaveBeenCalledWith(
        [path.join(selected, "my-app"), "--use-pnpm"],
        { from: "user" },
      );
    } finally {
      parseAsyncSpy.mockRestore();
      fs.rmSync(selected, { recursive: true, force: true });
    }
  });

  it("forwards --cwd to create when no project directory is given", async () => {
    const selected = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), "aui-init-")),
    );
    const parseAsyncSpy = vi
      .spyOn(create, "parseAsync")
      .mockResolvedValue(create);

    try {
      await init.parseAsync(["node", "init", "--cwd", selected, "--use-pnpm"], {
        from: "node",
      });

      expect(parseAsyncSpy).toHaveBeenCalledWith(
        ["--cwd", selected, "--use-pnpm"],
        { from: "user" },
      );
    } finally {
      parseAsyncSpy.mockRestore();
      fs.rmSync(selected, { recursive: true, force: true });
    }
  });

  it("resolves a relative --cwd against the caller directory", async () => {
    const root = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), "aui-init-")),
    );
    const caller = path.join(root, "caller");
    const selected = path.join(root, "selected");
    fs.mkdirSync(caller);
    fs.mkdirSync(selected);
    const previousCwd = process.cwd();
    const parseAsyncSpy = vi
      .spyOn(create, "parseAsync")
      .mockResolvedValue(create);
    process.chdir(caller);

    try {
      await init.parseAsync(
        ["node", "init", "my-app", "--cwd", "../selected"],
        { from: "node" },
      );

      expect(parseAsyncSpy).toHaveBeenCalledWith(
        [path.join(selected, "my-app")],
        { from: "user" },
      );
    } finally {
      process.chdir(previousCwd);
      parseAsyncSpy.mockRestore();
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it("delegates to create.parseAsync with preset args", async () => {
    const parseAsyncSpy = vi
      .spyOn(create, "parseAsync")
      .mockResolvedValue(create);

    await init.parseAsync(
      ["node", "init", "--preset", "https://example.com/preset.json"],
      { from: "node" },
    );

    expect(parseAsyncSpy).toHaveBeenCalledWith(
      ["--cwd", process.cwd(), "--preset", "https://example.com/preset.json"],
      { from: "user" },
    );

    parseAsyncSpy.mockRestore();
  });
});

describe("init in an existing project", () => {
  let root: string;
  let shadcn: ReturnType<typeof installFakeShadcn>;
  const write = (file: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  };
  const run = (...args: string[]) =>
    init.parseAsync(["--cwd", root, "--use-npm", "--yes", ...args], {
      from: "user",
    });
  const files = { "lib/utils.ts": "cn", "components/ui/thread.tsx": "thread" };

  beforeEach(() => {
    root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "aui-init-")));
    write("package.json", "{}");
    for (const option of ["yes", "overwrite"])
      init.setOptionValueWithSource(option, false, "default");
    shadcn = installFakeShadcn();
  });
  afterEach(() => {
    shadcn.restore();
    fs.rmSync(root, { recursive: true, force: true });
  });

  it("writes nothing and lists the files it would replace", async () => {
    write("lib/utils.ts", "mine");
    shadcn.set({ files });

    await run();

    expect(process.exitCode).toBe(1);
    expect(shadcn.printed()).toContain("  lib/utils.ts");
    expect(shadcn.printed()).not.toContain("  components/ui/thread.tsx");
    expect(shadcn.calls()).toEqual(["info", "add --dry-run"]);
    expect(fs.readdirSync(root).sort()).toEqual(["lib", "package.json"]);
    expect(fs.readFileSync(path.join(root, "lib/utils.ts"), "utf8")).toBe(
      "mine",
    );
  });

  it("replaces them with --overwrite", async () => {
    write("lib/utils.ts", "mine");
    shadcn.set({ files });

    await run("--overwrite");

    expect(process.exitCode).toBeUndefined();
    expect(fs.readFileSync(path.join(root, "lib/utils.ts"), "utf8")).toBe("cn");
    expect(shadcn.printed()).toContain("Project initialized successfully!");
  });

  it.each([
    ["a file where a folder goes", () => write("components", ""), "components"],
    [
      "a broken link at a file's path",
      () => {
        fs.mkdirSync(path.join(root, "lib"));
        fs.symlinkSync("nowhere", path.join(root, "lib/utils.ts"));
      },
      "lib/utils.ts",
    ],
  ])("writes nothing when %s is in the way", async (_, prepare, blocking) => {
    prepare();
    shadcn.set({ files });

    await run("--overwrite");

    expect(process.exitCode).toBe(1);
    expect(shadcn.printed()).toContain(`  ${blocking}\n`);
    expect(shadcn.calls()).toEqual(["info", "add --dry-run"]);
  });

  it("writes nothing when shadcn does not say which files it would write", async () => {
    vi.spyOn(process, "exit").mockImplementation((code) => {
      throw new Error(`process.exit(${String(code)})`);
    });
    shadcn.set({ files, previewFails: true });

    await expect(run()).rejects.toThrow("process.exit(1)");

    expect(shadcn.calls()).toEqual(["info", "add --dry-run"]);
    expect(fs.readdirSync(root)).toEqual(["package.json"]);
  });

  it("does not claim success when shadcn stopped before all files were there", async () => {
    shadcn.set({ files, stopsAfter: 1 });

    await run();

    expect(process.exitCode).toBe(1);
    expect(shadcn.printed()).toContain("  components/ui/thread.tsx");
    expect(shadcn.printed()).not.toContain("successfully");
  });

  it("refuses a project without the App Router, also with --overwrite", async () => {
    shadcn.set({ files, frameworkName: "next-pages" });

    await run("--overwrite");

    expect(process.exitCode).toBe(1);
    expect(shadcn.printed()).toContain("App Router");
    expect(shadcn.calls()).toEqual(["info"]);
  });

  it("refuses a package.json import alias, also with --overwrite", async () => {
    shadcn.set({ files, importAlias: "#" });

    await run("--overwrite");

    expect(process.exitCode).toBe(1);
    expect(shadcn.printed()).toContain("npx shadcn@latest init");
    expect(shadcn.calls()).toEqual(["info"]);
  });

  it("leaves a project shadcn does not support to shadcn's own message", async () => {
    vi.spyOn(process, "exit").mockImplementation((code) => {
      throw new Error(`process.exit(${String(code)})`);
    });
    shadcn.set({ files, importAlias: null });

    await expect(run()).rejects.toThrow("process.exit(1)");

    expect(shadcn.calls()).toEqual(["info", "init"]);
    expect(shadcn.printed()).not.toContain("successfully");
  });
});
