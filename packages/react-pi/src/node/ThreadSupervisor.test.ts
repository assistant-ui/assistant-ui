import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type * as PiSdk from "@earendil-works/pi-coding-agent";
import type {
  AgentSession,
  SessionInfo,
} from "@earendil-works/pi-coding-agent";
import { createPiHttpClient } from "../client/httpClient";
import { PiThreadController } from "../runtime/ThreadController";
import type { PiSendMessageInput } from "../types";
import { PiThreadSupervisor } from "./ThreadSupervisor";

type ModelRuntimeStub = Pick<
  Awaited<ReturnType<typeof PiSdk.ModelRuntime.create>>,
  "refresh" | "getAvailableSnapshot" | "getModels" | "getModel"
>;

const sdk = vi.hoisted(() => ({
  createAgentSession: vi.fn(),
  list: vi.fn(),
  listAll: vi.fn(),
  modelRuntimeCreate: vi.fn<() => Promise<ModelRuntimeStub>>(async () => ({
    refresh: vi.fn(async () => ({ aborted: false, errors: new Map() })),
    getAvailableSnapshot: vi.fn(() => []),
    getModels: vi.fn(() => []),
    getModel: vi.fn(() => undefined),
  })),
  open: vi.fn(),
  create: vi.fn(),
  unlink: vi.fn(),
}));

vi.mock("@earendil-works/pi-coding-agent", async (importOriginal) => ({
  ...(await importOriginal()),
  createAgentSession: sdk.createAgentSession,
  ModelRuntime: { create: sdk.modelRuntimeCreate },
  SessionManager: {
    create: sdk.create,
    list: sdk.list,
    listAll: sdk.listAll,
    open: sdk.open,
  },
}));

vi.mock("node:fs/promises", async (importOriginal) => ({
  ...(await importOriginal()),
  unlink: sdk.unlink,
}));

const SESSION: SessionInfo = {
  path: "/ws/.pi/agent/sessions/t1.jsonl",
  id: "t1",
  cwd: "/ws",
  name: "Catalog title",
  created: new Date("2026-06-01T00:00:00.000Z"),
  modified: new Date("2026-06-02T00:00:00.000Z"),
  messageCount: 2,
  firstMessage: "hello",
  allMessagesText: "hello\nhi",
};

const createReadonlySessionManager = () => {
  const branch = [
    {
      type: "message",
      id: "m1",
      parentId: null,
      timestamp: "2026-06-01T00:00:00.000Z",
      message: { role: "user", content: "hello", timestamp: 1 },
    },
    {
      type: "session_info",
      id: "s1",
      parentId: "m1",
      timestamp: "2026-06-01T00:00:01.000Z",
      name: "Branch title",
    },
  ];
  const messages = [{ role: "user", content: "hello", timestamp: 1 }];
  return {
    appendSessionInfo: vi.fn(),
    buildSessionContext: vi.fn(() => ({
      messages,
      thinkingLevel: "high",
      model: { provider: "anthropic", modelId: "claude-opus-4-5" },
    })),
    getBranch: vi.fn(() => branch),
  };
};

type SessionEvent = Parameters<Parameters<AgentSession["subscribe"]>[0]>[0];

type LiveSession = AgentSession & {
  emitSessionEvent: (event: SessionEvent) => void;
  failExtension: (error: PiSdk.ExtensionError) => void;
};

const createLiveSession = (prompt: AgentSession["prompt"]): LiveSession => {
  const listeners = new Set<(event: SessionEvent) => void>();
  let onErrorListener: ((error: PiSdk.ExtensionError) => void) | undefined;
  const session = {
    sessionId: "t1",
    sessionFile: SESSION.path,
    state: { pendingToolCalls: new Set<string>() },
    messages: [],
    sessionName: undefined,
    model: undefined,
    thinkingLevel: "off",
    isStreaming: false,
    isCompacting: false,
    isRetrying: false,
    retryAttempt: 0,
    bindExtensions: vi.fn(
      async (options: Parameters<AgentSession["bindExtensions"]>[0]) => {
        onErrorListener = options.onError;
      },
    ),
    subscribe: vi.fn((listener: (event: SessionEvent) => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    }),
    prompt,
    getSteeringMessages: vi.fn(() => []),
    getFollowUpMessages: vi.fn(() => []),
    getContextUsage: vi.fn(() => undefined),
    dispose: vi.fn(),
    emitSessionEvent: (event: SessionEvent) => {
      for (const listener of listeners) listener(event);
    },
    failExtension: (error: PiSdk.ExtensionError) => {
      onErrorListener?.(error);
    },
  };
  return session as unknown as LiveSession;
};

const subscribeToErrors = async (
  supervisor: PiThreadSupervisor,
): Promise<string[]> => {
  const errors: string[] = [];
  supervisor.subscribe(
    "t1",
    (event) => {
      if (event.type === "error") errors.push(event.error);
    },
    { includeSnapshot: false },
  );
  await Promise.resolve();
  return errors;
};

describe("PiThreadSupervisor", () => {
  const supervisors: PiThreadSupervisor[] = [];
  const createSupervisor = (
    options: ConstructorParameters<typeof PiThreadSupervisor>[0],
  ) => {
    const supervisor = new PiThreadSupervisor(options);
    supervisors.push(supervisor);
    return supervisor;
  };

  afterEach(async () => {
    await Promise.all(
      supervisors.splice(0).map((supervisor) => supervisor.dispose()),
    );
  });

  beforeEach(() => {
    sdk.list.mockResolvedValue([SESSION]);
    sdk.listAll.mockResolvedValue([]);
    sdk.open.mockReturnValue(createReadonlySessionManager());
    sdk.unlink.mockRejectedValue(
      Object.assign(new Error("missing session file"), { code: "ENOENT" }),
    );
  });

  it("loads cold thread snapshots from the session file without creating a live AgentSession", async () => {
    const supervisor = createSupervisor({ workspacePath: "/ws" });

    const snapshot = await supervisor.getThread("t1");

    expect(sdk.list).toHaveBeenCalledWith("/ws", undefined);
    expect(sdk.open).toHaveBeenCalledWith(SESSION.path);
    expect(sdk.createAgentSession).not.toHaveBeenCalled();
    expect(snapshot.messages).toEqual([
      { role: "user", content: "hello", timestamp: 1 },
    ]);
    expect(snapshot.metadata).toMatchObject({
      id: "t1",
      title: "Branch title",
      sessionFile: SESSION.path,
      messageCount: 1,
      config: {
        provider: "anthropic",
        modelId: "claude-opus-4-5",
        thinkingLevel: "high",
      },
    });
    expect(snapshot.readiness).toEqual({
      state: "ready",
      selection: {
        provider: "anthropic",
        modelId: "claude-opus-4-5",
      },
      source: "session",
    });
  });

  it("dedupes concurrent cold opens into a single AgentSession", async () => {
    const session = {
      sessionId: "t1",
      sessionFile: SESSION.path,
      state: { pendingToolCalls: new Set<string>() },
      subscribe: vi.fn(() => () => {}),
      bindExtensions: vi.fn(async () => {}),
      setThinkingLevel: vi.fn(),
      dispose: vi.fn(),
    };
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = createSupervisor({ workspacePath: "/ws" });

    // The typical racing pair: a subscribe and an operation arrive together
    // for a thread with no live record yet.
    await Promise.all([
      supervisor.setThinkingLevel("t1", "high"),
      supervisor.setThinkingLevel("t1", "low"),
    ]);

    expect(sdk.createAgentSession).toHaveBeenCalledTimes(1);
    expect(session.setThinkingLevel).toHaveBeenCalledTimes(2);
  });

  it("initializes extensions that format their session status with the host theme", async () => {
    const actual = await vi.importActual<typeof PiSdk>(
      "@earendil-works/pi-coding-agent",
    );
    const cwd = await mkdtemp(join(tmpdir(), "pi-extension-theme-"));
    const initialized = vi.fn();
    let supervisor: PiThreadSupervisor | undefined;
    try {
      const modelRuntime = await actual.ModelRuntime.create({
        authPath: join(cwd, "auth.json"),
        modelsPath: null,
        refreshOnCreate: false,
      });
      const settingsManager = actual.SettingsManager.inMemory();
      const resourceLoader = new actual.DefaultResourceLoader({
        cwd,
        agentDir: cwd,
        settingsManager,
        noExtensions: true,
        noSkills: true,
        noPromptTemplates: true,
        noThemes: true,
        extensionFactories: [
          (pi) => {
            pi.on("session_start", (_event, ctx) => {
              ctx.ui.setStatus("status", ctx.ui.theme.fg("dim", "Ready"));
              initialized();
            });
          },
        ],
      });
      await resourceLoader.reload();
      sdk.create.mockReturnValue(actual.SessionManager.inMemory(cwd));
      sdk.createAgentSession.mockImplementation(actual.createAgentSession);
      const configureSession = vi.fn(() => ({
        settingsManager,
        tools: [],
        resourceLoader,
      }));
      supervisor = createSupervisor({
        workspacePath: cwd,
        modelRuntime,
        configureSession,
      });

      const snapshot = await supervisor.createThread();

      expect(snapshot.lastError).toBeUndefined();
      expect(snapshot.metadata.status).toBe("idle");
      expect(initialized).toHaveBeenCalledOnce();
      expect(configureSession).toHaveBeenCalledWith({ cwd, signal: undefined });
      expect(sdk.modelRuntimeCreate).not.toHaveBeenCalled();
    } finally {
      await supervisor?.dispose();
      await rm(cwd, { recursive: true, force: true });
    }
  });

  it("reloads a file-backed extension in place and preserves its UI bridge", async () => {
    const actual = await vi.importActual<typeof PiSdk>(
      "@earendil-works/pi-coding-agent",
    );
    const cwd = await mkdtemp(join(tmpdir(), "pi-native-reload-"));
    const extensionPath = join(cwd, "extension.ts");
    const logPath = join(cwd, "lifecycle.txt");
    const writeExtension = (version: string) =>
      writeFile(
        extensionPath,
        `
          import { appendFileSync } from "node:fs";
          import { Type } from "typebox";
          export default function (pi) {
            pi.registerCommand("reload-runtime", {
              description: "Reload",
              handler: async (_args, ctx) => { await ctx.reload(); },
            });
            pi.registerCommand("${version}", {
              description: "Version",
              handler: async (_args, ctx) => {
                await ctx.ui.confirm("${version}", "Continue?");
              },
            });
            pi.registerTool({
              name: "${version}_tool",
              label: "Version tool",
              description: "Version tool",
              parameters: Type.Object({}),
              async execute() {
                return { content: [{ type: "text", text: "${version}" }], details: {} };
              },
            });
            pi.on("session_start", (event) => {
              appendFileSync(${JSON.stringify(logPath)}, "${version}:start:" + event.reason + "\\n");
            });
            pi.on("session_shutdown", (event) => {
              appendFileSync(${JSON.stringify(logPath)}, "${version}:shutdown:" + event.reason + "\\n");
            });
          }
        `,
      );
    let supervisor: PiThreadSupervisor | undefined;
    const sessions: AgentSession[] = [];
    try {
      await writeExtension("old");
      const modelRuntime = await actual.ModelRuntime.create({
        authPath: join(cwd, "auth.json"),
        modelsPath: null,
        refreshOnCreate: false,
      });
      const settingsManager = actual.SettingsManager.inMemory();
      const resourceLoader = new actual.DefaultResourceLoader({
        cwd,
        agentDir: cwd,
        settingsManager,
        noExtensions: true,
        noSkills: true,
        noPromptTemplates: true,
        noThemes: true,
        additionalExtensionPaths: [extensionPath],
      });
      await resourceLoader.reload();
      const sessionManager = actual.SessionManager.inMemory(cwd);
      sessionManager.appendMessage({
        role: "user",
        content: "prior history",
        timestamp: 1,
      });
      sdk.create.mockReturnValue(sessionManager);
      sdk.createAgentSession.mockImplementation(async (options) => {
        const result = await actual.createAgentSession(options);
        sessions.push(result.session);
        return result;
      });
      supervisor = createSupervisor({
        workspacePath: cwd,
        modelRuntime,
        allowResourceReload: true,
        configureSession: () => ({
          settingsManager,
          resourceLoader,
        }),
      });
      const before = await supervisor.createThread({ title: "Keep me" });
      const id = before.metadata.id;
      expect(before.messages).not.toHaveLength(0);
      expect(sessions[0]?.extensionRunner.getCommand("old")).toBeDefined();
      expect(sessions[0]?.getAllTools().map((tool) => tool.name)).toContain(
        "old_tool",
      );
      await writeExtension("new");
      await supervisor.sendMessage(id, { content: "/reload-runtime" });

      const after = await supervisor.getThread(id);
      expect(after.metadata.id).toBe(id);
      expect(after.metadata.title).toBe(before.metadata.title);
      expect(after.messages).toEqual(before.messages);
      expect(sessions[0]?.extensionRunner.getCommand("old")).toBeUndefined();
      expect(sessions[0]?.extensionRunner.getCommand("new")).toBeDefined();
      expect(sessions).toHaveLength(1);
      const tools = sessions[0]?.getAllTools().map((tool) => tool.name);
      expect(tools).toContain("new_tool");
      expect(tools).not.toContain("old_tool");
      expect(await readFile(logPath, "utf8")).toContain(
        "old:shutdown:reload\nnew:start:reload",
      );

      const requests: string[] = [];
      const host = supervisor;
      const unsubscribe = host.subscribe(id, (event) => {
        if (event.type === "extension_ui_request") {
          requests.push(event.request.title);
          void host.respondToHostUiRequest(id, {
            requestId: event.request.id,
            confirmed: true,
          });
        }
      });
      try {
        await Promise.resolve();
        await host.sendMessage(id, { content: "/new" });
        expect(requests).toEqual(["new"]);
      } finally {
        unsubscribe();
      }
    } finally {
      await supervisor?.dispose();
      await rm(cwd, { recursive: true, force: true });
    }
  });

  it("rejects reload before mutating Pi when multiple sessions are live", async () => {
    const prompt = vi.fn<AgentSession["prompt"]>();
    const first = createLiveSession(prompt);
    const second = createLiveSession(async () => {});
    Object.assign(second, { sessionId: "t2", sessionFile: undefined });
    const reload = vi.fn(async () => {});
    Object.assign(first, { reload });
    sdk.create.mockReturnValue({});
    sdk.createAgentSession
      .mockResolvedValueOnce({ session: first })
      .mockResolvedValueOnce({ session: second });
    const supervisor = createSupervisor({
      workspacePath: "/ws",
      allowResourceReload: true,
    });
    try {
      await supervisor.createThread();
      await supervisor.createThread();
      prompt.mockImplementation(async (_content, options) => {
        const actions = vi.mocked(first.bindExtensions).mock.calls[0]?.[0]
          ?.commandContextActions;
        try {
          await actions?.reload();
        } catch {
          // Pi catches command errors before reporting a handled prompt.
        }
        options?.preflightResult?.("handled");
      });
      await expect(
        supervisor.sendMessage("t1", { content: "/reload-runtime" }),
      ).rejects.toThrow("exactly one live session");
      expect(reload).not.toHaveBeenCalled();
      expect((await supervisor.getThread("t2")).metadata.status).toBe("idle");
    } finally {
      await supervisor.dispose();
    }
  });

  it("rejects reload with a live session in another supervisor", async () => {
    const prompt = vi.fn<AgentSession["prompt"]>();
    const session = createLiveSession(prompt);
    const reload = vi.fn(async () => {});
    Object.assign(session, { reload });
    const otherSession = createLiveSession(async () => {});
    sdk.create.mockReturnValue({});
    sdk.createAgentSession
      .mockResolvedValueOnce({ session })
      .mockResolvedValueOnce({ session: otherSession });
    const first = createSupervisor({
      workspacePath: "/ws",
      allowResourceReload: true,
    });
    const second = createSupervisor({ workspacePath: "/other" });
    await first.createThread();
    await second.createThread();
    prompt.mockImplementation(async (_content, options) => {
      const actions = vi.mocked(session.bindExtensions).mock.calls[0]?.[0]
        ?.commandContextActions;
      try {
        await actions?.reload();
      } catch {
        // Pi catches command failures before reporting a handled prompt.
      }
      options?.preflightResult?.("handled");
    });
    await expect(
      first.sendMessage("t1", { content: "/reload-runtime" }),
    ).rejects.toThrow("exactly one live session");
    expect(reload).not.toHaveBeenCalled();
    await second.dispose();
    Object.assign(session, {
      resourceLoader: { getExtensions: () => ({ errors: [] }) },
    });
    await expect(
      first.sendMessage("t1", { content: "/reload-runtime" }),
    ).resolves.toBeUndefined();
    expect(reload).toHaveBeenCalledOnce();
  });

  it.each([true, false])(
    "blocks reload during another supervisor's pending delete (success: %s)",
    async (deleteSucceeds) => {
      const prompt = vi.fn<AgentSession["prompt"]>();
      const session = createLiveSession(prompt);
      const reload = vi.fn(async () => {});
      Object.assign(session, {
        sessionId: "live",
        sessionFile: undefined,
        reload,
        resourceLoader: { getExtensions: () => ({ errors: [] }) },
      });
      sdk.create.mockReturnValue({});
      sdk.createAgentSession.mockResolvedValue({ session });
      const owner = createSupervisor({
        workspacePath: "/ws",
        allowResourceReload: true,
      });
      const other = createSupervisor({ workspacePath: "/ws" });
      await owner.createThread();
      prompt.mockImplementation(async (_content, options) => {
        const actions = vi.mocked(session.bindExtensions).mock.calls[0]?.[0]
          ?.commandContextActions;
        try {
          await actions?.reload();
        } catch {
          // Pi catches command failures before reporting a handled prompt.
        }
        options?.preflightResult?.("handled");
      });

      let finishDelete!: () => void;
      const deleteError = new Error("unlink failed");
      sdk.unlink.mockImplementationOnce(
        () =>
          new Promise<void>((resolve, reject) => {
            finishDelete = () =>
              deleteSucceeds ? resolve() : reject(deleteError);
          }),
      );
      const deletion = other
        .deleteThread("t1")
        .catch((error: unknown) => error);
      try {
        await vi.waitFor(() => expect(finishDelete).toBeDefined());
        await expect(
          owner.sendMessage("live", { content: "/reload-runtime" }),
        ).rejects.toThrow("no concurrent session or model operation");
        expect(reload).not.toHaveBeenCalled();
      } finally {
        finishDelete?.();
        await deletion;
      }
      expect(await deletion).toBe(deleteSucceeds ? undefined : deleteError);
      await expect(
        owner.sendMessage("live", { content: "/reload-runtime" }),
      ).resolves.toBeUndefined();
      expect(reload).toHaveBeenCalledOnce();
    },
  );

  it("rejects cold renames during reload, including lookups already in flight", async () => {
    const prompt = vi.fn<AgentSession["prompt"]>();
    const session = createLiveSession(prompt);
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const reload = vi.fn(() => gate);
    Object.assign(session, {
      reload,
      resourceLoader: { getExtensions: () => ({ errors: [] }) },
    });
    sdk.create.mockReturnValue({});
    sdk.createAgentSession.mockResolvedValue({ session });
    const manager = createReadonlySessionManager();
    sdk.open.mockReturnValue(manager);
    const owner = createSupervisor({
      workspacePath: "/ws",
      allowResourceReload: true,
    });
    const other = createSupervisor({ workspacePath: "/ws" });
    await owner.createThread();
    prompt.mockImplementation(async (_content, options) => {
      const actions = vi.mocked(session.bindExtensions).mock.calls[0]?.[0]
        ?.commandContextActions;
      await actions?.reload();
      options?.preflightResult?.("handled");
    });

    let finishLookup!: (infos: SessionInfo[]) => void;
    sdk.list.mockImplementationOnce(
      () =>
        new Promise<SessionInfo[]>((resolve) => {
          finishLookup = resolve;
        }),
    );
    const renaming = other
      .renameThread("t1", "Too early")
      .catch((error: unknown) => error);
    const reloading = owner.sendMessage("t1", { content: "/reload-runtime" });
    try {
      await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce());
      await expect(other.renameThread("t1", "Too late")).rejects.toThrow(
        "reloading",
      );
      finishLookup([SESSION]);
      await expect(renaming).resolves.toMatchObject({
        message: "Pi resources are reloading",
      });
      expect(manager.appendSessionInfo).not.toHaveBeenCalled();
    } finally {
      finishLookup?.([SESSION]);
      finish();
      await Promise.all([renaming, reloading]);
    }
    await other.renameThread("t1", "After reload");
    expect(manager.appendSessionInfo).toHaveBeenCalledWith("After reload");
  });

  it("resumes cold subscriptions after reload and honors unsubscribe and disposal", async () => {
    const prompt = vi.fn<AgentSession["prompt"]>();
    const session = createLiveSession(prompt);
    Object.assign(session, { sessionId: "live", sessionFile: undefined });
    const cold = createLiveSession(async () => {});
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const reload = vi.fn(() => gate);
    Object.assign(session, {
      reload,
      resourceLoader: { getExtensions: () => ({ errors: [] }) },
    });
    sdk.create.mockReturnValue({});
    sdk.createAgentSession
      .mockResolvedValueOnce({ session })
      .mockResolvedValueOnce({ session: cold });
    const owner = createSupervisor({
      workspacePath: "/ws",
      allowResourceReload: true,
    });
    const other = createSupervisor({ workspacePath: "/ws" });
    const disposed = createSupervisor({ workspacePath: "/ws" });
    await owner.createThread();
    prompt.mockImplementation(async (_content, options) => {
      const actions = vi.mocked(session.bindExtensions).mock.calls[0]?.[0]
        ?.commandContextActions;
      await actions?.reload();
      options?.preflightResult?.("handled");
    });

    const reloading = owner.sendMessage("live", { content: "/reload-runtime" });
    try {
      await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce());
      const listener = vi.fn();
      const cancelled = vi.fn();
      const late = vi.fn();
      const unsubscribe = other.subscribe("t1", listener);
      other.subscribe("t1", cancelled)();
      disposed.subscribe("t1", late);
      await disposed.dispose();
      await expect(other.createThread()).rejects.toThrow("reloading");
      await expect(other.getAvailableModels()).rejects.toThrow("reloading");
      expect(sdk.createAgentSession).toHaveBeenCalledOnce();
      expect(listener).not.toHaveBeenCalled();

      finish();
      await reloading;
      await vi.waitFor(() =>
        expect(listener).toHaveBeenCalledWith(
          expect.objectContaining({ type: "snapshot", threadId: "t1" }),
        ),
      );
      cold.emitSessionEvent({ type: "agent_start" });
      expect(listener).toHaveBeenCalledWith(
        expect.objectContaining({ type: "agent_start", threadId: "t1" }),
      );
      expect(cancelled).not.toHaveBeenCalled();
      expect(late).not.toHaveBeenCalled();
      expect(sdk.createAgentSession).toHaveBeenCalledTimes(2);
      unsubscribe();
    } finally {
      finish();
      await reloading;
    }
  });

  it("does not attribute independent command and lifecycle errors to a pending reload", async () => {
    const prompt = vi.fn<AgentSession["prompt"]>();
    const session = createLiveSession(prompt);
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const reload = vi.fn(() => gate);
    Object.assign(session, {
      reload,
      resourceLoader: { getExtensions: () => ({ errors: [] }) },
    });
    sdk.create.mockReturnValue({});
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = createSupervisor({
      workspacePath: "/ws",
      allowResourceReload: true,
    });
    await supervisor.createThread();
    const errors = await subscribeToErrors(supervisor);
    let detached!: Promise<unknown>;
    prompt.mockImplementationOnce(async (_content, options) => {
      const actions = vi.mocked(session.bindExtensions).mock.calls[0]?.[0]
        ?.commandContextActions;
      detached = actions!.reload().catch((error: unknown) => error);
      session.failExtension({
        extensionPath: "command:reload-runtime",
        event: "command",
        error: "command failed independently",
      });
      options?.preflightResult?.("handled");
    });
    try {
      await expect(
        supervisor.sendMessage("t1", { content: "/reload-runtime" }),
      ).rejects.toThrow("command failed independently");
      session.failExtension({
        extensionPath: "/ws/extensions/other.ts",
        event: "session_start",
        error: "unrelated lifecycle failure",
      });
    } finally {
      finish();
      await detached;
    }
    await expect(detached).resolves.toBeUndefined();
    expect(errors).toEqual(["command failed independently"]);
    prompt.mockImplementation(async (_content, options) => {
      options?.preflightResult?.("handled");
    });
    await expect(
      supervisor.sendMessage("t1", { content: "/another-command" }),
    ).resolves.toBeUndefined();
  });

  it.each([
    {
      name: "message",
      failure: new Error("background reload failed"),
      expected: "background reload failed",
    },
    {
      name: "empty message",
      failure: new Error(),
      expected: "Pi resource reload failed",
    },
    {
      name: "non-stringifiable value",
      failure: Object.create(null) as unknown,
      expected: "Pi resource reload failed",
    },
  ])(
    "publishes one fatal reload error after a detached command returns ($name)",
    async ({ failure, expected }) => {
      const prompt = vi.fn<AgentSession["prompt"]>();
      const session = createLiveSession(prompt);
      let fail!: (error: unknown) => void;
      const reload = vi.fn(
        () =>
          new Promise<void>((_, reject) => {
            fail = reject;
          }),
      );
      Object.assign(session, { reload });
      sdk.create.mockReturnValue({});
      sdk.createAgentSession.mockResolvedValue({ session });
      const supervisor = createSupervisor({
        workspacePath: "/ws",
        allowResourceReload: true,
      });
      await supervisor.createThread();
      const errors = await subscribeToErrors(supervisor);
      let detached!: Promise<unknown>;
      prompt.mockImplementation(async (_content, options) => {
        const actions = vi.mocked(session.bindExtensions).mock.calls[0]?.[0]
          ?.commandContextActions;
        detached = actions!.reload().catch((error: unknown) => {
          // Pi may report the same fatal failure through its command error hook.
          session.failExtension({
            extensionPath: "command:reload-runtime",
            event: "command",
            error: (error as Error).message,
          });
          return error;
        });
        options?.preflightResult?.("handled");
      });
      await supervisor.sendMessage("t1", { content: "/reload-runtime" });
      fail(failure);
      await expect(detached).resolves.toMatchObject({ message: expected });
      session.failExtension({
        extensionPath: "command:other",
        event: "command",
        error: "later unrelated error",
      });
      expect(errors).toEqual([expected]);
      expect(await supervisor.getThread("t1")).toMatchObject({
        lastError: expected,
        metadata: { status: "failed" },
      });
      await expect(
        supervisor.sendMessage("t1", { content: "hi" }),
      ).rejects.toThrow("unusable after a failed resource reload");
    },
  );

  it.each([0, 1, 2, 3])(
    "publishes one fatal error when a detached reload fails near prompt completion (%s microtasks)",
    async (delay) => {
      const prompt = vi.fn<AgentSession["prompt"]>();
      const session = createLiveSession(prompt);
      let rejectReload!: (error: Error) => void;
      const reload = vi.fn(
        () =>
          new Promise<void>((_, reject) => {
            rejectReload = reject;
          }),
      );
      Object.assign(session, { reload });
      sdk.create.mockReturnValue({});
      sdk.createAgentSession.mockResolvedValue({ session });
      const supervisor = createSupervisor({
        workspacePath: "/ws",
        allowResourceReload: true,
      });
      await supervisor.createThread();
      const errors = await subscribeToErrors(supervisor);
      const failure = new Error("reload raced prompt completion");
      let detached!: Promise<unknown>;
      prompt.mockImplementation(async (_content, options) => {
        const actions = vi.mocked(session.bindExtensions).mock.calls[0]?.[0]
          ?.commandContextActions;
        detached = actions!.reload().catch((error: unknown) => error);
        const rejectAfter = (remaining: number) => {
          if (remaining === 0) rejectReload(failure);
          else queueMicrotask(() => rejectAfter(remaining - 1));
        };
        rejectAfter(delay);
        options?.preflightResult?.("handled");
      });

      const result = await supervisor
        .sendMessage("t1", { content: "/reload-runtime" })
        .catch((error: unknown) => error);
      expect([undefined, failure]).toContain(result);
      await expect(detached).resolves.toBe(failure);
      expect(errors).toEqual([failure.message]);
      expect(await supervisor.getThread("t1")).toMatchObject({
        lastError: failure.message,
        metadata: { status: "failed" },
      });
    },
  );

  it("reports an extension command error with no message", async () => {
    const prompt = vi.fn<AgentSession["prompt"]>();
    const session = createLiveSession(prompt);
    sdk.create.mockReturnValue({});
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = createSupervisor({ workspacePath: "/ws" });
    await supervisor.createThread();
    const errors = await subscribeToErrors(supervisor);
    prompt.mockImplementation(async (_content, options) => {
      session.failExtension({
        extensionPath: "command:broken",
        event: "command",
        error: "",
      });
      options?.preflightResult?.("handled");
    });
    await expect(
      supervisor.sendMessage("t1", { content: "/broken" }),
    ).rejects.toThrow("Pi extension command failed");
    expect(errors).toEqual(["Pi extension command failed"]);
  });

  it.each(["same", "other"] as const)(
    "rejects reload while the %s supervisor initializes a cold snapshot model runtime",
    async (which) => {
      const prompt = vi.fn<AgentSession["prompt"]>();
      const live = createLiveSession(prompt);
      Object.assign(live, { sessionId: "t2", sessionFile: undefined });
      const reload = vi.fn(async () => {});
      Object.assign(live, { reload });
      sdk.create.mockReturnValue({});
      sdk.createAgentSession.mockResolvedValueOnce({ session: live });
      const supervisor = createSupervisor({
        workspacePath: "/ws",
        allowResourceReload: true,
      });
      try {
        await supervisor.createThread();
        let releaseRuntime!: () => void;
        sdk.modelRuntimeCreate.mockImplementationOnce(
          () =>
            new Promise((resolve) => {
              releaseRuntime = () =>
                resolve({
                  refresh: vi.fn(async () => ({
                    aborted: false,
                    errors: new Map(),
                  })),
                  getAvailableSnapshot: vi.fn(() => []),
                  getModels: vi.fn(() => []),
                  getModel: vi.fn(() => undefined),
                });
            }),
        );
        const reader =
          which === "same"
            ? supervisor
            : createSupervisor({ workspacePath: "/ws" });
        const cold = reader.getThread("t1");
        await vi.waitFor(() => expect(releaseRuntime).toBeDefined());
        prompt.mockImplementation(async (_content, options) => {
          const actions = vi.mocked(live.bindExtensions).mock.calls[0]?.[0]
            ?.commandContextActions;
          try {
            await actions?.reload();
          } catch {
            // Pi catches command errors before reporting a handled prompt.
          }
          options?.preflightResult?.("handled");
        });
        await expect(
          supervisor.sendMessage("t2", { content: "/reload-runtime" }),
        ).rejects.toThrow("no concurrent session or model operation");
        expect(reload).not.toHaveBeenCalled();
        releaseRuntime();
        await cold;
      } finally {
        await supervisor.dispose();
      }
    },
  );

  it("rejects creates and sends while a reload is in flight", async () => {
    const prompt = vi.fn<AgentSession["prompt"]>();
    const session = createLiveSession(prompt);
    let finish!: () => void;
    Object.assign(session, {
      resourceLoader: { getExtensions: () => ({ errors: [] }) },
      setSessionName: vi.fn(),
      reload: vi.fn(
        () =>
          new Promise<void>((resolve) => {
            finish = resolve;
          }),
      ),
    });
    sdk.create.mockReturnValue({});
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = createSupervisor({
      workspacePath: "/ws",
      allowResourceReload: true,
    });
    try {
      await supervisor.createThread();
      prompt.mockImplementation(async (_content, options) => {
        const actions = vi.mocked(session.bindExtensions).mock.calls[0]?.[0]
          ?.commandContextActions;
        await actions?.reload();
        options?.preflightResult?.("handled");
      });
      const emitted = vi.fn();
      supervisor.subscribe("t1", emitted, { includeSnapshot: false });
      await vi.waitFor(() => expect(session.subscribe).toHaveBeenCalled());
      const reloading = supervisor.sendMessage("t1", {
        content: "/reload-runtime",
      });
      await vi.waitFor(() => expect(finish).toBeDefined());
      sdk.create.mockClear();
      await expect(supervisor.createThread()).rejects.toThrow("reloading");
      await expect(
        supervisor.sendMessage("t1", { content: "hi" }),
      ).rejects.toThrow("reloading");
      await expect(supervisor.renameThread("t1", "new")).rejects.toThrow(
        "reloading",
      );
      expect(session.setSessionName).not.toHaveBeenCalled();
      expect(sdk.create).not.toHaveBeenCalled();
      await expect(supervisor.dispose()).resolves.toBeUndefined();
      finish();
      await expect(reloading).rejects.toThrow(
        "disposed during resource reload",
      );
      expect(emitted).not.toHaveBeenCalled();
    } finally {
      await supervisor.dispose();
    }
  });

  it("blocks model operations during a reload and refuses reload during one", async () => {
    const prompt = vi.fn<AgentSession["prompt"]>();
    const session = createLiveSession(prompt);
    let finish!: () => void;
    Object.assign(session, {
      resourceLoader: { getExtensions: () => ({ errors: [] }) },
      reload: vi.fn(
        () =>
          new Promise<void>((resolve) => {
            finish = resolve;
          }),
      ),
    });
    sdk.create.mockReturnValue({});
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = createSupervisor({
      workspacePath: "/ws",
      allowResourceReload: true,
    });
    try {
      await supervisor.createThread();
      prompt.mockImplementation(async (_content, options) => {
        const actions = vi.mocked(session.bindExtensions).mock.calls[0]?.[0]
          ?.commandContextActions;
        await actions?.reload();
        options?.preflightResult?.("handled");
      });
      const reloading = supervisor.sendMessage("t1", {
        content: "/reload-runtime",
      });
      await vi.waitFor(() => expect(finish).toBeDefined());
      await expect(
        supervisor.getAvailableModels({ threadId: "t1" }),
      ).rejects.toThrow("reloading");
      await expect(
        supervisor.setModel("t1", { provider: "p", modelId: "m" }),
      ).rejects.toThrow("reloading");
      finish();
      await reloading;

      let releaseRefresh!: () => void;
      Object.assign(session, {
        modelRuntime: {
          refresh: () =>
            new Promise<void>((resolve) => {
              releaseRefresh = resolve;
            }),
          getAvailableSnapshot: () => [],
          getModels: () => [],
        },
      });
      const listing = supervisor.getAvailableModels({ threadId: "t1" });
      await vi.waitFor(() => expect(releaseRefresh).toBeDefined());
      const reloadCalls = vi.mocked(session.reload).mock.calls.length;
      await expect(
        supervisor.sendMessage("t1", { content: "/reload-runtime" }),
      ).rejects.toThrow("no concurrent session or model operation");
      expect(vi.mocked(session.reload).mock.calls.length).toBe(reloadCalls);
      releaseRefresh();
      await listing;
    } finally {
      await supervisor.dispose();
    }
  });

  it("propagates native reload failures even when Pi handles the command", async () => {
    const prompt = vi.fn<AgentSession["prompt"]>();
    const session = createLiveSession(prompt);
    const failure = new Error("resource load failed");
    Object.assign(session, {
      reload: vi.fn(async () => {
        throw failure;
      }),
    });
    sdk.create.mockReturnValue({});
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = createSupervisor({
      workspacePath: "/ws",
      allowResourceReload: true,
    });
    try {
      await supervisor.createThread();
      const errors = await subscribeToErrors(supervisor);
      prompt.mockImplementation(async (_content, options) => {
        const actions = vi.mocked(session.bindExtensions).mock.calls[0]?.[0]
          ?.commandContextActions;
        try {
          await actions?.reload();
        } catch {
          // Model-free simulation of the SDK's handled-command error path.
        }
        options?.preflightResult?.("handled");
      });
      await expect(
        supervisor.sendMessage("t1", { content: "/reload-runtime" }),
      ).rejects.toBe(failure);
      expect(errors).toEqual(["resource load failed"]);
    } finally {
      await supervisor.dispose();
    }
  });

  const realReloadHost = async (
    allowResourceReload: boolean,
    extensionSource: string,
  ) => {
    const actual = await vi.importActual<typeof PiSdk>(
      "@earendil-works/pi-coding-agent",
    );
    const cwd = await mkdtemp(join(tmpdir(), "pi-native-reload-"));
    try {
      const extensionPath = join(cwd, "extension.ts");
      await writeFile(extensionPath, extensionSource);
      const modelRuntime = await actual.ModelRuntime.create({
        authPath: join(cwd, "auth.json"),
        modelsPath: null,
        refreshOnCreate: false,
      });
      const settingsManager = actual.SettingsManager.inMemory();
      const resourceLoader = new actual.DefaultResourceLoader({
        cwd,
        agentDir: cwd,
        settingsManager,
        noExtensions: true,
        noSkills: true,
        noPromptTemplates: true,
        noThemes: true,
        additionalExtensionPaths: [extensionPath],
      });
      await resourceLoader.reload();
      sdk.create.mockReturnValue(actual.SessionManager.inMemory(cwd));
      const sessions: AgentSession[] = [];
      sdk.createAgentSession.mockImplementation(async (options) => {
        const result = await actual.createAgentSession(options);
        sessions.push(result.session);
        return result;
      });
      const supervisor = createSupervisor({
        workspacePath: cwd,
        modelRuntime,
        allowResourceReload,
        configureSession: () => ({ settingsManager, resourceLoader }),
      });
      return { cwd, extensionPath, sessions, supervisor };
    } catch (error) {
      await rm(cwd, { recursive: true, force: true });
      throw error;
    }
  };
  const reloadExtension = (command: string) => `
    export default function (pi) {
      pi.registerCommand("reload-runtime", {
        description: "Reload",
        handler: async (_args, ctx) => { await ctx.reload(); },
      });
      pi.registerCommand("${command}", {
        description: "Marker",
        handler: async () => {},
      });
    }
  `;

  it("refuses a real native reload unless the host opts in", async () => {
    const host = await realReloadHost(false, reloadExtension("old"));
    try {
      const { id } = (await host.supervisor.createThread()).metadata;
      await writeFile(host.extensionPath, reloadExtension("new"));
      await expect(
        host.supervisor.sendMessage(id, { content: "/reload-runtime" }),
      ).rejects.toThrow("allowResourceReload");
      const runner = host.sessions[0]?.extensionRunner;
      expect(runner?.getCommand("old")).toBeDefined();
      expect(runner?.getCommand("new")).toBeUndefined();
    } finally {
      await host.supervisor.dispose();
      await rm(host.cwd, { recursive: true, force: true });
    }
  });

  it.each([
    {
      name: "successful reload",
      loaderFailure: false,
      lifecycleFailure: false,
      expected: /disposed during resource reload/,
    },
    {
      name: "lifecycle failure",
      loaderFailure: false,
      lifecycleFailure: true,
      expected: /late lifecycle failure/,
    },
    {
      name: "extension load failure",
      loaderFailure: true,
      lifecycleFailure: false,
      expected: /extension\.ts/,
    },
  ])(
    "cleans up a disposed session after $name without masking the error",
    async ({ loaderFailure, lifecycleFailure, expected }) => {
      const host = await realReloadHost(
        true,
        `export default function (pi) {
          pi.registerCommand("reload-runtime", {
            description: "Reload",
            handler: async (_args, ctx) => { await ctx.reload(); },
          });
          pi.on("session_start", async (event, ctx) => {
            if (event.reason !== "reload") return;
            await ctx.ui.confirm("late", "?");
            if (${lifecycleFailure}) throw new Error("late lifecycle failure");
          });
        }`,
      );
      let releaseReload!: () => void;
      const gate = new Promise<void>((resolve) => {
        releaseReload = resolve;
      });
      let reloading: Promise<unknown> | undefined;
      try {
        const { id } = (await host.supervisor.createThread()).metadata;
        const session = host.sessions[0]!;
        const oldRunner = session.extensionRunner;
        const loader = session.resourceLoader;
        const reload = loader.reload.bind(loader);
        const load = vi
          .spyOn(loader, "reload")
          .mockImplementationOnce(async () => {
            await gate;
            await reload();
          });
        if (loaderFailure) {
          await writeFile(host.extensionPath, "export default function (");
        }

        const listener = vi.fn();
        const unsubscribe = host.supervisor.subscribe(id, listener, {
          includeSnapshot: false,
        });
        try {
          await Promise.resolve();
          reloading = host.supervisor
            .sendMessage(id, { content: "/reload-runtime" })
            .then(
              () => undefined,
              (error: unknown) => error,
            );
          await vi.waitFor(() => expect(load).toHaveBeenCalled());
          await host.supervisor.dispose();
          listener.mockClear();
          releaseReload();

          const error = await reloading;
          expect(error).toBeInstanceOf(Error);
          expect((error as Error).message).toMatch(expected);
          expect(session.extensionRunner).not.toBe(oldRunner);
          expect(() => session.extensionRunner.getActiveTools()).toThrow(
            /stale/,
          );
          expect(listener).not.toHaveBeenCalled();
          expect(host.sessions).toHaveLength(1);
        } finally {
          unsubscribe();
          load.mockRestore();
        }
      } finally {
        releaseReload();
        await host.supervisor.dispose();
        await reloading;
        await rm(host.cwd, { recursive: true, force: true });
      }
    },
  );

  it("keeps lastError when setModel runs after a failed real reload", async () => {
    const host = await realReloadHost(true, reloadExtension("old"));
    try {
      const { id } = (await host.supervisor.createThread()).metadata;
      await writeFile(host.extensionPath, "export default function (");
      await expect(
        host.supervisor.sendMessage(id, { content: "/reload-runtime" }),
      ).rejects.toThrow(/extension\.ts/);
      const model = host.sessions[0]!.modelRuntime.getModels()[0]!;
      await writeFile(
        join(host.cwd, "auth.json"),
        JSON.stringify({ [model.provider]: { type: "api_key", key: "k" } }),
      );
      await host.supervisor.setModel(id, {
        provider: model.provider,
        modelId: model.id,
      });
      const snapshot = await host.supervisor.getThread(id);
      expect(snapshot.lastError).toMatch(/extension\.ts/);
    } finally {
      await host.supervisor.dispose();
      await rm(host.cwd, { recursive: true, force: true });
    }
  });

  it("surfaces extension load errors from a real native reload", async () => {
    const host = await realReloadHost(true, reloadExtension("old"));
    try {
      const { id } = (await host.supervisor.createThread()).metadata;
      await writeFile(host.extensionPath, "export default function (");
      await expect(
        host.supervisor.sendMessage(id, { content: "/reload-runtime" }),
      ).rejects.toThrow(/extension\.ts/);
      await expect(host.supervisor.getThread(id)).resolves.toBeDefined();
      await expect(
        host.supervisor.sendMessage(id, { content: "hi" }),
      ).rejects.toThrow("unusable after a failed resource reload");
      await expect(host.supervisor.dispose()).resolves.toBeUndefined();
    } finally {
      await host.supervisor.dispose();
      await rm(host.cwd, { recursive: true, force: true });
    }
  });

  it("opens a cold thread with configured options and its own model runtime", async () => {
    const session = {
      sessionId: "t1",
      sessionFile: SESSION.path,
      state: { pendingToolCalls: new Set<string>() },
      subscribe: vi.fn(() => () => {}),
      bindExtensions: vi.fn(async () => {}),
      setThinkingLevel: vi.fn(),
      dispose: vi.fn(),
    };
    sdk.createAgentSession.mockResolvedValue({ session });
    const configureSession = vi.fn(() => ({ tools: [] }));
    const supervisor = createSupervisor({
      workspacePath: "/ws",
      configureSession,
    });

    await supervisor.setThinkingLevel("t1", "high");

    expect(configureSession).toHaveBeenCalledWith({
      cwd: "/ws",
      signal: expect.any(AbortSignal),
    });
    const [options] = sdk.createAgentSession.mock.calls[0]!;
    expect(options).toMatchObject({ cwd: "/ws", tools: [] });
    expect(options).not.toHaveProperty("modelRuntime");
  });

  it("selects a model from the live session's own runtime", async () => {
    const model = { provider: "extension", id: "proxy" };
    const session = {
      sessionId: "t1",
      sessionFile: SESSION.path,
      state: { pendingToolCalls: new Set<string>() },
      subscribe: vi.fn(() => () => {}),
      bindExtensions: vi.fn(async () => {}),
      dispose: vi.fn(),
      modelRuntime: { getModel: vi.fn(() => model) },
      setModel: vi.fn(async () => {}),
      messages: [],
      getSteeringMessages: vi.fn(() => []),
      getFollowUpMessages: vi.fn(() => []),
      getContextUsage: vi.fn(() => undefined),
    };
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = createSupervisor({ workspacePath: "/ws" });

    await supervisor.setModel("t1", {
      provider: "extension",
      modelId: "proxy",
    });

    expect(session.modelRuntime.getModel).toHaveBeenCalledWith(
      "extension",
      "proxy",
    );
    expect(session.setModel).toHaveBeenCalledWith(model);
    expect(sdk.modelRuntimeCreate).not.toHaveBeenCalled();
  });

  it("keeps supervisor-owned fields out of configured session options", async () => {
    const session = {
      sessionId: "t1",
      sessionFile: SESSION.path,
      state: { pendingToolCalls: new Set<string>() },
      subscribe: vi.fn(() => () => {}),
      bindExtensions: vi.fn(async () => {}),
      setThinkingLevel: vi.fn(),
      dispose: vi.fn(),
    };
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = createSupervisor({
      workspacePath: "/ws",
      configureSession: () =>
        ({ tools: [], agentDir: "/elsewhere", model: {} }) as never,
    });

    await supervisor.setThinkingLevel("t1", "high");

    const [options] = sdk.createAgentSession.mock.calls[0]!;
    expect(options).toMatchObject({ tools: [] });
    expect(options).not.toHaveProperty("agentDir");
    expect(options).not.toHaveProperty("model");
  });

  it("rejects an open when configuring the session throws", async () => {
    const error = new Error("configure failed");
    const supervisor = createSupervisor({
      workspacePath: "/ws",
      configureSession: () => {
        throw error;
      },
    });

    await expect(supervisor.setThinkingLevel("t1", "high")).rejects.toBe(error);
    expect(sdk.createAgentSession).not.toHaveBeenCalled();
  });

  it("discards an open whose configured options resolve after supervisor disposal", async () => {
    let resolveOptions!: (value: { tools: string[] }) => void;
    const supervisor = createSupervisor({
      workspacePath: "/ws",
      configureSession: () =>
        new Promise((resolve) => {
          resolveOptions = resolve;
        }),
    });

    const opening = supervisor.setThinkingLevel("t1", "high");
    const openingResult = expect(opening).rejects.toThrow(
      "Pi session open was cancelled",
    );
    await vi.waitFor(() => expect(resolveOptions).toBeDefined());
    await supervisor.dispose();
    resolveOptions({ tools: [] });

    await openingResult;
    expect(sdk.createAgentSession).not.toHaveBeenCalled();
  });

  it("cancels a send while its cold session is opening", async () => {
    const prompt = vi.fn(async () => {});
    const session = createLiveSession(prompt);
    let resolveSession!: (value: { session: AgentSession }) => void;
    sdk.createAgentSession.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSession = resolve;
        }),
    );
    const supervisor = createSupervisor({ workspacePath: "/ws" });
    const httpClient = createPiHttpClient({
      baseUrl: "http://localhost/api/pi",
      fetchImpl: async (request, init) => {
        const pathname = new URL(String(request)).pathname;
        if (pathname.endsWith("/messages")) {
          const body = JSON.parse(String(init?.body)) as {
            input: { content: string };
          };
          try {
            await supervisor.sendMessage("t1", body.input);
            return new Response(null, { status: 204 });
          } catch {
            return new Response("Internal server error", { status: 500 });
          }
        }
        if (pathname.endsWith("/cancel")) {
          await supervisor.cancelRun("t1");
          return new Response(null, { status: 204 });
        }
        return new Response(null, { status: 404 });
      },
    });
    const controller = new PiThreadController(
      {
        ...httpClient,
        subscribe: (threadId, listener, options) =>
          supervisor.subscribe(threadId, listener, options),
      },
      "t1",
    );
    try {
      const sending = controller.sendMessage({
        parentId: null,
        sourceId: null,
        runConfig: {},
        role: "user",
        content: [{ type: "text", text: "hello" }],
        attachments: [],
        metadata: { custom: {} },
        createdAt: new Date(),
      });
      await vi.waitFor(() =>
        expect(sdk.createAgentSession).toHaveBeenCalledOnce(),
      );

      await controller.cancel();
      resolveSession({ session });

      await expect(sending).resolves.toBeUndefined();
      await vi.waitFor(() =>
        expect(controller.getState().runStatus).toBe("idle"),
      );
      expect(controller.getState().lastError).toBeUndefined();
      expect(controller.getProjectedMessages()).toHaveLength(0);
      expect(prompt).not.toHaveBeenCalled();
    } finally {
      controller.dispose();
      await supervisor.dispose();
    }
  });

  it.each([
    { supportsThinking: true, levels: ["high"] },
    { supportsThinking: false, levels: [] },
  ])(
    "keeps the effective thinking level when supportsThinking is $supportsThinking",
    async ({ supportsThinking, levels }) => {
      const actual = await vi.importActual<typeof PiSdk>(
        "@earendil-works/pi-coding-agent",
      );
      const cwd = await mkdtemp(join(tmpdir(), "pi-thinking-"));
      const supervisor = createSupervisor({ workspacePath: cwd });
      try {
        const modelRuntime = await actual.ModelRuntime.create({
          authPath: join(cwd, "auth.json"),
          modelsPath: null,
          refreshOnCreate: false,
        });
        const model = modelRuntime
          .getModels()
          .find(({ reasoning, thinkingLevelMap }) =>
            supportsThinking
              ? reasoning &&
                thinkingLevelMap?.xhigh === null &&
                thinkingLevelMap.max == null &&
                thinkingLevelMap.high !== null &&
                thinkingLevelMap.off !== null
              : !reasoning,
          );
        if (!model)
          throw new Error("Missing model with matching thinking support");
        const settingsManager = actual.SettingsManager.inMemory();
        sdk.create.mockReturnValue(actual.SessionManager.inMemory(cwd));
        sdk.createAgentSession.mockImplementation(
          (options: PiSdk.CreateAgentSessionOptions) =>
            actual.createAgentSession({
              ...options,
              modelRuntime,
              model,
              thinkingLevel: "off",
              settingsManager,
              tools: [],
              resourceLoader: new actual.DefaultResourceLoader({
                cwd,
                agentDir: cwd,
                settingsManager,
              }),
            }),
        );
        const { metadata } = await supervisor.createThread();
        const received: string[] = [];
        supervisor.subscribe(
          metadata.id,
          (event) => {
            if (event.type === "thinking_level_changed")
              received.push(event.level);
          },
          { includeSnapshot: false },
        );
        await Promise.resolve();

        await supervisor.setThinkingLevel(metadata.id, "xhigh");
        expect(received).toEqual(levels);

        await supervisor.setThinkingLevel(metadata.id, "xhigh");
        expect(received).toEqual(levels);
        const { metadata: after } = await supervisor.getThread(metadata.id);
        expect(after.config?.thinkingLevel).toBe(levels[0] ?? "off");
      } finally {
        await supervisor.dispose();
        await rm(cwd, { recursive: true, force: true });
      }
    },
  );

  it("discards a cold session that opens after its thread is deleted", async () => {
    const session = {
      sessionId: "t1",
      sessionFile: SESSION.path,
      state: { pendingToolCalls: new Set<string>() },
      bindExtensions: vi.fn(async () => {}),
      subscribe: vi.fn(() => () => {}),
      setThinkingLevel: vi.fn(),
      dispose: vi.fn(),
    };
    let resolveSession!: (value: { session: typeof session }) => void;
    sdk.createAgentSession.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSession = resolve;
        }),
    );
    const supervisor = createSupervisor({ workspacePath: "/ws" });

    const opening = supervisor.setThinkingLevel("t1", "high");
    const openingResult = expect(opening).rejects.toThrow(
      "Pi session open was cancelled",
    );
    await vi.waitFor(() => expect(sdk.createAgentSession).toHaveBeenCalled());

    let resolveUnlink!: () => void;
    sdk.unlink.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveUnlink = resolve;
        }),
    );
    const deleting = supervisor.deleteThread("t1");
    await vi.waitFor(() =>
      expect(sdk.unlink).toHaveBeenCalledWith(SESSION.path),
    );
    resolveSession({ session });

    await openingResult;
    await expect(supervisor.setThinkingLevel("t1", "low")).rejects.toThrow(
      "Pi session open was cancelled",
    );
    expect(sdk.createAgentSession).toHaveBeenCalledOnce();

    resolveUnlink();
    await deleting;
    expect(session.dispose).toHaveBeenCalledOnce();
    expect(session.subscribe).not.toHaveBeenCalled();
    expect(session.setThinkingLevel).not.toHaveBeenCalled();
  });

  it("discards a cold session that opens after supervisor disposal", async () => {
    const session = {
      sessionId: "t1",
      sessionFile: SESSION.path,
      state: { pendingToolCalls: new Set<string>() },
      bindExtensions: vi.fn(async () => {}),
      subscribe: vi.fn(() => () => {}),
      setThinkingLevel: vi.fn(),
      dispose: vi.fn(),
    };
    let resolveSession!: (value: { session: typeof session }) => void;
    sdk.createAgentSession.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSession = resolve;
        }),
    );
    const supervisor = createSupervisor({ workspacePath: "/ws" });

    const opening = supervisor.setThinkingLevel("t1", "high");
    const openingResult = expect(opening).rejects.toThrow(
      "Pi session open was cancelled",
    );
    await vi.waitFor(() => expect(sdk.createAgentSession).toHaveBeenCalled());
    await supervisor.dispose();

    const reopenedSession = {
      ...session,
      bindExtensions: vi.fn(async () => {}),
      subscribe: vi.fn(() => () => {}),
      setThinkingLevel: vi.fn(),
      dispose: vi.fn(),
    };
    sdk.createAgentSession.mockResolvedValue({ session: reopenedSession });

    const reopened = supervisor.setThinkingLevel("t1", "low");
    resolveSession({ session });

    await Promise.all([openingResult, reopened]);
    expect(session.dispose).toHaveBeenCalledOnce();
    expect(session.subscribe).not.toHaveBeenCalled();
    expect(session.setThinkingLevel).not.toHaveBeenCalled();

    expect(reopenedSession.setThinkingLevel).toHaveBeenCalledWith("low");
  });

  it("settles a cancelled send whose session is still opening", async () => {
    const prompt = vi.fn(async () => {});
    const session = createLiveSession(prompt);
    let resolveSession!: (value: { session: AgentSession }) => void;
    sdk.createAgentSession.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSession = resolve;
        }),
    );
    const supervisor = createSupervisor({ workspacePath: "/ws" });

    const sending = supervisor.sendMessage("t1", { content: "hello" });
    await vi.waitFor(() => expect(sdk.createAgentSession).toHaveBeenCalled());

    // Stop pressed while the session is still opening: there is no live record
    // yet, so cancelRun must mark the in-flight send instead of no-opping.
    await supervisor.cancelRun("t1");

    resolveSession({ session });
    await expect(sending).resolves.toBeUndefined();

    expect(prompt).not.toHaveBeenCalled();
  });

  it("cancels every send sharing an in-flight cold open", async () => {
    const prompt = vi.fn(async () => {});
    const session = createLiveSession(prompt);
    let resolveSession!: (value: { session: AgentSession }) => void;
    sdk.createAgentSession.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSession = resolve;
        }),
    );
    const supervisor = createSupervisor({ workspacePath: "/ws" });

    // Two sends for the same thread share the single cold open; cancelRun must
    // reach both, not just the newest.
    const first = supervisor.sendMessage("t1", { content: "one" });
    const second = supervisor.sendMessage("t1", { content: "two" });
    await vi.waitFor(() => expect(sdk.createAgentSession).toHaveBeenCalled());

    await supervisor.cancelRun("t1");

    resolveSession({ session });
    await expect(first).resolves.toBeUndefined();
    await expect(second).resolves.toBeUndefined();

    expect(prompt).not.toHaveBeenCalled();
    expect(sdk.createAgentSession).toHaveBeenCalledOnce();
  });

  it("disposes a cold session when extension binding fails during teardown", async () => {
    const bindingError = new Error("extension binding failed");
    let rejectBinding!: (reason: Error) => void;
    const session = {
      sessionId: "t1",
      sessionFile: SESSION.path,
      state: { pendingToolCalls: new Set<string>() },
      bindExtensions: vi.fn(
        () =>
          new Promise<void>((_, reject) => {
            rejectBinding = reject;
          }),
      ),
      subscribe: vi.fn(() => () => {}),
      setThinkingLevel: vi.fn(),
      dispose: vi.fn(),
    };
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = createSupervisor({ workspacePath: "/ws" });

    const opening = supervisor.setThinkingLevel("t1", "high");
    const openingResult = expect(opening).rejects.toBe(bindingError);
    await vi.waitFor(() => expect(session.bindExtensions).toHaveBeenCalled());
    await supervisor.dispose();
    rejectBinding(bindingError);

    await openingResult;
    expect(session.dispose).toHaveBeenCalledOnce();
    expect(session.subscribe).not.toHaveBeenCalled();
    expect(session.setThinkingLevel).not.toHaveBeenCalled();
  });

  it("disposes a session when subscribing fails", async () => {
    const subscriptionError = new Error("subscription failed");
    let pendingConfirmation!: Promise<boolean>;
    const session = {
      ...createLiveSession(async () => {}),
      bindExtensions: vi.fn(
        async (options: Parameters<AgentSession["bindExtensions"]>[0]) => {
          pendingConfirmation = options.uiContext!.confirm("Continue?", "Run?");
        },
      ),
      subscribe: vi.fn(() => {
        throw subscriptionError;
      }),
      dispose: vi.fn(() => {
        throw new Error("cleanup failed");
      }),
    } as unknown as AgentSession;
    sdk.create.mockReturnValue({});
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = createSupervisor({ workspacePath: "/ws" });

    await expect(supervisor.createThread()).rejects.toBe(subscriptionError);

    await expect(pendingConfirmation).resolves.toBe(false);
    expect(session.dispose).toHaveBeenCalledOnce();

    sdk.open.mockClear();
    await supervisor.getThread("t1");
    expect(sdk.open).toHaveBeenCalledWith(SESSION.path);
  });

  it("isolates errors from the initial snapshot listener", async () => {
    const session = {
      sessionId: "t1",
      sessionFile: SESSION.path,
      sessionName: undefined,
      state: { pendingToolCalls: new Set<string>() },
      messages: [],
      model: undefined,
      thinkingLevel: "off",
      isStreaming: false,
      isCompacting: false,
      isRetrying: false,
      retryAttempt: 0,
      subscribe: vi.fn(() => () => {}),
      bindExtensions: vi.fn(async () => {}),
      dispose: vi.fn(),
      getContextUsage: vi.fn(),
      getSteeringMessages: vi.fn(() => []),
      getFollowUpMessages: vi.fn(() => []),
    };
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = createSupervisor({ workspacePath: "/ws" });
    const listener = vi.fn((event) => {
      if (event.type === "snapshot") {
        throw new Error("snapshot listener failed");
      }
    });

    const unsubscribe = supervisor.subscribe("t1", listener);

    await vi.waitFor(() => expect(listener).toHaveBeenCalledTimes(1));
    expect(listener.mock.calls[0]?.[0].type).toBe("snapshot");
    unsubscribe();
  });

  it("includes compaction and retry activity in live snapshots", async () => {
    const session = {
      ...createLiveSession(async () => {}),
      isCompacting: true,
      isRetrying: true,
      retryAttempt: 2,
    } as unknown as AgentSession;
    sdk.create.mockReturnValue({});
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = createSupervisor({ workspacePath: "/ws" });

    const snapshot = await supervisor.createThread();

    expect(snapshot.metadata).toMatchObject({
      status: "running",
      compactionActive: true,
      retryActive: true,
      retryAttempt: 2,
    });
    expect(snapshot.seq).toBe(0);
    await supervisor.dispose();
  });

  it("deletes a cold thread and forgets its cached catalog info", async () => {
    const supervisor = createSupervisor({ workspacePath: "/ws" });
    await supervisor.getThread("t1"); // primes the per-thread catalog cache

    // The session file doesn't exist on disk; delete tolerates the ENOENT.
    await supervisor.deleteThread("t1");

    sdk.list.mockResolvedValue([]);
    await expect(supervisor.getThread("t1")).rejects.toThrow(
      "Unknown Pi thread",
    );
  });

  it("treats deleting a thread that no longer exists as done", async () => {
    const supervisor = createSupervisor({ workspacePath: "/ws" });
    sdk.list.mockResolvedValue([]);

    await expect(supervisor.deleteThread("gone")).resolves.toBeUndefined();
  });

  it("returns an empty cleared queue for cold threads without going live", async () => {
    const supervisor = createSupervisor({ workspacePath: "/ws" });

    await expect(supervisor.clearQueue("t1")).resolves.toEqual({
      steering: [],
      followUp: [],
    });
    expect(sdk.createAgentSession).not.toHaveBeenCalled();
  });

  it("renames cold threads through SessionManager without opening a live AgentSession", async () => {
    const manager = createReadonlySessionManager();
    sdk.open.mockReturnValue(manager);
    const supervisor = createSupervisor({ workspacePath: "/ws" });

    await supervisor.renameThread("t1", "Renamed");

    expect(manager.appendSessionInfo).toHaveBeenCalledWith("Renamed");
    expect(sdk.createAgentSession).not.toHaveBeenCalled();
  });

  it("falls back to the cached catalog when the availability refresh fails", async () => {
    const model: ReturnType<ModelRuntimeStub["getModels"]>[number] = {
      provider: "anthropic",
      id: "claude-opus-4-5",
      name: "Claude Opus 4.5",
      api: "anthropic-messages",
      baseUrl: "https://api.anthropic.com",
      reasoning: false,
      input: ["text"],
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
      contextWindow: 200_000,
      maxTokens: 8_192,
    };
    sdk.modelRuntimeCreate.mockResolvedValueOnce({
      refresh: vi.fn(async () => {
        throw new Error("offline");
      }),
      getAvailableSnapshot: vi.fn(() => []),
      getModels: vi.fn(() => [model]),
      getModel: vi.fn(),
    });
    const supervisor = createSupervisor({ workspacePath: "/ws" });

    await expect(supervisor.getAvailableModels()).resolves.toEqual([
      {
        provider: "anthropic",
        modelId: "claude-opus-4-5",
        name: "Claude Opus 4.5",
        supportsThinking: false,
      },
    ]);
  });

  it("lists each live thread's own runtime models by thread id", async () => {
    const modelNamed = (
      provider: string,
    ): ReturnType<ModelRuntimeStub["getModels"]>[number] => ({
      provider,
      id: "proxy",
      name: `${provider} proxy`,
      api: "openai-completions",
      baseUrl: "https://proxy.example",
      reasoning: false,
      input: ["text"],
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
      contextWindow: 128_000,
      maxTokens: 8_192,
    });
    const runtimeListing = (provider: string) => ({
      refresh: vi.fn(async () => ({ aborted: false, errors: new Map() })),
      getAvailableSnapshot: vi.fn(() => [modelNamed(provider)]),
      getModels: vi.fn(() => [modelNamed(provider)]),
      getModel: vi.fn(),
    });
    const liveSession = (sessionId: string) =>
      Object.assign(
        createLiveSession(async () => {}),
        {
          sessionId,
          sessionFile: `/sessions/${sessionId}.jsonl`,
          modelRuntime: runtimeListing(`${sessionId}-extension`),
        },
      );
    const catalog = (provider: string) => [
      {
        provider,
        modelId: "proxy",
        name: `${provider} proxy`,
        supportsThinking: false,
      },
    ];
    sdk.create.mockReturnValue({});
    sdk.createAgentSession
      .mockResolvedValueOnce({ session: liveSession("t1") })
      .mockResolvedValueOnce({ session: liveSession("t2") });
    sdk.modelRuntimeCreate.mockResolvedValueOnce(runtimeListing("process"));
    const supervisor = createSupervisor({ workspacePath: "/ws" });
    await supervisor.createThread();
    await supervisor.createThread();

    await expect(
      supervisor.getAvailableModels({ threadId: "t1" }),
    ).resolves.toEqual(catalog("t1-extension"));
    await expect(
      supervisor.getAvailableModels({ threadId: "t2" }),
    ).resolves.toEqual(catalog("t2-extension"));
    await expect(
      supervisor.getAvailableModels({ threadId: "unknown" }),
    ).resolves.toEqual(catalog("process"));
  });

  it("lists the process-wide catalog for a thread that is not live", async () => {
    const supervisor = createSupervisor({ workspacePath: "/ws" });

    await expect(
      supervisor.getAvailableModels({ threadId: "t1" }),
    ).resolves.toEqual([]);
    expect(sdk.modelRuntimeCreate).toHaveBeenCalledOnce();
    expect(sdk.createAgentSession).not.toHaveBeenCalled();
  });

  it("keeps an extension handler error nonfatal during a running turn", async () => {
    const prompt = vi.fn<AgentSession["prompt"]>(async () => {});
    const session = createLiveSession(prompt);
    prompt.mockImplementation(async () => {
      if (session.isStreaming) return;
      (session as { isStreaming: boolean }).isStreaming = true;
      session.emitSessionEvent({ type: "agent_start" });
      session.failExtension({
        extensionPath: "/ws/extensions/noisy.ts",
        event: "provider_stream_event",
        error: "extension boom",
      });
    });
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = createSupervisor({ workspacePath: "/ws" });
    const capturedInputs: PiSendMessageInput[] = [];
    const httpClient = createPiHttpClient({
      baseUrl: "http://localhost/api/pi",
      fetchImpl: async (request, init) => {
        const pathname = new URL(String(request)).pathname;
        if (pathname.endsWith("/messages")) {
          const body = JSON.parse(String(init?.body)) as {
            input: PiSendMessageInput;
          };
          capturedInputs.push(body.input);
          await supervisor.sendMessage("t1", body.input);
          return new Response(null, { status: 204 });
        }
        return new Response(null, { status: 404 });
      },
    });
    const controller = new PiThreadController(
      {
        ...httpClient,
        subscribe: (threadId, listener, options) =>
          supervisor.subscribe(threadId, listener, options),
      },
      "t1",
    );
    const sendText = (text: string) =>
      controller.sendMessage({
        parentId: null,
        sourceId: null,
        runConfig: {},
        role: "user",
        content: [{ type: "text", text }],
        attachments: [],
        metadata: { custom: {} },
        createdAt: new Date(),
      });
    const disconnect = controller.connect();

    try {
      await vi.waitFor(() =>
        expect(controller.getState().loadState).toBe("loaded"),
      );

      const errors: string[] = [];
      let sawSnapshot = false;
      supervisor.subscribe("t1", (event) => {
        if (event.type === "snapshot") sawSnapshot = true;
        if (event.type === "error") errors.push(event.error);
      });
      await vi.waitFor(() => expect(sawSnapshot).toBe(true));

      const first = sendText("first");
      await vi.waitFor(() => expect(prompt).toHaveBeenCalledTimes(1));

      expect(controller.getState().runStatus).toBe("running");
      expect(errors).toEqual([]);

      const second = sendText("second");
      await vi.waitFor(() => expect(capturedInputs).toHaveLength(2));

      expect(capturedInputs[1]?.streamingBehavior).toBe("followUp");
      expect(prompt.mock.calls[1]?.[1]?.streamingBehavior).toBe("followUp");

      session.emitSessionEvent({
        type: "agent_end",
        messages: [],
        willRetry: false,
      });
      (session as { isStreaming: boolean }).isStreaming = false;
      await first;
      await second;

      expect(controller.getState().runStatus).toBe("idle");
      expect(controller.getState().lastError).toBeUndefined();
      expect(errors).toEqual([]);
    } finally {
      disconnect();
      controller.dispose();
      await supervisor.dispose();
    }
  });

  it("emits an immediate prompt rejection once", async () => {
    const error = new Error("prompt failed");
    const session = createLiveSession(async () => {
      throw error;
    });
    sdk.create.mockReturnValue({});
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = createSupervisor({ workspacePath: "/ws" });
    await supervisor.createThread();
    const errors = await subscribeToErrors(supervisor);

    await expect(
      supervisor.sendMessage("t1", { content: "hello" }),
    ).rejects.toBe(error);

    expect(errors).toEqual(["prompt failed"]);
  });

  it("emits a prompt rejection once after a legacy boolean preflight failure", async () => {
    const error = new Error("prompt failed");
    const session = createLiveSession(async (_content, options) => {
      (options?.preflightResult as ((accepted: boolean) => void) | undefined)?.(
        false,
      );
      throw error;
    });
    sdk.create.mockReturnValue({});
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = createSupervisor({ workspacePath: "/ws" });
    await supervisor.createThread();
    const errors = await subscribeToErrors(supervisor);

    await expect(
      supervisor.sendMessage("t1", { content: "hello" }),
    ).rejects.toBe(error);

    expect(errors).toEqual(["prompt failed"]);
  });

  it("still emits a prompt rejection after preflight acceptance", async () => {
    let rejectPrompt!: (error: Error) => void;
    const session = createLiveSession((_content, options) => {
      options?.preflightResult?.("started");
      return new Promise<void>((_resolve, reject) => {
        rejectPrompt = reject;
      });
    });
    sdk.create.mockReturnValue({});
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = createSupervisor({ workspacePath: "/ws" });
    await supervisor.createThread();
    const errors = await subscribeToErrors(supervisor);

    await supervisor.sendMessage("t1", { content: "hello" });
    rejectPrompt(new Error("run failed"));

    await vi.waitFor(() => expect(errors).toEqual(["run failed"]));
  });

  it("accepts the legacy boolean preflight callback", async () => {
    let resolvePrompt!: () => void;
    const session = createLiveSession((_content, options) => {
      (options?.preflightResult as ((accepted: boolean) => void) | undefined)?.(
        true,
      );
      return new Promise<void>((resolve) => {
        resolvePrompt = resolve;
      });
    });
    sdk.create.mockReturnValue({});
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = createSupervisor({ workspacePath: "/ws" });
    await supervisor.createThread();

    await expect(
      supervisor.sendMessage("t1", { content: "hello" }),
    ).resolves.toBeUndefined();
    resolvePrompt();
  });
});
