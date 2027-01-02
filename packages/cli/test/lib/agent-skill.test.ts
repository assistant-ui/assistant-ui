import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const mocks = vi.hoisted(() => ({
  downloadTemplate: vi.fn(),
  spawnSync: vi.fn(() => ({ stdout: "4.12.0\n" })),
}));

vi.mock("cross-spawn", async (importOriginal) => ({
  ...(await importOriginal<typeof import("cross-spawn")>()),
  sync: mocks.spawnSync,
}));

vi.mock("giget", async (importOriginal) => ({
  ...(await importOriginal<typeof import("giget")>()),
  downloadTemplate: mocks.downloadTemplate,
}));

import {
  resolveSkillsInstall,
  buildSkillsAddCommand,
  ensureSkillsPlugin,
  skillsPluginDir,
  SKILLS_CLI_PACKAGE,
  SKILLS_COMMIT,
  SKILLS_PACKAGE,
  SKILLS_PLUGIN_SOURCE,
} from "../../src/lib/agent-skill";
import { DOWNLOAD_TIMEOUT_MS } from "../../src/lib/utils/download";

describe("resolveSkillsInstall", () => {
  it("honors an explicit --skills flag", () => {
    expect(resolveSkillsInstall({ skills: true, stdinIsTTY: true })).toBe(true);
    expect(resolveSkillsInstall({ skills: true, stdinIsTTY: false })).toBe(
      true,
    );
  });

  it("honors an explicit --no-skills flag", () => {
    expect(resolveSkillsInstall({ skills: false, stdinIsTTY: true })).toBe(
      false,
    );
    expect(resolveSkillsInstall({ skills: false, stdinIsTTY: false })).toBe(
      false,
    );
  });

  it("defers to a prompt (undefined) when no flag is set and stdin is a TTY", () => {
    expect(resolveSkillsInstall({ stdinIsTTY: true })).toBeUndefined();
  });

  it("defaults to true when no flag is set and stdin is not a TTY", () => {
    expect(resolveSkillsInstall({ stdinIsTTY: false })).toBe(true);
  });
});

describe("SKILLS_CLI_PACKAGE", () => {
  it("pins the skills CLI to an exact version", () => {
    expect(SKILLS_CLI_PACKAGE).toMatch(/^skills@\d+\.\d+\.\d+$/);
  });
});

describe("buildSkillsAddCommand", () => {
  it("delegates to the skills CLI via the package manager's dlx runner", () => {
    expect(buildSkillsAddCommand("pnpm", { stdinIsTTY: true })).toEqual([
      "pnpm",
      ["dlx", SKILLS_CLI_PACKAGE, "add", SKILLS_PACKAGE],
    ]);
    expect(buildSkillsAddCommand("yarn", { stdinIsTTY: true })).toEqual([
      "yarn",
      ["dlx", SKILLS_CLI_PACKAGE, "add", SKILLS_PACKAGE],
    ]);
    expect(buildSkillsAddCommand("bun", { stdinIsTTY: true })).toEqual([
      "bunx",
      [SKILLS_CLI_PACKAGE, "add", SKILLS_PACKAGE],
    ]);
    expect(buildSkillsAddCommand("npm", { stdinIsTTY: true })).toEqual([
      "npx",
      ["--yes", SKILLS_CLI_PACKAGE, "add", SKILLS_PACKAGE],
    ]);
  });

  it("uses npx for Yarn Classic, which has no dlx", () => {
    mocks.spawnSync.mockReturnValueOnce({ stdout: "1.22.22\n" });
    expect(
      buildSkillsAddCommand("yarn", { stdinIsTTY: true, cwd: "my-app" }),
    ).toEqual(["npx", ["--yes", SKILLS_CLI_PACKAGE, "add", SKILLS_PACKAGE]]);
    expect(mocks.spawnSync).toHaveBeenLastCalledWith(
      "yarn",
      ["--version"],
      expect.objectContaining({ cwd: "my-app" }),
    );
  });

  it("lets the skills CLI prompt for agent platforms when a TTY is available", () => {
    const [, args] = buildSkillsAddCommand("pnpm", { stdinIsTTY: true });
    expect(args).not.toContain("--yes");
  });

  it("appends the skills CLI's --yes for every package manager when non-TTY", () => {
    expect(buildSkillsAddCommand("pnpm", { stdinIsTTY: false })).toEqual([
      "pnpm",
      ["dlx", SKILLS_CLI_PACKAGE, "add", SKILLS_PACKAGE, "--yes"],
    ]);
    expect(buildSkillsAddCommand("yarn", { stdinIsTTY: false })).toEqual([
      "yarn",
      ["dlx", SKILLS_CLI_PACKAGE, "add", SKILLS_PACKAGE, "--yes"],
    ]);
    expect(buildSkillsAddCommand("bun", { stdinIsTTY: false })).toEqual([
      "bunx",
      [SKILLS_CLI_PACKAGE, "add", SKILLS_PACKAGE, "--yes"],
    ]);
    // npm carries npx's own --yes (auto-confirm the package download) plus the skills CLI's --yes
    expect(buildSkillsAddCommand("npm", { stdinIsTTY: false })).toEqual([
      "npx",
      ["--yes", SKILLS_CLI_PACKAGE, "add", SKILLS_PACKAGE, "--yes"],
    ]);
  });
});

describe("skillsPluginDir", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("keys the cache by the pinned skills commit under XDG_CACHE_HOME", () => {
    vi.stubEnv("XDG_CACHE_HOME", "/cache");
    expect(skillsPluginDir()).toBe(
      path.join("/cache", "assistant-ui", "skills", SKILLS_COMMIT),
    );
  });

  it("falls back to ~/.cache without XDG_CACHE_HOME", () => {
    vi.stubEnv("XDG_CACHE_HOME", "");
    expect(skillsPluginDir()).toBe(
      path.join(
        os.homedir(),
        ".cache",
        "assistant-ui",
        "skills",
        SKILLS_COMMIT,
      ),
    );
  });
});

describe("ensureSkillsPlugin", () => {
  let cacheHome: string;

  const mockPluginDownload = () => {
    mocks.downloadTemplate.mockImplementation(
      async (_source: string, options: { dir: string }) => {
        fs.mkdirSync(path.join(options.dir, ".claude-plugin"), {
          recursive: true,
        });
        fs.writeFileSync(
          path.join(options.dir, ".claude-plugin", "plugin.json"),
          "{}",
        );
        return { dir: options.dir, source: _source };
      },
    );
  };

  beforeEach(() => {
    cacheHome = fs.mkdtempSync(path.join(os.tmpdir(), "cli-test-"));
    vi.stubEnv("XDG_CACHE_HOME", cacheHome);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    fs.rmSync(cacheHome, { recursive: true, force: true });
  });

  it("pins the plugin directory of the skills repository at the commit", () => {
    expect(SKILLS_PLUGIN_SOURCE).toBe(
      `gh:${SKILLS_PACKAGE}/assistant-ui#${SKILLS_COMMIT}`,
    );
  });

  it("reuses a cached plugin without downloading", async () => {
    const dir = skillsPluginDir();
    fs.mkdirSync(path.join(dir, ".claude-plugin"), { recursive: true });
    fs.writeFileSync(path.join(dir, ".claude-plugin", "plugin.json"), "{}");

    await expect(ensureSkillsPlugin()).resolves.toBe(dir);
    expect(mocks.downloadTemplate).not.toHaveBeenCalled();
  });

  it("downloads the pinned plugin into a staging directory and moves it into place", async () => {
    mockPluginDownload();

    const dir = await ensureSkillsPlugin();

    expect(dir).toBe(skillsPluginDir());
    expect(mocks.downloadTemplate).toHaveBeenCalledTimes(1);
    const [source, options] = mocks.downloadTemplate.mock.calls[0]!;
    expect(source).toBe(SKILLS_PLUGIN_SOURCE);
    expect(options).toMatchObject({ preferOffline: true, silent: true });
    expect(path.dirname(options.dir)).toBe(path.dirname(dir));
    expect(options.dir).not.toBe(dir);
    expect(fs.existsSync(path.join(dir, ".claude-plugin", "plugin.json"))).toBe(
      true,
    );
    expect(fs.readdirSync(path.dirname(dir))).toEqual([SKILLS_COMMIT]);
  });

  it("removes the staging directory and explains a failed download", async () => {
    mocks.downloadTemplate.mockRejectedValue(new Error("403 rate limited"));

    await expect(ensureSkillsPlugin()).rejects.toThrow(
      /Could not fetch the assistant-ui skills/,
    );
    expect(fs.existsSync(skillsPluginDir())).toBe(false);
    expect(fs.readdirSync(path.dirname(skillsPluginDir()))).toEqual([]);
  });

  it("keeps a plugin another invocation published during the download", async () => {
    const dir = skillsPluginDir();
    mocks.downloadTemplate.mockImplementation(
      async (_source: string, options: { dir: string }) => {
        for (const root of [dir, options.dir]) {
          fs.mkdirSync(path.join(root, ".claude-plugin"), { recursive: true });
          fs.writeFileSync(
            path.join(root, ".claude-plugin", "plugin.json"),
            root === dir ? "published" : "staged",
          );
        }
        return { dir: options.dir, source: _source };
      },
    );

    await expect(ensureSkillsPlugin()).resolves.toBe(dir);

    expect(
      fs.readFileSync(path.join(dir, ".claude-plugin", "plugin.json"), "utf8"),
    ).toBe("published");
    expect(fs.readdirSync(path.dirname(dir))).toEqual([SKILLS_COMMIT]);
  });

  it("gives up on a download that never completes", async () => {
    vi.useFakeTimers();
    const exitListeners = process.listenerCount("exit");
    try {
      let downloadStarted = false;
      let finishDownload!: () => void;
      mocks.downloadTemplate.mockImplementation(
        async (_source: string, options: { dir: string }) => {
          downloadStarted = true;
          await new Promise<void>((resolve) => {
            finishDownload = resolve;
          });
          fs.mkdirSync(path.join(options.dir, "late"), { recursive: true });
          return { dir: options.dir, source: _source };
        },
      );

      const outcome = expect(ensureSkillsPlugin()).rejects.toThrow(
        /Download timed out.*ASSISTANT_UI_DOWNLOAD_TIMEOUT_MS\b/,
      );
      await vi.waitFor(() => expect(downloadStarted).toBe(true), {
        timeout: 1_000,
      });
      await Promise.all([
        outcome,
        vi.advanceTimersByTimeAsync(DOWNLOAD_TIMEOUT_MS),
      ]);

      const parent = path.dirname(skillsPluginDir());
      expect(fs.readdirSync(parent)).toHaveLength(1);
      finishDownload();
      await vi.waitFor(() => expect(fs.readdirSync(parent)).toEqual([]), {
        timeout: 1_000,
      });
      expect(process.listenerCount("exit")).toBe(exitListeners);
    } finally {
      vi.useRealTimers();
    }
  });

  it("removes the staging directory when the process exits during a timed out download", async () => {
    vi.useFakeTimers();
    const previousExitListeners = new Set(process.rawListeners("exit"));
    try {
      let downloadStarted = false;
      mocks.downloadTemplate.mockImplementation(async () => {
        downloadStarted = true;
        await new Promise<never>(() => undefined);
      });

      const outcome =
        expect(ensureSkillsPlugin()).rejects.toThrow(/Download timed out/);
      await vi.waitFor(() => expect(downloadStarted).toBe(true), {
        timeout: 1_000,
      });
      await Promise.all([
        outcome,
        vi.advanceTimersByTimeAsync(DOWNLOAD_TIMEOUT_MS),
      ]);

      const exitListener = process
        .rawListeners("exit")
        .find((listener) => !previousExitListeners.has(listener));
      expect(exitListener).toBeDefined();
      exitListener?.call(process, 1);

      expect(fs.readdirSync(path.dirname(skillsPluginDir()))).toEqual([]);
      expect(process.listenerCount("exit")).toBe(previousExitListeners.size);
    } finally {
      vi.useRealTimers();
    }
  });

  it("replaces a cache directory that carries no plugin manifest", async () => {
    const dir = skillsPluginDir();
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "leftover"), "");
    mockPluginDownload();

    await expect(ensureSkillsPlugin()).resolves.toBe(dir);

    expect(fs.existsSync(path.join(dir, "leftover"))).toBe(false);
    expect(fs.existsSync(path.join(dir, ".claude-plugin", "plugin.json"))).toBe(
      true,
    );
    expect(fs.readdirSync(path.dirname(dir))).toEqual([SKILLS_COMMIT]);
  });

  it("forwards a GitHub token to giget", async () => {
    vi.stubEnv("GITHUB_TOKEN", "ghp_test");
    mockPluginDownload();

    await ensureSkillsPlugin();

    expect(mocks.downloadTemplate.mock.calls[0]![1]).toMatchObject({
      auth: "ghp_test",
    });
  });
});
