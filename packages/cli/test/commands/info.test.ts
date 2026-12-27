import fs, { type PathLike } from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  findWorkspaceRoot,
  info,
  satisfiesRange,
} from "../../src/commands/info";

const existsSyncOverride = vi.hoisted(() => {
  vi.stubGlobal("__AUI_PACKAGE_VERSION__", "1.2.3");
  return vi.fn<(candidate: PathLike) => boolean | undefined>();
});

vi.mock("node:fs", async (importOriginal) => {
  const original = await importOriginal<typeof import("node:fs")>();
  return {
    ...original,
    existsSync: (candidate: PathLike) =>
      existsSyncOverride(candidate) ?? original.existsSync(candidate),
  };
});

function writePackage(
  root: string,
  name: string,
  packageJson: Record<string, unknown>,
) {
  const directory = path.join(root, "node_modules", ...name.split("/"));
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(
    path.join(directory, "package.json"),
    JSON.stringify({ name, ...packageJson }),
  );
}

describe("satisfiesRange", () => {
  it.each([
    ["18.3.1", "^18 || ^19"],
    ["19.2.0", "^18 || ^19"],
    ["7.0.0", "^5 || ^6 || ^7"],
    ["0.15.4", "^0.15.0"],
    ["0.5.0", ">=0.5.0"],
  ])("accepts %s for %s", (version, range) => {
    expect(satisfiesRange(version, range)).toBe(true);
  });

  it.each([
    ["20.0.0", "^18 || ^19"],
    ["8.0.0", "^5 || ^6 || ^7"],
    ["0.14.9", "^0.15.0"],
    ["0.16.0", "^0.15.0"],
    ["0.4.9", ">=0.5.0"],
  ])("rejects %s for %s", (version, range) => {
    expect(satisfiesRange(version, range)).toBe(false);
  });

  it.each(["*", "any"])("accepts the unrestricted %s range", (range) => {
    expect(satisfiesRange("20.0.0", range)).toBe(true);
  });

  it("accepts prerelease versions that satisfy the peer range", () => {
    expect(satisfiesRange("19.1.0-rc.1", "^18 || ^19")).toBe(true);
  });

  it.each(["workspace:*", "workspace:^19.0.0", "workspace:^", "workspace:~"])(
    "accepts workspace protocol range %s",
    (range) => {
      expect(satisfiesRange("19.2.0", range)).toBe(true);
    },
  );
});

describe("findWorkspaceRoot", () => {
  it("detects a pnpm workspace from the workspace root", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "aui-info-workspace-"));

    try {
      fs.writeFileSync(path.join(root, "pnpm-workspace.yaml"), "packages: []");

      expect(findWorkspaceRoot(root)).toBe(root);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it("detects package.json workspaces from the workspace root", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "aui-info-workspace-"));

    try {
      fs.writeFileSync(
        path.join(root, "package.json"),
        JSON.stringify({ workspaces: ["apps/*"] }),
      );

      expect(findWorkspaceRoot(root)).toBe(root);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it("finds the workspace root from a nested project", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "aui-info-workspace-"));
    const project = path.join(root, "apps", "chat");

    try {
      fs.mkdirSync(project, { recursive: true });
      fs.writeFileSync(path.join(root, "pnpm-workspace.yaml"), "packages: []");

      expect(findWorkspaceRoot(project)).toBe(root);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it("returns null outside a workspace", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "aui-info-project-"));

    try {
      expect(findWorkspaceRoot(root)).toBeNull();
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it("checks the filesystem root for workspace markers", () => {
    const root = path.parse(process.cwd()).root;
    const workspaceFile = path.join(root, "pnpm-workspace.yaml");
    existsSyncOverride.mockImplementation((candidate) =>
      candidate === workspaceFile ? true : undefined,
    );

    try {
      expect(findWorkspaceRoot(root)).toBe(root);
    } finally {
      existsSyncOverride.mockReset();
    }
  });
});

describe("info command", () => {
  it("prints recovery details for invalid package.json", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "aui-info-invalid-"));
    const packageJsonPath = path.join(root, "package.json");
    const exitSpy = vi.spyOn(process, "exit").mockImplementation(() => {
      throw new Error("process.exit");
    });
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    try {
      fs.writeFileSync(packageJsonPath, "{ invalid json", "utf8");

      await expect(
        info.parseAsync(["node", "info", "--cwd", root], {
          from: "node",
        }),
      ).rejects.toThrow("process.exit");

      expect(exitSpy).toHaveBeenCalledWith(1);

      const stderr = consoleError.mock.calls.flat().join("\n");
      expect(stderr).toContain("Could not parse package.json.");
      expect(stderr).toContain(
        `Package path: ${path.join(fs.realpathSync(root), "package.json")}`,
      );
      expect(stderr).toContain(
        "Fix the JSON syntax in that file, then run: assistant-ui info",
      );
      expect(stderr).not.toContain("SyntaxError");
    } finally {
      exitSpy.mockRestore();
      consoleError.mockRestore();
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it("finds hoisted packages from a symlinked workspace project", async () => {
    const fixture = fs.mkdtempSync(path.join(os.tmpdir(), "aui-info-link-"));
    const root = path.join(fixture, "workspace");
    const app = path.join(root, "packages", "app");
    const linkedApp = path.join(fixture, "linked-app");
    const consoleLog = vi.spyOn(console, "log").mockImplementation(() => {});

    try {
      fs.mkdirSync(app, { recursive: true });
      fs.writeFileSync(path.join(app, "pnpm-lock.yaml"), "");
      fs.writeFileSync(
        path.join(root, "package.json"),
        JSON.stringify({ private: true, workspaces: ["packages/*"] }),
      );
      fs.writeFileSync(
        path.join(app, "package.json"),
        JSON.stringify({
          name: "app",
          dependencies: { "@assistant-ui/react": "0.14.5" },
        }),
      );
      writePackage(root, "@assistant-ui/react", { version: "0.14.5" });
      fs.symlinkSync(
        app,
        linkedApp,
        process.platform === "win32" ? "junction" : "dir",
      );

      await info.parseAsync(["node", "info", "--cwd", linkedApp], {
        from: "node",
      });

      const output = consoleLog.mock.calls.flat().join("\n");
      expect(output).toContain("Monorepo:         yes");
      expect(output).toContain("@assistant-ui/react");
    } finally {
      consoleLog.mockRestore();
      fs.rmSync(fixture, { recursive: true, force: true });
    }
  });

  it("includes declared assistant-ui integrations and their peer warnings", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "aui-info-"));
    const consoleLog = vi.spyOn(console, "log").mockImplementation(() => {});

    try {
      fs.writeFileSync(path.join(root, "pnpm-lock.yaml"), "");
      fs.writeFileSync(
        path.join(root, "package.json"),
        JSON.stringify({
          name: "fixture",
          dependencies: {
            "@assistant-ui/react-mcp": "0.0.17",
            "assistant-stream": "0.3.25",
            react: "20.0.0",
          },
          devDependencies: {
            "@assistant-ui/react-generative-ui": "0.0.7",
          },
        }),
      );
      writePackage(root, "@assistant-ui/react-mcp", {
        version: "0.0.17",
        peerDependencies: { react: "^18 || ^19" },
      });
      writePackage(root, "@assistant-ui/react-generative-ui", {
        version: "0.0.7",
      });
      writePackage(root, "assistant-stream", { version: "0.3.25" });
      writePackage(root, "react", { version: "20.0.0" });

      await info.parseAsync(["node", "info", "--cwd", root], {
        from: "node",
      });

      const output = consoleLog.mock.calls.flat().join("\n");
      expect(output).toContain("assistant-ui CLI: 1.2.3");
      expect(output).toContain("@assistant-ui/react-mcp");
      expect(output).toContain("@assistant-ui/react-generative-ui");
      expect(output).toContain("assistant-stream");
      expect(output).toContain(
        "@assistant-ui/react-mcp requires react ^18 || ^19, found 20.0.0",
      );
    } finally {
      consoleLog.mockRestore();
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it("reports unscoped packages and the upstream SDKs installed adapters peer on", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "aui-info-"));
    const consoleLog = vi.spyOn(console, "log").mockImplementation(() => {});

    try {
      fs.writeFileSync(
        path.join(root, "package.json"),
        JSON.stringify({
          name: "fixture",
          dependencies: {
            "@assistant-ui/react-langgraph": "0.7.0",
            "@langchain/langgraph-sdk": "1.2.0",
            "tw-shimmer": "0.4.0",
            tailwindcss: "4.1.0",
            lodash: "4.17.21",
          },
        }),
      );
      writePackage(root, "@assistant-ui/react-langgraph", {
        version: "0.7.0",
        peerDependencies: {
          "@assistant-ui/react": "^0.12.0",
          "@langchain/langgraph-sdk": "^1.0.0",
        },
      });
      writePackage(root, "@langchain/langgraph-sdk", { version: "1.2.0" });
      writePackage(root, "tw-shimmer", { version: "0.4.0" });
      writePackage(root, "tailwindcss", { version: "4.1.0" });
      writePackage(root, "lodash", { version: "4.17.21" });

      await info.parseAsync(["node", "info", "--cwd", root], {
        from: "node",
      });

      const output = consoleLog.mock.calls.flat().join("\n");
      expect(output).toMatch(/tw-shimmer\s+0\.4\.0/);
      expect(output).toMatch(/@langchain\/langgraph-sdk\s+1\.2\.0/);
      expect(output).toMatch(/tailwindcss\s+4\.1\.0/);
      expect(output).not.toContain("lodash");
    } finally {
      consoleLog.mockRestore();
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it.each([
    { output: "9.8.7", code: 0, expected: "9.8.7" },
    { output: "", code: 0, expected: "unknown" },
    { output: "9.8.7", code: 1, expected: "unknown" },
    { output: null, code: null, expected: "unknown" },
  ])(
    "reports npm $expected for output $output and exit code $code",
    async ({ output, code, expected }) => {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), "aui-info-pm-"));
      const bin = path.join(root, "bin");
      const consoleLog = vi.spyOn(console, "log").mockImplementation(() => {});

      try {
        fs.writeFileSync(path.join(root, "package.json"), "{}");
        fs.writeFileSync(path.join(root, "package-lock.json"), "{}");
        fs.mkdirSync(bin);
        if (output !== null) {
          if (process.platform === "win32") {
            fs.writeFileSync(
              path.join(bin, "npm.cmd"),
              `@echo off\r\necho(${output}\r\nexit /b ${code}\r\n`,
            );
          } else {
            fs.writeFileSync(
              path.join(bin, "npm"),
              `#!/bin/sh\necho "${output}"\nexit ${code}\n`,
              { mode: 0o755 },
            );
          }
        }
        vi.stubEnv("PATH", bin);
        vi.stubEnv("PATHEXT", ".CMD");

        await info.parseAsync(["--cwd", root], { from: "user" });

        const report = consoleLog.mock.calls.flat().join("\n").split("```")[1];
        expect(report?.split("\n")).toContain(
          `  Package Manager:  npm ${expected}`,
        );
      } finally {
        vi.unstubAllEnvs();
        consoleLog.mockRestore();
        fs.rmSync(root, { recursive: true, force: true });
      }
    },
  );

  it("lists a first-party peer once, under Packages", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "aui-info-"));
    const consoleLog = vi.spyOn(console, "log").mockImplementation(() => {});

    try {
      fs.writeFileSync(
        path.join(root, "package.json"),
        JSON.stringify({
          name: "fixture",
          dependencies: { "@assistant-ui/react": "0.12.0" },
        }),
      );
      writePackage(root, "@assistant-ui/react", { version: "0.12.0" });
      writePackage(root, "@assistant-ui/core", {
        version: "0.1.0",
        peerDependencies: { "assistant-cloud": "^0.2.1" },
      });
      writePackage(root, "assistant-cloud", { version: "0.2.1" });

      await info.parseAsync(["node", "info", "--cwd", root], {
        from: "node",
      });

      const report = consoleLog.mock.calls.flat().join("\n").split("```")[1];
      expect(report?.match(/assistant-cloud\s+0\.2\.1/g)).toHaveLength(1);
    } finally {
      consoleLog.mockRestore();
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
