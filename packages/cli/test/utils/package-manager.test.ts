import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";
import * as os from "node:os";
import { PassThrough } from "node:stream";
import {
  askQuestion,
  isPackageInstalled,
  getInstallCommand,
  SHADCN_PACKAGE,
} from "../../src/lib/utils/package-manager";

describe("SHADCN_PACKAGE", () => {
  it("pins shadcn to an exact version", () => {
    expect(SHADCN_PACKAGE).toMatch(/^shadcn@\d+\.\d+\.\d+$/);
  });
});

describe("askQuestion", () => {
  const withStdin = async (
    drive: (stdin: PassThrough) => void,
  ): Promise<string> => {
    const original = Object.getOwnPropertyDescriptor(process, "stdin")!;
    const stdin = new PassThrough();
    Object.defineProperty(process, "stdin", {
      value: stdin,
      configurable: true,
    });
    try {
      const pending = askQuestion("Install it? (Y/n) ");
      drive(stdin);
      return await pending;
    } finally {
      Object.defineProperty(process, "stdin", original);
    }
  };

  it("resolves empty when stdin reaches EOF unanswered", async () => {
    expect(await withStdin((stdin) => stdin.end())).toBe("");
  });

  it("resolves the typed answer", async () => {
    expect(await withStdin((stdin) => stdin.write("n\n"))).toBe("n");
  });

  it("keeps a final answer that arrives without a trailing newline", async () => {
    expect(
      await withStdin((stdin) => {
        stdin.write("n");
        stdin.end();
      }),
    ).toBe("n");
  });

  it("declines rather than installs when the prompt is cancelled", async () => {
    const original = Object.getOwnPropertyDescriptor(process, "stdin")!;
    const stdin = new PassThrough() as PassThrough & {
      isTTY: boolean;
      setRawMode: () => void;
    };
    // Readline only synthesises SIGINT from Ctrl-C in terminal mode, which it
    // infers from the output stream, so both ends have to look like a TTY.
    stdin.isTTY = true;
    stdin.setRawMode = () => {};
    const stdout = new PassThrough() as PassThrough & { isTTY: boolean };
    stdout.isTTY = true;
    const originalOut = Object.getOwnPropertyDescriptor(process, "stdout")!;
    Object.defineProperty(process, "stdin", {
      value: stdin,
      configurable: true,
    });
    Object.defineProperty(process, "stdout", {
      value: stdout,
      configurable: true,
    });
    try {
      const pending = askQuestion("Install it? (Y/n) ");
      stdin.write("\u0003");
      const answer = await pending;
      expect(answer).not.toBe("");
      expect(answer.toLowerCase().startsWith("y")).toBe(false);
    } finally {
      Object.defineProperty(process, "stdin", original);
      Object.defineProperty(process, "stdout", originalOut);
    }
  });

  it("resolves every later prompt once stdin has already ended", async () => {
    const original = Object.getOwnPropertyDescriptor(process, "stdin")!;
    const stdin = new PassThrough();
    Object.defineProperty(process, "stdin", {
      value: stdin,
      configurable: true,
    });
    try {
      const first = askQuestion("Install edge? (Y/n) ");
      stdin.end();
      expect(await first).toBe("");
      // An upgrade asks up to three questions; the stream is spent after the
      // first, so the rest must not wait on a `close` that cannot arrive.
      expect(await askQuestion("Install ai-sdk? (Y/n) ")).toBe("");
      expect(await askQuestion("Install another? (Y/n) ")).toBe("");
    } finally {
      Object.defineProperty(process, "stdin", original);
    }
  });
});

describe("package-manager utilities", () => {
  let testDir: string;

  beforeEach(() => {
    testDir = fs.mkdtempSync(path.join(os.tmpdir(), "cli-test-"));
  });

  afterEach(() => {
    if (fs.existsSync(testDir)) {
      fs.rmSync(testDir, { recursive: true, force: true });
    }
  });

  describe("isPackageInstalled", () => {
    it("should return false when package.json does not exist", () => {
      expect(isPackageInstalled("test-package", testDir)).toBe(false);
    });

    it("should return false when package is not in dependencies", () => {
      const packageJson = {
        dependencies: {
          "other-package": "^1.0.0",
        },
      };
      fs.writeFileSync(
        path.join(testDir, "package.json"),
        JSON.stringify(packageJson),
      );

      expect(isPackageInstalled("test-package", testDir)).toBe(false);
    });

    it("should return true when package is in dependencies", () => {
      const packageJson = {
        dependencies: {
          "test-package": "^1.0.0",
        },
      };
      fs.writeFileSync(
        path.join(testDir, "package.json"),
        JSON.stringify(packageJson),
      );

      expect(isPackageInstalled("test-package", testDir)).toBe(true);
    });

    it("should return true when package is in devDependencies", () => {
      const packageJson = {
        devDependencies: {
          "test-package": "^1.0.0",
        },
      };
      fs.writeFileSync(
        path.join(testDir, "package.json"),
        JSON.stringify(packageJson),
      );

      expect(isPackageInstalled("test-package", testDir)).toBe(true);
    });

    it("should return true when package exists in node_modules", () => {
      const nodeModulesPath = path.join(
        testDir,
        "node_modules",
        "test-package",
      );
      fs.mkdirSync(nodeModulesPath, { recursive: true });

      expect(isPackageInstalled("test-package", testDir)).toBe(true);
    });

    it("should handle scoped packages correctly", () => {
      const packageJson = {
        dependencies: {
          "@scope/test-package": "^1.0.0",
        },
      };
      fs.writeFileSync(
        path.join(testDir, "package.json"),
        JSON.stringify(packageJson),
      );

      expect(isPackageInstalled("@scope/test-package", testDir)).toBe(true);
    });
  });

  describe("getInstallCommand", () => {
    it.each([
      ["npm", "package-lock.json", "install"],
      ["pnpm", "pnpm-lock.yaml", "add"],
    ])(
      "uses %s for the project lockfile",
      async (command, lockfile, action) => {
        fs.writeFileSync(path.join(testDir, lockfile), "");

        expect(await getInstallCommand("test-package", testDir)).toEqual({
          command,
          args: [action, "test-package"],
        });
      },
    );
  });
});
