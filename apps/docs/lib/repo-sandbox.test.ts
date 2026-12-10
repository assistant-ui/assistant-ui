import { existsSync, readFileSync } from "node:fs";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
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
import { createRepoSandbox, TimeBudgetedBash } from "./repo-sandbox";

const mocks = vi.hoisted(() => ({ sourceRoot: "" }));

vi.mock("./repo-source", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./repo-source")>()),
  repoSourceRoot: () => mocks.sourceRoot,
}));

const SOURCE_FILES = {
  "AGENTS.md": "# assistant-ui\n",
  "packages/core/src/index.ts": "export const useLocalRuntime = 1;\n",
};

beforeAll(async () => {
  mocks.sourceRoot = await mkdtemp(path.join(tmpdir(), "repo-sandbox-"));

  for (const [filePath, contents] of Object.entries(SOURCE_FILES)) {
    const target = path.join(mocks.sourceRoot, filePath);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, contents);
  }
});

afterAll(async () => {
  await rm(mocks.sourceRoot, { recursive: true, force: true });
});

const run = async (
  getToolkit: ReturnType<typeof createRepoSandbox>,
  command: string,
) => {
  const { sandbox } = await getToolkit();
  const { stdout, stderr } = await sandbox.executeCommand(command);
  return `${stdout}${stderr}`.trim();
};

describe("createRepoSandbox", () => {
  it("serves reads from the generated source tree", async () => {
    const getToolkit = createRepoSandbox({ toolPrompt: "" });

    expect(await run(getToolkit, "cat /repo/AGENTS.md")).toBe("# assistant-ui");
    expect(await run(getToolkit, "grep -rl useLocalRuntime /repo")).toBe(
      "/repo/packages/core/src/index.ts",
    );
  });

  it("keeps one sandbox per factory so a request sees its own writes", async () => {
    const getToolkit = createRepoSandbox({ toolPrompt: "" });

    await run(getToolkit, "echo tampered > /repo/AGENTS.md");

    expect(await run(getToolkit, "cat /repo/AGENTS.md")).toBe("tampered");
  });

  it("isolates writes, overwrites, and deletes between factories", async () => {
    const writer = createRepoSandbox({ toolPrompt: "" });
    const reader = createRepoSandbox({ toolPrompt: "" });

    await run(writer, "echo leaked > /repo/pwned.txt");
    await run(writer, "echo tampered > /repo/AGENTS.md");
    await run(writer, "rm /repo/packages/core/src/index.ts");

    expect(await run(reader, "cat /repo/pwned.txt")).toContain(
      "No such file or directory",
    );
    expect(await run(reader, "cat /repo/AGENTS.md")).toBe("# assistant-ui");
    expect(await run(reader, "cat /repo/packages/core/src/index.ts")).toBe(
      "export const useLocalRuntime = 1;",
    );
  });

  it("keeps the shell usable outside the mount", async () => {
    const getToolkit = createRepoSandbox({ toolPrompt: "" });

    expect(await run(getToolkit, "cat /repo/absent 2>/dev/null; echo $?")).toBe(
      "1",
    );
    expect(
      await run(getToolkit, "echo hi > /tmp/out.txt && cat /tmp/out.txt"),
    ).toBe("hi");
  });

  it("cannot reach the host filesystem outside the mounted root", async () => {
    const getToolkit = createRepoSandbox({ toolPrompt: "" });

    for (const command of [
      "cat /etc/passwd",
      "cat /repo/../../../../etc/passwd",
      `ls ${mocks.sourceRoot}`,
    ]) {
      expect(await run(getToolkit, `${command} 2>&1 | head -1`)).toContain(
        "No such file or directory",
      );
    }
  });

  it("falls back to an empty mount before the tree is generated", async () => {
    const generated = mocks.sourceRoot;
    mocks.sourceRoot = path.join(tmpdir(), "repo-sandbox-absent");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      const getToolkit = createRepoSandbox({ toolPrompt: "" });

      expect(await run(getToolkit, "ls /repo")).toBe("");
      expect(await run(getToolkit, "cat /repo/AGENTS.md")).toContain(
        "No such file or directory",
      );
      expect(warn).toHaveBeenCalledOnce();
    } finally {
      warn.mockRestore();
      mocks.sourceRoot = generated;
    }
  });

  it("stops a command at its deadline", async () => {
    const getToolkit = createRepoSandbox({
      toolPrompt: "",
      commandTimeoutMs: 200,
    });

    // just-bash also fails any statement that starts after Date.now() passes
    // the deadline, so a starved worker would fail `echo next`. Freezing Date
    // leaves the deadline to just-bash's own timer, which stops the sleep.
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      const output = await run(getToolkit, "sleep 30; echo finished");

      expect(output).toBe("bash: sleep exceeded its execution deadline");
      expect(await run(getToolkit, "echo next")).toBe("next");
    } finally {
      vi.useRealTimers();
    }
  });

  it("stops every command once the sandbox spends its time budget", async () => {
    const getToolkit = createRepoSandbox({
      toolPrompt: "",
      commandTimeoutMs: 10_000,
      timeBudgetMs: 300,
    });

    const startedAt = Date.now();
    expect(await run(getToolkit, "sleep 30; echo finished")).not.toContain(
      "finished",
    );
    expect(await run(getToolkit, "sleep 30; echo finished")).not.toContain(
      "finished",
    );
    expect(await run(getToolkit, "echo after")).not.toContain("after");
    expect(Date.now() - startedAt).toBeLessThan(5_000);
  });

  it("keeps quick commands unaffected by the deadline", async () => {
    const getToolkit = createRepoSandbox({ toolPrompt: "" });

    for (let index = 0; index < 5; index += 1) {
      expect(await run(getToolkit, "sleep 0.01; echo ok")).toBe("ok");
    }
  });

  it("never writes through to the source tree on disk", async () => {
    const getToolkit = createRepoSandbox({ toolPrompt: "" });

    await run(getToolkit, "echo leaked > /repo/pwned.txt");
    await run(getToolkit, "rm /repo/AGENTS.md");

    expect(existsSync(path.join(mocks.sourceRoot, "pwned.txt"))).toBe(false);
    expect(
      readFileSync(path.join(mocks.sourceRoot, "AGENTS.md"), "utf-8"),
    ).toBe("# assistant-ui\n");
  });
});

describe("TimeBudgetedBash", () => {
  // The budget runs on fake time, so a loaded machine cannot stretch it. Each
  // command blocks on a real `sleep 30` that only the budget or the caller can
  // stop, so a command that settles shows its deadline fired.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const track = <T>(settled: string[], name: string, result: Promise<T>) =>
    result.finally(() => settled.push(name));

  it("shares one budget between overlapping commands", async () => {
    const bash = new TimeBudgetedBash({}, 300);
    const settled: string[] = [];

    const first = track(settled, "first", bash.exec("sleep 30; echo finished"));
    await vi.advanceTimersByTimeAsync(150);
    const second = track(
      settled,
      "second",
      bash.exec("sleep 30; echo finished"),
    );
    await vi.advanceTimersByTimeAsync(149);
    expect(settled).toEqual([]);

    await vi.advanceTimersByTimeAsync(1);
    for (const result of await Promise.all([first, second]))
      expect(result.stdout).not.toContain("finished");
    expect((await bash.exec("echo after")).stdout).not.toContain("after");
  });

  it("refuses the next command when the deadline fires before the clock reaches it", async () => {
    const bash = new TimeBudgetedBash({}, 300);
    let clock = 0;
    const now = vi.spyOn(performance, "now").mockImplementation(() => clock);

    try {
      const first = bash.exec("sleep 30; echo finished");
      clock = 299.4;
      await vi.advanceTimersByTimeAsync(300);

      expect((await first).stdout).not.toContain("finished");
      expect((await bash.exec("echo after")).stdout).not.toContain("after");
    } finally {
      now.mockRestore();
    }
  });

  it("does not count the time between commands", async () => {
    const bash = new TimeBudgetedBash({}, 300);
    const settled: string[] = [];
    const controller = new AbortController();

    const first = bash.exec("sleep 30; echo one", {
      signal: controller.signal,
    });
    await vi.advanceTimersByTimeAsync(200);
    controller.abort();
    expect((await first).stdout).not.toContain("one");

    await vi.advanceTimersByTimeAsync(400);
    expect((await bash.exec("echo two")).stdout).toBe("two\n");

    const third = track(settled, "third", bash.exec("sleep 30; echo three"));
    await vi.advanceTimersByTimeAsync(99);
    expect(settled).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect((await third).stdout).not.toContain("three");
  });

  it("stops a command when the caller aborts it", async () => {
    const bash = new TimeBudgetedBash({}, 60_000);
    const controller = new AbortController();

    const result = bash.exec("sleep 30; echo finished", {
      signal: controller.signal,
    });
    await vi.advanceTimersByTimeAsync(100);
    controller.abort();

    expect((await result).stdout).not.toContain("finished");
    expect((await bash.exec("echo next")).stdout).toBe("next\n");
  });
});
