import { describe, expect, it, onTestFinished, vi } from "vitest";
import {
  mkdirSync,
  mkdtempSync,
  writeFileSync,
  rmSync,
  readFileSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const mocks = vi.hoisted(() => ({
  runSpawnCapture: vi.fn(),
}));

vi.mock("./run-spawn", async (importOriginal) => ({
  ...(await importOriginal()),
  runSpawnCapture: mocks.runSpawnCapture,
}));

import { transform } from "./transform";
import { SpawnExitError } from "./run-spawn";

const runRealJscodeshift = async (codemod: string) => {
  const actual =
    await vi.importActual<typeof import("./run-spawn")>("./run-spawn");
  mocks.runSpawnCapture.mockImplementationOnce(
    (command: string, args: string[], cwd?: string, input?: string) => {
      const [entry, ...runnerArgs] = args;
      runnerArgs[runnerArgs.indexOf("-t") + 1] = codemod;
      return actual.runSpawnCapture(
        command,
        // The tests run from src, where the entry point is not compiled.
        [entry!.replace(/\.js$/, ".ts"), ...runnerArgs, "--run-in-band"],
        cwd,
        input,
      );
    },
  );
};

describe("transform", () => {
  it("passes lists larger than the JavaScript argument limit to jscodeshift", () => {
    const output = execFileSync(
      process.execPath,
      [join(import.meta.dirname, "jscodeshift.ts"), "--help"],
      {
        input: JSON.stringify(Array(150_000).fill("app.tsx")),
        encoding: "utf8",
      },
    );
    expect(output).toContain("Usage");
  });

  it.each(["parse", "transform"])(
    "rejects real jscodeshift %s failures",
    async (kind) => {
      const directory = mkdtempSync(join(tmpdir(), "aui-transform-errors-"));
      onTestFinished(() => rmSync(directory, { recursive: true, force: true }));
      const file = join(directory, "app.tsx");
      const source =
        kind === "parse"
          ? 'import "@assistant-ui/react"; const broken = ;'
          : 'import "@assistant-ui/react"; const value = 1;';
      writeFileSync(file, source);
      const codemod = join(directory, "transform.cjs");
      writeFileSync(
        codemod,
        kind === "parse"
          ? "module.exports = (file, api) => api.jscodeshift(file.source).toSource();"
          : 'module.exports = () => { throw new Error("fixture transform failure"); };',
      );
      await runRealJscodeshift(codemod);

      const failure = transform(
        "v0-12/assistant-api-to-aui",
        directory,
        {},
        {
          logStatus: false,
          relevantFiles: [file],
        },
      );
      await expect(failure).rejects.toBeInstanceOf(SpawnExitError);
      await expect(failure).rejects.toThrow(
        "Codemod 'v0-12/assistant-api-to-aui' failed",
      );
      await expect(failure).rejects.toThrow(
        kind === "parse" ? "Transformation error" : "fixture transform failure",
      );
      await expect(failure).rejects.toMatchObject({
        stdout: expect.stringContaining("Transformation error"),
      });
      expect(readFileSync(file, "utf8")).toBe(source);
    },
    15_000,
  );

  const migrate = async (directory: string, files: string[]) => {
    for (const file of files) {
      writeFileSync(file, 'import "@assistant-ui/react";');
    }
    const codemod = join(directory, "transform.cjs");
    writeFileSync(
      codemod,
      'module.exports = (file) => file.source + " // migrated";',
    );
    await runRealJscodeshift(codemod);
    await transform(
      "v0-12/assistant-api-to-aui",
      directory,
      {},
      { logStatus: false, relevantFiles: files },
    );
    return files.filter(
      (file) => !readFileSync(file, "utf8").endsWith("// migrated"),
    );
  };

  it("transforms more files than a Windows command line can name", async () => {
    const directory = mkdtempSync(join(tmpdir(), "aui-transform-many-"));
    onTestFinished(() => rmSync(directory, { recursive: true, force: true }));
    const files = Array.from({ length: 200 }, (_, index) =>
      join(directory, `assistant-message-part-${index}.tsx`),
    );

    expect(await migrate(directory, files)).toEqual([]);

    const [command, args] = mocks.runSpawnCapture.mock.lastCall!;
    // The limit of cmd.exe, the shortest one on Windows.
    expect([command, ...args].join(" ").length).toBeLessThan(8191);
  }, 15_000);

  it("transforms every file of a large project with non-ASCII paths", async () => {
    const root = mkdtempSync(join(tmpdir(), "aui-transform-utf8-"));
    onTestFinished(() => rmSync(root, { recursive: true, force: true }));
    const directory = join(root, "フォルダー".repeat(16));
    mkdirSync(directory);
    // The list spans several reads of the pipe, and most places where a read
    // can end are inside a character.
    const files = Array.from({ length: 800 }, (_, index) =>
      join(directory, `${"ファイル".repeat(18)}${index}.tsx`),
    );

    expect(await migrate(root, files)).toEqual([]);
  }, 30_000);

  // Windows does not allow a line break in a file name.
  it.skipIf(process.platform === "win32")(
    "transforms a file whose name has a line break",
    async () => {
      const directory = mkdtempSync(join(tmpdir(), "aui-transform-newline-"));
      onTestFinished(() => rmSync(directory, { recursive: true, force: true }));

      expect(
        await migrate(directory, [join(directory, "line\nbreak.tsx")]),
      ).toEqual([]);
    },
    15_000,
  );

  it("runs codemods asynchronously and reports progress", async () => {
    mocks.runSpawnCapture.mockResolvedValue({
      code: 0,
      signal: null,
      stdout: "Processing file one\nProcessing file two\n",
      stderr: "",
    });
    const onProgress = vi.fn();

    const errors = await transform(
      "v0-8/ui-package-split",
      "/tmp/project",
      { dry: true },
      {
        logStatus: false,
        onProgress,
        relevantFiles: ["/tmp/project/app.tsx"],
      },
    );

    expect(errors).toEqual([]);
    expect(onProgress).toHaveBeenCalledWith(2);
    expect(mocks.runSpawnCapture).toHaveBeenCalledWith(
      process.execPath,
      expect.arrayContaining(["--dry"]),
      undefined,
      '["/tmp/project/app.tsx"]',
    );
  });

  it("fails a progress-enabled codemod that exits nonzero", async () => {
    mocks.runSpawnCapture.mockResolvedValue({
      code: 7,
      signal: null,
      stdout: "Processing file app.tsx\n",
      stderr: "SyntaxError: Broken input\n",
    });
    const onProgress = vi.fn();

    const failure = transform(
      "v0-8/ui-package-split",
      "/tmp/project",
      { dry: true },
      {
        logStatus: false,
        onProgress,
        relevantFiles: ["/tmp/project/app.tsx"],
      },
    );

    await expect(failure).rejects.toBeInstanceOf(SpawnExitError);
    await expect(failure).rejects.toThrow(
      "Codemod 'v0-8/ui-package-split' failed",
    );
    await expect(failure).rejects.toThrow("SyntaxError: Broken input");
    await expect(failure).rejects.toMatchObject({
      stdout: "Processing file app.tsx\n",
      stderr: "SyntaxError: Broken input\n",
    });
    expect(onProgress).not.toHaveBeenCalled();
  });

  it("surfaces the codemod's stderr when it exits nonzero", async () => {
    mocks.runSpawnCapture.mockResolvedValue({
      code: 1,
      signal: null,
      stdout: "",
      stderr: "SyntaxError: Unexpected token\n",
    });

    const failure = transform(
      "v0-8/ui-package-split",
      "/tmp/project",
      { dry: true },
      { logStatus: false, relevantFiles: ["/tmp/project/app.tsx"] },
    );

    await expect(failure).rejects.toBeInstanceOf(SpawnExitError);
    await expect(failure).rejects.toThrow("SyntaxError: Unexpected token");
  });
});
