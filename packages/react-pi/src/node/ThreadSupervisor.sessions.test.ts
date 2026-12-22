import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  access,
  mkdtemp,
  mkdir,
  readFile,
  rm,
  symlink,
} from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import {
  DefaultResourceLoader,
  SessionManager,
  SettingsManager,
} from "@earendil-works/pi-coding-agent";
import { PiThreadSupervisor } from "./ThreadSupervisor";

let root: string;
let cwd: string;
let defaultAgentDir: string;
let agentDir: string;
let defaultSession: SessionManager;
let customSession: SessionManager;
let otherSession: SessionManager;
const supervisors: PiThreadSupervisor[] = [];

const seedSession = (workspace: string, directory: string) => {
  vi.stubEnv("PI_CODING_AGENT_DIR", directory);
  const session = SessionManager.create(workspace);
  session.appendMessage({
    role: "user",
    content: "saved prompt",
    timestamp: 1,
  });
  session.appendMessage({
    role: "assistant",
    content: [{ type: "text", text: "saved reply" }],
    api: "openai-completions",
    provider: "fixture",
    model: "fixture",
    usage: {
      input: 0,
      output: 0,
      cacheRead: 0,
      cacheWrite: 0,
      totalTokens: 0,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
    },
    stopReason: "stop",
    timestamp: 2,
  });
  return session;
};

const createSupervisor = (directory?: string) => {
  const supervisor = new PiThreadSupervisor({
    workspacePath: cwd,
    ...(directory ? { agentDir: directory } : {}),
  });
  supervisors.push(supervisor);
  return supervisor;
};

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "pi-session-directory-"));
  cwd = join(root, "workspace");
  defaultAgentDir = join(root, "default-agent");
  agentDir = join(root, "custom-agent");
  await mkdir(cwd);
  vi.stubEnv("PI_OFFLINE", "1");
  vi.stubGlobal(
    "fetch",
    vi.fn(() => {
      throw new Error("Unexpected network request");
    }),
  );
  defaultSession = seedSession(cwd, defaultAgentDir);
  customSession = seedSession(cwd, agentDir);
  otherSession = seedSession(join(root, "other-workspace"), agentDir);
  vi.stubEnv("PI_CODING_AGENT_DIR", defaultAgentDir);
});

afterEach(async () => {
  for (const supervisor of supervisors.splice(0)) await supervisor.dispose();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  await rm(root, { recursive: true, force: true });
});

describe("PiThreadSupervisor session directories", () => {
  it("keeps the SDK default when no agent directory is configured", async () => {
    const threads = await createSupervisor().listThreads();
    expect(threads.map((thread) => thread.id)).toEqual([
      defaultSession.getSessionId(),
    ]);
  });

  it.each(["absolute", "relative", "file-url", "tilde"])(
    "uses a %s agent directory for listing and reopening",
    async (form) => {
      const directory =
        form === "relative"
          ? relative(process.cwd(), agentDir)
          : form === "file-url"
            ? pathToFileURL(agentDir).href
            : form === "tilde"
              ? `~/${relative(homedir(), agentDir)}`
              : agentDir;
      const supervisor = createSupervisor(directory);
      const threads = await supervisor.listThreads();
      expect(threads.map((thread) => thread.id)).toEqual([
        customSession.getSessionId(),
      ]);
      const snapshot = await supervisor.getThread(customSession.getSessionId());
      expect(snapshot.messages).toMatchObject([
        { role: "user", content: "saved prompt" },
        { role: "assistant" },
      ]);
    },
  );

  it("creates sessions beside existing Pi sessions in the configured directory", async () => {
    const snapshot = await createSupervisor(agentDir).createThread();
    expect(dirname(snapshot.metadata.sessionFile!)).toBe(
      dirname(customSession.getSessionFile()!),
    );
  });

  it("reopens a cold session from another workspace in the configured directory", async () => {
    const snapshot = await createSupervisor(agentDir).getThread(
      otherSession.getSessionId(),
    );
    expect(snapshot.metadata.sessionFile).toBe(otherSession.getSessionFile());
  });

  it("does not fall back to sessions from the global agent directory", async () => {
    await expect(
      createSupervisor(agentDir).getThread(defaultSession.getSessionId()),
    ).rejects.toThrow("Unknown Pi thread");
  });

  it("reports an unknown thread when the custom sessions directory does not exist", async () => {
    await expect(
      createSupervisor(join(root, "empty-agent")).getThread("missing"),
    ).rejects.toThrow("Unknown Pi thread");
  });

  it("discovers a workspace directory linked into the custom session root", async () => {
    const linked = seedSession(
      join(root, "linked-workspace"),
      join(root, "external-agent"),
    );
    vi.stubEnv("PI_CODING_AGENT_DIR", defaultAgentDir);
    await symlink(
      dirname(linked.getSessionFile()!),
      join(agentDir, "sessions", "linked"),
      "dir",
    );
    const snapshot = await createSupervisor(agentDir).getThread(
      linked.getSessionId(),
    );
    expect(snapshot.metadata.id).toBe(linked.getSessionId());
  });
});

describe("PiThreadSupervisor eviction", () => {
  it("reopens a persisted thread with fresh resources without evicting another thread", async () => {
    const secondSession = seedSession(cwd, agentDir);
    vi.stubEnv("PI_CODING_AGENT_DIR", defaultAgentDir);
    let revision = 1;
    const initialized: number[] = [];
    const configureSession = vi.fn(async ({ cwd }: { cwd: string }) => {
      const settingsManager = SettingsManager.inMemory();
      const currentRevision = revision;
      const resourceLoader = new DefaultResourceLoader({
        cwd,
        agentDir,
        settingsManager,
        noExtensions: true,
        noSkills: true,
        noPromptTemplates: true,
        noThemes: true,
        extensionFactories: [
          (pi) => {
            pi.on("session_start", () => {
              initialized.push(currentRevision);
            });
          },
        ],
      });
      await resourceLoader.reload();
      return { tools: [], resourceLoader, settingsManager };
    });
    const supervisor = new PiThreadSupervisor({
      workspacePath: cwd,
      agentDir,
      configureSession,
    });
    supervisors.push(supervisor);
    const threadId = customSession.getSessionId();
    const secondId = secondSession.getSessionId();
    const sessionFile = customSession.getSessionFile()!;

    await supervisor.setThinkingLevel(threadId, "off");
    await supervisor.setThinkingLevel(secondId, "off");
    const before = await supervisor.getThread(threadId);
    const fileBefore = await readFile(sessionFile, "utf8");
    expect(initialized).toEqual([1, 1]);

    await supervisor.evictThread(threadId);
    await supervisor.evictThread(threadId);
    expect(await readFile(sessionFile, "utf8")).toBe(fileBefore);
    const cold = await supervisor.getThread(threadId);
    expect(cold.metadata.id).toBe(threadId);
    expect(cold.messages).toEqual(before.messages);
    expect(cold.seq).toBeUndefined();

    await supervisor.setThinkingLevel(secondId, "off");
    expect(configureSession).toHaveBeenCalledTimes(2);
    expect((await supervisor.getThread(secondId)).seq).toBeDefined();

    revision = 2;
    await supervisor.setThinkingLevel(threadId, "off");
    expect(initialized).toEqual([1, 1, 2]);
    const reopened = await supervisor.getThread(threadId);
    expect(reopened.metadata.id).toBe(threadId);
    expect(reopened.metadata.sessionFile).toBe(sessionFile);
    expect(reopened.messages).toEqual(before.messages);
  });

  it("rejects eviction while a subscription is pending or attached", async () => {
    const supervisor = createSupervisor(agentDir);
    const threadId = customSession.getSessionId();
    await supervisor.setThinkingLevel(threadId, "off");

    const listener = vi.fn();
    const unsubscribe = supervisor.subscribe(threadId, listener);
    try {
      await expect(supervisor.evictThread(threadId)).rejects.toThrow(
        "operation in progress",
      );
      await vi.waitFor(() =>
        expect(listener).toHaveBeenCalledWith(
          expect.objectContaining({ type: "snapshot", threadId }),
        ),
      );
      await expect(supervisor.evictThread(threadId)).rejects.toThrow(
        "session is in use",
      );
    } finally {
      unsubscribe();
    }

    await supervisor.evictThread(threadId);
    const cold = await supervisor.getThread(threadId);
    expect(cold.seq).toBeUndefined();
  });

  it("can retry a cold open after resource configuration fails", async () => {
    const configureSession = vi.fn(async () => ({ tools: [] }));
    const supervisor = new PiThreadSupervisor({
      workspacePath: cwd,
      agentDir,
      configureSession,
    });
    supervisors.push(supervisor);
    const threadId = customSession.getSessionId();
    await supervisor.setThinkingLevel(threadId, "off");
    await supervisor.evictThread(threadId);

    configureSession.mockRejectedValueOnce(new Error("invalid extension"));
    await expect(supervisor.setThinkingLevel(threadId, "off")).rejects.toThrow(
      "invalid extension",
    );
    expect((await supervisor.getThread(threadId)).messages).toMatchObject([
      { role: "user", content: "saved prompt" },
      { role: "assistant" },
    ]);

    await supervisor.setThinkingLevel(threadId, "off");
    expect(configureSession).toHaveBeenCalledTimes(3);
    expect((await supervisor.getThread(threadId)).seq).toBeDefined();
  });

  it("emits session_shutdown with reason quit before reopening an evicted thread", async () => {
    const secondSession = seedSession(cwd, agentDir);
    vi.stubEnv("PI_CODING_AGENT_DIR", defaultAgentDir);
    const events: string[] = [];
    const secondEvents: string[] = [];
    const threadId = customSession.getSessionId();
    const secondId = secondSession.getSessionId();
    const configureSession = vi.fn(async ({ cwd }: { cwd: string }) => {
      const settingsManager = SettingsManager.inMemory();
      const resourceLoader = new DefaultResourceLoader({
        cwd,
        agentDir,
        settingsManager,
        noExtensions: true,
        noSkills: true,
        noPromptTemplates: true,
        noThemes: true,
        extensionFactories: [
          (pi) => {
            pi.on("session_start", (_event, ctx) => {
              const target =
                ctx.sessionManager.getSessionId() === threadId
                  ? events
                  : secondEvents;
              target.push("start");
            });
            pi.on("session_shutdown", (event, ctx) => {
              const target =
                ctx.sessionManager.getSessionId() === threadId
                  ? events
                  : secondEvents;
              target.push(`shutdown:${event.reason}`);
            });
          },
        ],
      });
      await resourceLoader.reload();
      return { tools: [], resourceLoader, settingsManager };
    });
    const supervisor = new PiThreadSupervisor({
      workspacePath: cwd,
      agentDir,
      configureSession,
    });
    supervisors.push(supervisor);

    await supervisor.setThinkingLevel(threadId, "off");
    await supervisor.setThinkingLevel(secondId, "off");
    await supervisor.evictThread(threadId);
    await supervisor.setThinkingLevel(threadId, "off");

    expect(events).toEqual(["start", "shutdown:quit", "start"]);
    expect(secondEvents).toEqual(["start"]);
  });

  it("waits for async session_shutdown to complete before reopening the evicted thread", async () => {
    vi.stubEnv("PI_CODING_AGENT_DIR", defaultAgentDir);
    const events: string[] = [];
    let releaseShutdown!: () => void;
    const shutdownGate = new Promise<void>((resolve) => {
      releaseShutdown = resolve;
    });
    const configureSession = vi.fn(async ({ cwd }: { cwd: string }) => {
      const settingsManager = SettingsManager.inMemory();
      const resourceLoader = new DefaultResourceLoader({
        cwd,
        agentDir,
        settingsManager,
        noExtensions: true,
        noSkills: true,
        noPromptTemplates: true,
        noThemes: true,
        extensionFactories: [
          (pi) => {
            pi.on("session_start", () => {
              events.push("start");
            });
            pi.on("session_shutdown", async () => {
              events.push("shutdown:start");
              await shutdownGate;
              events.push("shutdown:end");
            });
          },
        ],
      });
      await resourceLoader.reload();
      return { tools: [], resourceLoader, settingsManager };
    });
    const supervisor = new PiThreadSupervisor({
      workspacePath: cwd,
      agentDir,
      configureSession,
    });
    supervisors.push(supervisor);
    const threadId = customSession.getSessionId();

    await supervisor.setThinkingLevel(threadId, "off");
    const evicting = supervisor.evictThread(threadId);
    try {
      await vi.waitFor(() => {
        expect(events).toEqual(["start", "shutdown:start"]);
      });

      const reopening = supervisor.setThinkingLevel(threadId, "off");
      await Promise.resolve();
      expect(configureSession).toHaveBeenCalledTimes(1);
      expect(events).toEqual(["start", "shutdown:start"]);

      releaseShutdown();
      await Promise.all([evicting, reopening]);
      expect(configureSession).toHaveBeenCalledTimes(2);
      expect(events).toEqual([
        "start",
        "shutdown:start",
        "shutdown:end",
        "start",
      ]);
    } finally {
      releaseShutdown();
    }
  });

  it("keeps eviction nonfatal when a session_shutdown handler throws", async () => {
    vi.stubEnv("PI_CODING_AGENT_DIR", defaultAgentDir);
    const seen: string[] = [];
    const configureSession = vi.fn(async ({ cwd }: { cwd: string }) => {
      const settingsManager = SettingsManager.inMemory();
      const resourceLoader = new DefaultResourceLoader({
        cwd,
        agentDir,
        settingsManager,
        noExtensions: true,
        noSkills: true,
        noPromptTemplates: true,
        noThemes: true,
        extensionFactories: [
          (pi) => {
            pi.on("session_shutdown", () => {
              throw new Error("cleanup failed");
            });
          },
          (pi) => {
            pi.on("session_shutdown", (event) => {
              seen.push(event.reason);
            });
          },
        ],
      });
      await resourceLoader.reload();
      return { tools: [], resourceLoader, settingsManager };
    });
    const supervisor = new PiThreadSupervisor({
      workspacePath: cwd,
      agentDir,
      configureSession,
    });
    supervisors.push(supervisor);
    const threadId = customSession.getSessionId();

    await supervisor.setThinkingLevel(threadId, "off");
    await expect(supervisor.evictThread(threadId)).resolves.toBeUndefined();
    expect(seen).toEqual(["quit"]);
    expect((await supervisor.getThread(threadId)).seq).toBeUndefined();

    await supervisor.setThinkingLevel(threadId, "off");
    expect(configureSession).toHaveBeenCalledTimes(2);
  });

  it("auto-dismisses host UI dialogs opened during session_shutdown", async () => {
    vi.stubEnv("PI_CODING_AGENT_DIR", defaultAgentDir);
    const answers: Array<boolean | string | undefined> = [];
    const configureSession = vi.fn(async ({ cwd }: { cwd: string }) => {
      const settingsManager = SettingsManager.inMemory();
      const resourceLoader = new DefaultResourceLoader({
        cwd,
        agentDir,
        settingsManager,
        noExtensions: true,
        noSkills: true,
        noPromptTemplates: true,
        noThemes: true,
        extensionFactories: [
          (pi) => {
            pi.on("session_shutdown", async (_event, ctx) => {
              answers.push(await ctx.ui.confirm("Flush?", "Proceed?"));
              answers.push(await ctx.ui.input("Note?"));
              answers.push(await ctx.ui.editor("Draft?"));
            });
          },
        ],
      });
      await resourceLoader.reload();
      return { tools: [], resourceLoader, settingsManager };
    });
    const supervisor = new PiThreadSupervisor({
      workspacePath: cwd,
      agentDir,
      configureSession,
    });
    supervisors.push(supervisor);
    const threadId = customSession.getSessionId();

    await supervisor.setThinkingLevel(threadId, "off");
    await expect(supervisor.evictThread(threadId)).resolves.toBeUndefined();
    expect(answers).toEqual([false, undefined, undefined]);
  });

  it("emits session_shutdown with reason quit before deleting a live thread", async () => {
    vi.stubEnv("PI_CODING_AGENT_DIR", defaultAgentDir);
    const events: string[] = [];
    const sessionFile = customSession.getSessionFile()!;
    let releaseShutdown!: () => void;
    const gate = new Promise<void>((resolve) => {
      releaseShutdown = resolve;
    });
    const configureSession = vi.fn(async ({ cwd }: { cwd: string }) => {
      const settingsManager = SettingsManager.inMemory();
      const resourceLoader = new DefaultResourceLoader({
        cwd,
        agentDir,
        settingsManager,
        noExtensions: true,
        noSkills: true,
        noPromptTemplates: true,
        noThemes: true,
        extensionFactories: [
          (pi) => {
            pi.on("session_start", () => {
              events.push("start");
            });
            pi.on("session_shutdown", async (event) => {
              await access(sessionFile);
              events.push(`shutdown:${event.reason}`);
              await gate;
              await access(sessionFile);
            });
          },
        ],
      });
      await resourceLoader.reload();
      return { tools: [], resourceLoader, settingsManager };
    });
    const supervisor = new PiThreadSupervisor({
      workspacePath: cwd,
      agentDir,
      configureSession,
    });
    supervisors.push(supervisor);
    const threadId = customSession.getSessionId();

    await supervisor.setThinkingLevel(threadId, "off");
    const deleting = supervisor.deleteThread(threadId);
    try {
      await vi.waitFor(() => {
        expect(events).toEqual(["start", "shutdown:quit"]);
      });
      await access(sessionFile);
    } finally {
      releaseShutdown();
      await deleting;
    }
    await expect(access(sessionFile)).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("emits session_shutdown with reason quit for every live thread on dispose", async () => {
    const secondSession = seedSession(cwd, agentDir);
    vi.stubEnv("PI_CODING_AGENT_DIR", defaultAgentDir);
    const events: string[] = [];
    const secondEvents: string[] = [];
    const threadId = customSession.getSessionId();
    const secondId = secondSession.getSessionId();
    const configureSession = vi.fn(async ({ cwd }: { cwd: string }) => {
      const settingsManager = SettingsManager.inMemory();
      const resourceLoader = new DefaultResourceLoader({
        cwd,
        agentDir,
        settingsManager,
        noExtensions: true,
        noSkills: true,
        noPromptTemplates: true,
        noThemes: true,
        extensionFactories: [
          (pi) => {
            pi.on("session_start", (_event, ctx) => {
              const target =
                ctx.sessionManager.getSessionId() === threadId
                  ? events
                  : secondEvents;
              target.push("start");
            });
            pi.on("session_shutdown", (event, ctx) => {
              const target =
                ctx.sessionManager.getSessionId() === threadId
                  ? events
                  : secondEvents;
              target.push(`shutdown:${event.reason}`);
            });
          },
        ],
      });
      await resourceLoader.reload();
      return { tools: [], resourceLoader, settingsManager };
    });
    const supervisor = new PiThreadSupervisor({
      workspacePath: cwd,
      agentDir,
      configureSession,
    });
    supervisors.push(supervisor);

    await supervisor.setThinkingLevel(threadId, "off");
    await supervisor.setThinkingLevel(secondId, "off");
    await supervisor.dispose();

    expect(events).toEqual(["start", "shutdown:quit"]);
    expect(secondEvents).toEqual(["start", "shutdown:quit"]);
  });
});
