import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";
import * as os from "node:os";
import { EventEmitter } from "node:events";
import type { spawn } from "cross-spawn";
import {
  cleanupPendingProjectDownloads,
  resolveLatestReleaseRef,
  downloadProject,
  scaffoldProject,
  transformProject,
} from "../../src/lib/create-project";
import { PROJECT_METADATA } from "../../src/commands/create/metadata";
import { DOWNLOAD_TIMEOUT_MS } from "../../src/lib/utils/download";

const mocks = vi.hoisted(() => ({
  spawn: vi.fn<(...args: Parameters<typeof spawn>) => EventEmitter>(),
  spawnSync: vi.fn(),
}));

// Mock cross-spawn so no real child processes are spawned
vi.mock("cross-spawn", () => ({
  spawn: mocks.spawn.mockImplementation(() => {
    const ee = new EventEmitter();
    setTimeout(() => ee.emit("close", 0), 0);
    return ee;
  }),
  sync: mocks.spawnSync,
}));

// Mock giget so no real downloads happen
vi.mock("giget", () => ({
  downloadTemplate: vi.fn().mockResolvedValue({}),
}));

// Also mock detect-package-manager to avoid filesystem probing
vi.mock("detect-package-manager", () => ({
  detect: vi.fn().mockResolvedValue("pnpm"),
}));

import { downloadTemplate } from "giget";
import {
  dlxCommand,
  SHADCN_PACKAGE,
  type PackageManagerName,
} from "../../src/lib/utils/package-manager";

const TEST_PM: PackageManagerName = "pnpm";
const [TEST_DLX_CMD, TEST_DLX_ARGS] = dlxCommand(TEST_PM);

function isDlxCall([cmd, args]: unknown[]): boolean {
  return (
    cmd === TEST_DLX_CMD &&
    Array.isArray(args) &&
    TEST_DLX_ARGS.every((arg, i) => args[i] === arg)
  );
}

const defaultOpts = {
  packageManager: TEST_PM,
  skipInstall: true,
} as const;

let testDir: string;
const GITHUB_AUTH_ENV_KEYS = [
  "GIGET_AUTH",
  "GITHUB_TOKEN",
  "GH_TOKEN",
] as const;
let originalGitHubAuthEnv: Record<
  (typeof GITHUB_AUTH_ENV_KEYS)[number],
  string | undefined
>;

beforeEach(() => {
  testDir = fs.mkdtempSync(path.join(os.tmpdir(), "cli-create-project-"));
  originalGitHubAuthEnv = Object.fromEntries(
    GITHUB_AUTH_ENV_KEYS.map((key) => [key, process.env[key]]),
  ) as Record<(typeof GITHUB_AUTH_ENV_KEYS)[number], string | undefined>;
  for (const key of GITHUB_AUTH_ENV_KEYS) {
    delete process.env[key];
  }
});

afterEach(() => {
  vi.useRealTimers();
  fs.rmSync(testDir, { recursive: true, force: true });
  for (const key of GITHUB_AUTH_ENV_KEYS) {
    const value = originalGitHubAuthEnv[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function writeJSON(filePath: string, data: unknown) {
  const full = path.join(testDir, filePath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, JSON.stringify(data, null, 2));
}

function writeFile(filePath: string, content: string) {
  const full = path.join(testDir, filePath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
}

function readJSON(filePath: string) {
  return JSON.parse(fs.readFileSync(path.join(testDir, filePath), "utf-8"));
}

function readFile(filePath: string) {
  return fs.readFileSync(path.join(testDir, filePath), "utf-8");
}

describe("resolveLatestReleaseRef", () => {
  it("returns the tag name from the latest release", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({ tag_name: "@assistant-ui/react@0.12.15" }),
      }),
    );
    expect(await resolveLatestReleaseRef()).toBe("@assistant-ui/react@0.12.15");
  });

  it("authenticates the latest release request when a GitHub token is configured", async () => {
    process.env.GITHUB_TOKEN = "ghs_test-token";
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ tag_name: "@assistant-ui/react@0.12.15" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    expect(await resolveLatestReleaseRef()).toBe("@assistant-ui/react@0.12.15");
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.github.com/repos/assistant-ui/assistant-ui/releases/latest",
      { headers: { Authorization: "Bearer ghs_test-token" } },
    );
  });

  it("returns undefined when fetch fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("network error")),
    );
    expect(await resolveLatestReleaseRef()).toBeUndefined();
  });
});

describe("downloadProject", () => {
  it("passes ref in giget source when provided", async () => {
    const destDir = path.join(testDir, "dest");
    await downloadProject("templates/default", destDir, "v1.0.0");

    expect(downloadTemplate).toHaveBeenCalledWith(
      "gh:assistant-ui/assistant-ui/templates/default#v1.0.0",
      expect.objectContaining({
        dir: expect.stringContaining(".assistant-ui-download-"),
        force: true,
        silent: true,
      }),
    );
    expect(fs.existsSync(destDir)).toBe(true);
  });

  it("omits ref from giget source when not provided", async () => {
    const destDir = path.join(testDir, "dest");
    await downloadProject("examples/with-tanstack", destDir);

    expect(downloadTemplate).toHaveBeenCalledWith(
      "gh:assistant-ui/assistant-ui/examples/with-tanstack",
      expect.objectContaining({
        dir: expect.stringContaining(".assistant-ui-download-"),
        force: true,
        silent: true,
      }),
    );
  });

  it("passes auth to giget when a GitHub token is configured", async () => {
    process.env.GH_TOKEN = "ghs_test-token";

    await downloadProject(
      "templates/default",
      path.join(testDir, "dest"),
      "v1.0.0",
    );

    expect(downloadTemplate).toHaveBeenCalledWith(
      "gh:assistant-ui/assistant-ui/templates/default#v1.0.0",
      expect.objectContaining({ auth: "ghs_test-token" }),
    );
  });

  it("keeps late download writes out of the destination after timeout", async () => {
    vi.useFakeTimers();
    const destDir = path.join(testDir, "dest");
    let finishDownload!: () => void;
    let downloadStarted = false;
    let lateWriteFinished = false;
    const downloadBlocked = new Promise<void>((resolve) => {
      finishDownload = resolve;
    });

    vi.mocked(downloadTemplate).mockImplementationOnce(
      async (_source, options) => {
        const stagingDir = options?.dir;
        if (!stagingDir) throw new Error("Missing staging directory");
        fs.mkdirSync(stagingDir, { recursive: true });
        downloadStarted = true;
        await downloadBlocked;
        fs.mkdirSync(stagingDir, { recursive: true });
        fs.writeFileSync(path.join(stagingDir, "late.txt"), "late");
        lateWriteFinished = true;
        return {} as never;
      },
    );

    const result = downloadProject("templates/default", destDir);
    await vi.waitFor(() => expect(downloadStarted).toBe(true), {
      timeout: 1_000,
    });
    try {
      const rejection = expect(result).rejects.toThrow(
        /Download timed out.*ASSISTANT_UI_DOWNLOAD_TIMEOUT_MS\b/,
      );
      await Promise.all([
        rejection,
        vi.advanceTimersByTimeAsync(DOWNLOAD_TIMEOUT_MS),
      ]);
      fs.rmSync(destDir, { recursive: true, force: true });
    } finally {
      finishDownload();
    }

    await vi.waitFor(() => expect(lateWriteFinished).toBe(true), {
      timeout: 1_000,
    });
    expect(fs.existsSync(destDir)).toBe(false);
  });

  it("removes staging synchronously when command signal cleanup runs", async () => {
    vi.useFakeTimers();
    const destDir = path.join(testDir, "dest");
    fs.mkdirSync(destDir);
    let stagingDir: string | undefined;
    let downloadStarted = false;
    vi.mocked(downloadTemplate).mockImplementationOnce(
      async (_source, options) => {
        stagingDir = options?.dir;
        downloadStarted = true;
        return await new Promise<never>(() => undefined);
      },
    );

    const result = downloadProject("templates/default", destDir);
    await vi.waitFor(() => expect(downloadStarted).toBe(true), {
      timeout: 1_000,
    });
    const rejection = expect(result).rejects.toThrow("Download timed out");
    await vi.advanceTimersByTimeAsync(DOWNLOAD_TIMEOUT_MS);
    await rejection;

    cleanupPendingProjectDownloads();

    expect(stagingDir).toBeDefined();
    expect(fs.existsSync(stagingDir!)).toBe(false);
    expect(fs.readdirSync(destDir)).toEqual([]);
  });

  it("removes staging synchronously when the process exits after timeout", async () => {
    vi.useFakeTimers();
    const destDir = path.join(testDir, "dest");
    const previousExitListeners = new Set(process.rawListeners("exit"));
    let stagingDir: string | undefined;
    let downloadStarted = false;
    vi.mocked(downloadTemplate).mockImplementationOnce(
      async (_source, options) => {
        stagingDir = options?.dir;
        downloadStarted = true;
        return await new Promise<never>(() => undefined);
      },
    );

    const result = downloadProject("templates/default", destDir);
    await vi.waitFor(() => expect(downloadStarted).toBe(true), {
      timeout: 1_000,
    });
    const rejection = expect(result).rejects.toThrow("Download timed out");
    await vi.advanceTimersByTimeAsync(DOWNLOAD_TIMEOUT_MS);
    await rejection;

    const exitListener = process
      .rawListeners("exit")
      .find((listener) => !previousExitListeners.has(listener));
    expect(exitListener).toBeDefined();
    exitListener?.call(process, 1);

    expect(stagingDir).toBeDefined();
    expect(fs.existsSync(stagingDir!)).toBe(false);
    expect(fs.existsSync(destDir)).toBe(false);
    cleanupPendingProjectDownloads();
  });

  it("restores DEBUG when staging setup fails", async () => {
    const previousDebug = process.env.DEBUG;
    process.env.DEBUG = "assistant-ui:*";
    const mkdtemp = vi
      .spyOn(fs.promises, "mkdtemp")
      .mockRejectedValueOnce(new Error("staging failed"));

    try {
      await expect(
        downloadProject("templates/default", path.join(testDir, "dest")),
      ).rejects.toThrow("staging failed");
      expect(process.env.DEBUG).toBe("assistant-ui:*");
    } finally {
      mkdtemp.mockRestore();
      if (previousDebug === undefined) delete process.env.DEBUG;
      else process.env.DEBUG = previousDebug;
    }
  });

  it("falls back to temporary staging when the destination parent is read-only", async () => {
    const originalMkdtemp = fs.promises.mkdtemp.bind(fs.promises);
    const denied = Object.assign(new Error("read-only parent"), {
      code: "EROFS",
    });
    const mkdtemp = vi
      .spyOn(fs.promises, "mkdtemp")
      .mockRejectedValueOnce(denied)
      .mockImplementation(originalMkdtemp);
    const destDir = path.join(testDir, "dest");

    await downloadProject("templates/default", destDir);

    expect(mkdtemp).toHaveBeenCalledTimes(2);
    expect(mkdtemp.mock.calls[1]?.[0]).toBe(
      path.join(os.tmpdir(), ".assistant-ui-download-"),
    );
    expect(fs.existsSync(destDir)).toBe(true);
  });

  it("refuses to write through a destination that is a symbolic link", async () => {
    const victim = path.join(testDir, "victim");
    fs.mkdirSync(victim);
    fs.writeFileSync(path.join(victim, "package.json"), "victim");
    const destDir = path.join(testDir, "dest");
    fs.symlinkSync(victim, destDir);
    vi.mocked(downloadTemplate).mockImplementationOnce(
      async (_source, options) => {
        if (!options?.dir) throw new Error("Missing staging directory");
        fs.writeFileSync(path.join(options.dir, "package.json"), "{}");
        return {} as never;
      },
    );

    await expect(downloadProject("templates/default", destDir)).rejects.toThrow(
      "is not a directory",
    );

    expect(fs.readFileSync(path.join(victim, "package.json"), "utf8")).toBe(
      "victim",
    );
  });

  it("stops writing once the destination is swapped for another directory", async () => {
    const victim = path.join(testDir, "victim");
    fs.mkdirSync(victim);
    fs.writeFileSync(path.join(victim, "a.txt"), "victim");
    fs.writeFileSync(path.join(victim, "b.txt"), "victim");
    const destDir = path.join(testDir, "dest");
    vi.mocked(downloadTemplate).mockImplementationOnce(
      async (_source, options) => {
        if (!options?.dir) throw new Error("Missing staging directory");
        fs.writeFileSync(path.join(options.dir, "a.txt"), "template");
        fs.writeFileSync(path.join(options.dir, "b.txt"), "template");
        return {} as never;
      },
    );
    const rename = fs.promises.rename;
    vi.spyOn(fs.promises, "rename").mockImplementationOnce(async (from, to) => {
      await rename(from, to);
      fs.renameSync(destDir, path.join(testDir, "moved"));
      fs.symlinkSync(victim, destDir);
    });

    await expect(downloadProject("templates/default", destDir)).rejects.toThrow(
      "was replaced while the project was being written",
    );

    expect(fs.readFileSync(path.join(victim, "a.txt"), "utf8")).toBe("victim");
    expect(fs.readFileSync(path.join(victim, "b.txt"), "utf8")).toBe("victim");
  });

  it("copies staged entries when cross-device rename is unavailable", async () => {
    const destDir = path.join(testDir, "dest");
    vi.mocked(downloadTemplate).mockImplementationOnce(
      async (_source, options) => {
        if (!options?.dir) throw new Error("Missing staging directory");
        fs.writeFileSync(path.join(options.dir, "package.json"), "{}");
        return {} as never;
      },
    );
    const crossDevice = Object.assign(new Error("cross-device rename"), {
      code: "EXDEV",
    });
    vi.spyOn(fs.promises, "rename").mockRejectedValueOnce(crossDevice);

    await downloadProject("templates/default", destDir);

    expect(fs.readFileSync(path.join(destDir, "package.json"), "utf8")).toBe(
      "{}",
    );
  });
});

describe("scaffoldProject", () => {
  it("downloads from GitHub sources", async () => {
    const destDir = path.join(testDir, "dest");
    await scaffoldProject("templates/default", destDir, {
      kind: "github",
      ref: "v1.0.0",
    });

    expect(downloadTemplate).toHaveBeenCalledWith(
      "gh:assistant-ui/assistant-ui/templates/default#v1.0.0",
      expect.objectContaining({
        dir: expect.stringContaining(".assistant-ui-download-"),
        force: true,
        silent: true,
      }),
    );
  });

  it("copies from a local assistant-ui repo root", async () => {
    const repoRoot = path.join(testDir, "repo");
    const destDir = path.join(testDir, "dest");
    const templateDir = path.join(repoRoot, "templates", "default");
    fs.mkdirSync(path.join(templateDir, "app"), { recursive: true });
    fs.mkdirSync(path.join(templateDir, "node_modules", "pkg"), {
      recursive: true,
    });
    fs.mkdirSync(path.join(templateDir, ".next", "server"), {
      recursive: true,
    });
    fs.mkdirSync(path.join(templateDir, "dist"), { recursive: true });
    fs.mkdirSync(path.join(templateDir, "build"), { recursive: true });
    fs.writeFileSync(path.join(templateDir, "package.json"), "{}");
    fs.writeFileSync(path.join(templateDir, "app", "page.tsx"), "export {};");
    fs.writeFileSync(
      path.join(templateDir, "node_modules", "pkg", "index.js"),
      "module.exports = {};",
    );
    fs.writeFileSync(path.join(templateDir, ".next", "server", "page.js"), "");
    fs.writeFileSync(path.join(templateDir, "dist", "index.js"), "");
    fs.writeFileSync(path.join(templateDir, "build", "index.js"), "");

    await scaffoldProject("templates/default", destDir, {
      kind: "local",
      rootDir: repoRoot,
    });

    expect(fs.existsSync(path.join(destDir, "package.json"))).toBe(true);
    expect(fs.existsSync(path.join(destDir, "app", "page.tsx"))).toBe(true);
    expect(fs.existsSync(path.join(destDir, "node_modules"))).toBe(false);
    expect(fs.existsSync(path.join(destDir, ".next"))).toBe(false);
    expect(fs.existsSync(path.join(destDir, "dist"))).toBe(false);
    expect(fs.existsSync(path.join(destDir, "build"))).toBe(false);
    expect(downloadTemplate).not.toHaveBeenCalled();
  });

  it("rejects missing local project sources", async () => {
    await expect(
      scaffoldProject("templates/missing", path.join(testDir, "dest"), {
        kind: "local",
        rootDir: testDir,
      }),
    ).rejects.toThrow("Local project source does not exist:");
  });
});

describe("transformProject — hasLocalComponents: true", () => {
  it("transforms package.json correctly", async () => {
    writeJSON("package.json", {
      name: "old-name",
      dependencies: {
        "@assistant-ui/react": "workspace:*",
        "@assistant-ui/ui": "workspace:*",
        next: "^15.0.0",
      },
      devDependencies: {
        "@assistant-ui/x-buildutils": "workspace:*",
        typescript: "^5.0.0",
      },
    });

    await transformProject(testDir, {
      ...defaultOpts,
      hasLocalComponents: true,
    });

    const pkg = readJSON("package.json");
    expect(pkg.dependencies["@assistant-ui/react"]).toBe("latest");
    expect(pkg.dependencies.next).toBe("^15.0.0");
    expect(pkg.dependencies["@assistant-ui/ui"]).toBeUndefined();
    expect(pkg.devDependencies["@assistant-ui/x-buildutils"]).toBeUndefined();
    expect(pkg.devDependencies.typescript).toBe("^5.0.0");
    expect(pkg.name).toBe(path.basename(testDir));
  });

  it("sanitizes tsconfig and css files", async () => {
    writeJSON("package.json", { name: "test", dependencies: {} });
    writeJSON("tsconfig.json", {
      extends: "@assistant-ui/x-buildutils/ts/base",
      compilerOptions: {
        paths: {
          "@/*": ["./*"],
          "@/components/assistant-ui/*": [
            "../../packages/ui/src/components/react/assistant-ui/*",
          ],
          "@assistant-ui/*": ["../../packages/*/src"],
        },
      },
    });
    writeFile(
      "app/globals.css",
      '@source "../../packages/ui/src";\nbody { margin: 0; }\n',
    );

    await transformProject(testDir, {
      ...defaultOpts,
      hasLocalComponents: true,
    });

    const tsconfig = readJSON("tsconfig.json");
    expect(tsconfig.extends).toBeUndefined();
    expect(tsconfig.compilerOptions.target).toBe("ESNext");
    const paths = tsconfig.compilerOptions.paths;
    expect(paths["@/components/assistant-ui/*"]).toBeUndefined();
    expect(paths["@assistant-ui/*"]).toBeUndefined();
    expect(paths["@/*"]).toEqual(["./*"]);
    expect(readFile("app/globals.css")).not.toContain("packages/ui/src");
  });

  it("does not install registry components", async () => {
    writeJSON("package.json", { name: "test", dependencies: {} });
    writeFile(
      "app/page.tsx",
      'import { Button } from "@/components/ui/button";\n',
    );

    await transformProject(testDir, {
      ...defaultOpts,
      skipInstall: false,
      hasLocalComponents: true,
    });

    const dlxCalls = mocks.spawn.mock.calls.filter(isDlxCall);
    expect(dlxCalls).toHaveLength(0);
  });
});

describe("transformProject — every template and example", () => {
  const repoRoot = path.resolve(import.meta.dirname, "../../../..");

  it.each(PROJECT_METADATA)(
    "makes $name stand on its own",
    async ({ path: repoPath, hasLocalComponents }) => {
      await scaffoldProject(repoPath, testDir, {
        kind: "local",
        rootDir: repoRoot,
      });
      await transformProject(testDir, { ...defaultOpts, hasLocalComponents });

      // shadcn adds no component without one, and create still succeeds.
      if (!hasLocalComponents)
        expect(fs.existsSync(path.join(testDir, "components.json"))).toBe(true);

      const leftovers = fs
        .readdirSync(testDir, { recursive: true, encoding: "utf-8" })
        .filter((file) => /\.(json|css|[cm]?[jt]sx?)$/.test(file))
        .filter((file) => readFile(file).includes("../../packages/"));
      expect(leftovers).toEqual([]);
    },
  );
});

describe("transformProject — hasLocalComponents: false", () => {
  beforeEach(() => {
    writeJSON("package.json", { name: "test", dependencies: {} });
  });

  async function run() {
    return transformProject(testDir, {
      ...defaultOpts,
      hasLocalComponents: false,
    });
  }

  // tsconfig tests
  describe("tsconfig transforms", () => {
    it("accepts comments and trailing commas", async () => {
      writeFile(
        "tsconfig.json",
        `{
  // Paths inherited from the monorepo scaffold
  "compilerOptions": {
    "paths": {
      "@/components/ui/*": ["../../packages/ui/src/components/react/ui/*"],
      "@/*": ["./*"],
    },
  },
}`,
      );

      await run();

      const tsconfig = readJSON("tsconfig.json");
      expect(
        tsconfig.compilerOptions.paths["@/components/ui/*"],
      ).toBeUndefined();
      expect(tsconfig.compilerOptions.paths["@/*"]).toEqual(["./*"]);
    });

    it("transforms every root tsconfig and keeps its other paths", async () => {
      writeJSON("tsconfig.typecheck.json", {
        extends: "./tsconfig.json",
        compilerOptions: {
          paths: {
            "@/components/ui/*": [
              "../../packages/ui/src/components/react-native/ui/*",
            ],
            "react-native": ["./node_modules/react-native/index.d.ts"],
            "@/*": ["./*"],
          },
        },
      });

      await run();

      expect(readJSON("tsconfig.typecheck.json")).toEqual({
        extends: "./tsconfig.json",
        compilerOptions: {
          paths: {
            "react-native": ["./node_modules/react-native/index.d.ts"],
            "@/*": ["./*"],
          },
        },
      });
    });

    it("stops at a tsconfig it cannot read", async () => {
      fs.mkdirSync(path.join(testDir, "tsconfig.json"));

      await expect(run()).rejects.toThrow("EISDIR");
    });

    it("rejects malformed JSONC", async () => {
      writeFile(
        "tsconfig.json",
        `{
  "compilerOptions": {
    "strict": true,,
  },
}`,
      );

      await expect(run()).rejects.toThrow("Invalid tsconfig.json");
    });

    it("removes workspace paths", async () => {
      writeJSON("tsconfig.json", {
        compilerOptions: {
          paths: {
            "@/components/assistant-ui/*": ["./components/assistant-ui/*"],
            "@/components/icons/*": ["./components/icons/*"],
            "@/components/ui/*": ["./components/ui/*"],
            "@/components/ui/radix/*": [
              "../../packages/ui/src/components/react/ui/radix/*",
            ],
            "@/hooks/*": ["./hooks/*"],
            "@/lib/utils": ["./lib/utils"],
            "@assistant-ui/ui/*": ["../../packages/ui/src/*"],
            "@/*": ["./*"],
          },
        },
      });

      await run();

      const tsconfig = readJSON("tsconfig.json");
      const paths = tsconfig.compilerOptions.paths;
      expect(paths["@/components/assistant-ui/*"]).toBeUndefined();
      expect(paths["@/components/icons/*"]).toBeUndefined();
      expect(paths["@/components/ui/*"]).toBeUndefined();
      expect(paths["@/components/ui/radix/*"]).toBeUndefined();
      expect(paths["@/hooks/*"]).toBeUndefined();
      expect(paths["@/lib/utils"]).toBeUndefined();
      expect(paths["@assistant-ui/ui/*"]).toBeUndefined();
      expect(paths["@/*"]).toEqual(["./*"]);
    });

    it("removes monorepo-escaping path targets", async () => {
      writeJSON("tsconfig.json", {
        compilerOptions: {
          paths: {
            "@/*": ["./*"],
            "@assistant-ui/*": ["../../packages/*/src"],
            "@assistant-ui/core/*": ["../../packages/core/src/*"],
            "@shared/*": ["../shared/*"],
            "assistant-stream": ["../../packages/assistant-stream/src"],
            "assistant-stream/*": ["../../packages/assistant-stream/src/*"],
          },
        },
      });

      await run();

      const paths = readJSON("tsconfig.json").compilerOptions.paths;
      expect(paths["@assistant-ui/*"]).toBeUndefined();
      expect(paths["@assistant-ui/core/*"]).toBeUndefined();
      expect(paths["@shared/*"]).toBeUndefined();
      expect(paths["assistant-stream"]).toBeUndefined();
      expect(paths["assistant-stream/*"]).toBeUndefined();
      expect(paths["@/*"]).toEqual(["./*"]);
    });

    it("inlines x-buildutils/ts/next config with Next.js settings", async () => {
      writeJSON("tsconfig.json", {
        extends: "@assistant-ui/x-buildutils/ts/next",
        compilerOptions: {
          baseUrl: ".",
        },
      });

      await run();

      const tsconfig = readJSON("tsconfig.json");
      expect(tsconfig.extends).toBeUndefined();
      expect(tsconfig.compilerOptions.target).toBe("ESNext");
      expect(tsconfig.compilerOptions.jsx).toBe("react-jsx");
      expect(tsconfig.compilerOptions.plugins).toEqual([{ name: "next" }]);
      // User's baseUrl should be preserved
      expect(tsconfig.compilerOptions.baseUrl).toBe(".");
    });

    it("deletes empty paths object after removing workspace paths", async () => {
      writeJSON("tsconfig.json", {
        compilerOptions: {
          paths: {
            "@/components/assistant-ui/*": ["./components/assistant-ui/*"],
            "@/components/icons/*": ["./components/icons/*"],
            "@/components/ui/*": ["./components/ui/*"],
            "@/hooks/*": ["./hooks/*"],
            "@/lib/utils": ["./lib/utils"],
            "@assistant-ui/ui/*": ["../../packages/ui/src/*"],
          },
        },
      });

      await run();

      const tsconfig = readJSON("tsconfig.json");
      expect(tsconfig.compilerOptions.paths).toBeUndefined();
    });

    it("inlines x-buildutils/ts/base config without Next.js settings", async () => {
      writeJSON("tsconfig.json", {
        extends: "@assistant-ui/x-buildutils/ts/base",
        compilerOptions: {
          baseUrl: ".",
        },
      });

      await run();

      const tsconfig = readJSON("tsconfig.json");
      expect(tsconfig.extends).toBeUndefined();
      expect(tsconfig.compilerOptions.target).toBe("ESNext");
      expect(tsconfig.compilerOptions.jsx).toBe("react-jsx");
      expect(tsconfig.compilerOptions.plugins).toBeUndefined();
      expect(tsconfig.compilerOptions.baseUrl).toBe(".");
    });
  });

  // CSS transform tests
  describe("CSS transforms", () => {
    it("removes @source lines pointing at packages/ui/src", async () => {
      writeFile(
        "app/globals.css",
        '@source "../../packages/ui/src";\n@tailwind base;\nbody { margin: 0; }\n',
      );

      await run();

      const css = readFile("app/globals.css");
      expect(css).not.toContain("packages/ui/src");
      expect(css).toContain("@tailwind base");
      expect(css).toContain("body { margin: 0; }");
    });

    it("leaves other @source lines untouched", async () => {
      writeFile(
        "app/globals.css",
        '@source "./components";\n@source "../../packages/ui/src";\nbody {}\n',
      );

      await run();

      const css = readFile("app/globals.css");
      expect(css).toContain('@source "./components"');
      expect(css).not.toContain("packages/ui/src");
    });
  });

  // Component scanning tests
  describe("component scanning", () => {
    it("installs shadcn and assistant-ui components in a single shadcn add call", async () => {
      writeFile(
        "app/page.tsx",
        'import { Thread } from "@/components/assistant-ui/elements/thread.aui.tsx";\nimport { MarkdownText } from "@/components/assistant-ui/elements/markdown-text.tsx";\nimport { StreamingText } from "@/components/assistant-ui/elements/streaming-text.tsx";\nimport { Button } from "@/components/ui/button.tsx";\nexport default function Page() { return <Thread />; }\n',
      );

      await transformProject(testDir, {
        ...defaultOpts,
        skipInstall: false,
        hasLocalComponents: false,
      });

      const addCalls = mocks.spawn.mock.calls.filter(
        ([cmd, args]) =>
          cmd === TEST_DLX_CMD &&
          args.includes(SHADCN_PACKAGE) &&
          args.includes("add"),
      );
      expect(addCalls).toHaveLength(1);

      const args = addCalls[0]![1] as string[];
      expect(args).toContain("button");
      expect(args).toContain("@assistant-ui/utils");
      expect(args).not.toContain("utils");
      expect(args).toContain("@assistant-ui/thread");
      expect(args).toContain("@assistant-ui/markdown-text");
      expect(args).toContain("@assistant-ui/elements-streaming-text");
      expect(args).not.toContain("@assistant-ui/elements-markdown-text");
      expect(args).not.toContain("button.tsx");
      expect(args).not.toContain("@assistant-ui/thread.tsx");
    });

    it("uses native registry URLs for a React Native scaffold", async () => {
      writeJSON("package.json", {
        name: "test",
        dependencies: { "react-native": "0.86.3" },
      });
      writeFile(
        "app/page.tsx",
        'import { Thread } from "@/components/assistant-ui/elements/thread.aui.tsx";\nimport { Icon } from "@/components/ui/icon";\n',
      );

      await transformProject(testDir, {
        ...defaultOpts,
        skipInstall: false,
        hasLocalComponents: false,
      });

      const addCall = mocks.spawn.mock.calls.find(
        ([cmd, args]) =>
          cmd === TEST_DLX_CMD &&
          args.includes(SHADCN_PACKAGE) &&
          args.includes("add"),
      );
      const args = addCall![1] as string[];

      expect(args).toContain("https://r.assistant-ui.com/utils.json");
      expect(args).not.toContain(
        "https://r.assistant-ui.com/native/utils.json",
      );
      expect(args).toContain("https://r.assistant-ui.com/native/thread.json");
      expect(args).toContain("https://r.assistant-ui.com/native/icon.json");
    });

    it("returns the deferred registry command for a React Native scaffold when skipInstall is true", async () => {
      writeJSON("package.json", {
        name: "test",
        dependencies: { "react-native": "0.86.3" },
      });
      writeFile(
        "app/page.tsx",
        'import { Thread } from "@/components/assistant-ui/elements/thread.aui.tsx";\nimport { Icon } from "@/components/ui/icon";\n',
      );

      const result = await transformProject(testDir, {
        ...defaultOpts,
        hasLocalComponents: false,
      });

      expect(result.registryInstallCommand).toContain(`${SHADCN_PACKAGE} add`);
      expect(result.registryInstallCommand).toContain(
        "https://r.assistant-ui.com/utils.json",
      );
      expect(result.registryInstallCommand).toContain(
        "https://r.assistant-ui.com/native/thread.json",
      );
      expect(result.registryInstallCommand).toContain(
        "https://r.assistant-ui.com/native/icon.json",
      );
      const dlxCalls = mocks.spawn.mock.calls.filter(isDlxCall);
      expect(dlxCalls).toHaveLength(0);
    });

    it("skips shadcn when skipInstall is true even without local components", async () => {
      writeFile(
        "app/page.tsx",
        'import { Thread } from "@/components/assistant-ui/elements/thread.aui.tsx";\nimport { Button } from "@/components/ui/button.tsx";\nexport default function Page() { return <Thread />; }\n',
      );

      await run();

      const dlxCalls = mocks.spawn.mock.calls.filter(isDlxCall);
      expect(dlxCalls).toHaveLength(0);
    });
  });
});

describe("transformProject — install behavior", () => {
  it("spawns the correct package manager install command", async () => {
    writeJSON("package.json", { name: "test", dependencies: {} });

    await transformProject(testDir, {
      ...defaultOpts,
      hasLocalComponents: true,
      skipInstall: false,
    });

    expect(mocks.spawn).toHaveBeenCalledWith(
      TEST_PM,
      ["install"],
      expect.objectContaining({ cwd: testDir }),
    );
  });
});

describe("transformProject — failed install", () => {
  const install = () => {
    writeJSON("package.json", { name: "test", dependencies: {} });
    writeFile(
      "app/page.tsx",
      'import { Button } from "@/components/ui/button";\n',
    );
    return transformProject(testDir, {
      ...defaultOpts,
      hasLocalComponents: false,
      skipInstall: false,
    });
  };
  const exitInstall = (...args: [number | null, string?]) =>
    mocks.spawn.mockImplementationOnce(() => {
      const ee = new EventEmitter();
      setTimeout(() => ee.emit("close", ...args), 0);
      return ee;
    });

  it("reports it with the component install that is left, and runs nothing more", async () => {
    exitInstall(1);

    const result = await install();

    expect(result.dependencyInstallFailure?.message).toBe(
      `${TEST_PM} install exited with code 1`,
    );
    expect(result.registryInstallCommand).toContain(SHADCN_PACKAGE);
    expect(mocks.spawn).toHaveBeenCalledTimes(1);
  });

  it("names a package manager that is not installed", async () => {
    mocks.spawn.mockImplementationOnce(() => {
      const ee = new EventEmitter();
      const error = Object.assign(new Error("spawn ENOENT"), {
        code: "ENOENT",
      });
      setTimeout(() => ee.emit("error", error), 0);
      return ee;
    });

    const result = await install();

    expect(result.dependencyInstallFailure?.message).toBe(
      `${TEST_PM} is not installed`,
    );
  });

  it("still throws when a signal ended it", async () => {
    exitInstall(null, "SIGINT");

    await expect(install()).rejects.toThrow("Process terminated by SIGINT");
  });
});

describe("installShadcnRegistry behavior", () => {
  it("reports the failure when shadcn exits non-zero", async () => {
    // First spawn call is `pm install` (skipInstall: false); let it succeed.
    mocks.spawn.mockImplementationOnce(() => {
      const ee = new EventEmitter();
      setTimeout(() => ee.emit("close", 0), 0);
      return ee;
    });
    // Second spawn call is `shadcn add`; emit non-zero exit.
    mocks.spawn.mockImplementationOnce(() => {
      const ee = new EventEmitter();
      setTimeout(() => ee.emit("close", 1), 0);
      return ee;
    });

    writeJSON("package.json", { name: "test", dependencies: {} });
    writeFile(
      "app/page.tsx",
      'import { Button } from "@/components/ui/button";\n',
    );

    const result = await transformProject(testDir, {
      ...defaultOpts,
      skipInstall: false,
      hasLocalComponents: false,
    });

    expect(result.registryInstallFailure?.retryCommand).toContain(
      SHADCN_PACKAGE,
    );
    expect(result.registryInstallFailure?.retryCommand).not.toMatch(/--yes$/);
  });

  it("installs components through npx under Yarn Classic", async () => {
    mocks.spawnSync.mockReturnValueOnce({ stdout: "1.22.22\n" });
    writeJSON("package.json", { name: "test", dependencies: {} });
    writeFile(
      "app/page.tsx",
      'import { Button } from "@/components/ui/button";\n',
    );

    await transformProject(testDir, {
      packageManager: "yarn",
      skipInstall: false,
      hasLocalComponents: false,
    });

    expect(mocks.spawnSync).toHaveBeenLastCalledWith(
      "yarn",
      ["--version"],
      expect.objectContaining({ cwd: testDir }),
    );
    expect(mocks.spawn.mock.calls.map(([command]) => command)).toEqual([
      "yarn",
      "npx",
    ]);
    expect(mocks.spawn).toHaveBeenLastCalledWith(
      "npx",
      expect.arrayContaining(["--yes", SHADCN_PACKAGE, "add", "button"]),
      expect.objectContaining({ cwd: testDir }),
    );
  });

  it("reports no failure when shadcn succeeds", async () => {
    writeJSON("package.json", { name: "test", dependencies: {} });
    writeFile(
      "app/page.tsx",
      'import { Button } from "@/components/ui/button";\n',
    );

    const result = await transformProject(testDir, {
      ...defaultOpts,
      skipInstall: false,
      hasLocalComponents: false,
    });

    expect(result.registryInstallFailure).toBeUndefined();
  });
});
