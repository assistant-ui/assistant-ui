import { beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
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
    extensionRunner: {
      hasHandlers: vi.fn(() => false),
      emit: vi.fn(async () => undefined),
    },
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
  beforeEach(() => {
    sdk.list.mockResolvedValue([SESSION]);
    sdk.listAll.mockResolvedValue([]);
    sdk.open.mockReturnValue(createReadonlySessionManager());
    sdk.unlink.mockRejectedValue(
      Object.assign(new Error("missing session file"), { code: "ENOENT" }),
    );
  });

  it("loads cold thread snapshots from the session file without creating a live AgentSession", async () => {
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });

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
    };
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });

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
      supervisor = new PiThreadSupervisor({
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

  it("opens a cold thread with configured options and its own model runtime", async () => {
    const session = {
      sessionId: "t1",
      sessionFile: SESSION.path,
      state: { pendingToolCalls: new Set<string>() },
      subscribe: vi.fn(() => () => {}),
      bindExtensions: vi.fn(async () => {}),
      setThinkingLevel: vi.fn(),
    };
    sdk.createAgentSession.mockResolvedValue({ session });
    const configureSession = vi.fn(() => ({ tools: [] }));
    const supervisor = new PiThreadSupervisor({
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
      modelRuntime: { getModel: vi.fn(() => model) },
      setModel: vi.fn(async () => {}),
      messages: [],
      getSteeringMessages: vi.fn(() => []),
      getFollowUpMessages: vi.fn(() => []),
      getContextUsage: vi.fn(() => undefined),
    };
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });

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
    };
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = new PiThreadSupervisor({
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
    const supervisor = new PiThreadSupervisor({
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
    const supervisor = new PiThreadSupervisor({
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
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });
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
      const supervisor = new PiThreadSupervisor({ workspacePath: cwd });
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
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });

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
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });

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
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });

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
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });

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
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });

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

  it("only emits a resolution for a dialog the supervisor announced", async () => {
    const session = createLiveSession(async () => {});
    sdk.create.mockReturnValue({});
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });
    await supervisor.createThread();
    const ui = vi.mocked(session.bindExtensions).mock.calls[0]![0].uiContext!;
    const events: string[] = [];
    const unsubscribe = supervisor.subscribe(
      "t1",
      (event) => {
        events.push(event.type);
        if (event.type === "extension_ui_request") {
          void supervisor.respondToHostUiRequest("t1", {
            requestId: event.request.id,
            confirmed: true,
          });
        }
      },
      { includeSnapshot: false },
    );
    try {
      await Promise.resolve();
      await expect(
        ui.confirm("Cancelled", "Run?", { signal: AbortSignal.abort() }),
      ).resolves.toBe(false);
      await expect(ui.confirm("Next", "Run?")).resolves.toBe(true);
      expect(events).toEqual(["extension_ui_request", "extension_ui_resolved"]);
    } finally {
      unsubscribe();
      await supervisor.dispose();
    }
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
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });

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
      getContextUsage: vi.fn(),
      getSteeringMessages: vi.fn(() => []),
      getFollowUpMessages: vi.fn(() => []),
    };
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });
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
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });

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

  it("does not evict a prompt after preflight but before it settles", async () => {
    const dir = await mkdtemp(join(tmpdir(), "pi-evict-prompt-"));
    const sessionFile = join(dir, "thread.jsonl");
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const session = Object.assign(
      createLiveSession((_content, options) => {
        options?.preflightResult?.("started");
        return pending;
      }),
      { sessionFile },
    );
    sdk.create.mockReturnValue({});
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });
    try {
      await writeFile(sessionFile, "");
      await supervisor.createThread();
      await supervisor.sendMessage("t1", { content: "hello" });
      await expect(supervisor.evictThread("t1")).rejects.toThrow(
        "operation in progress",
      );
      expect(session.dispose).not.toHaveBeenCalled();

      finish();
      await pending;
      await vi.waitFor(async () => {
        await expect(supervisor.evictThread("t1")).resolves.toBeUndefined();
      });
      expect(session.dispose).toHaveBeenCalledOnce();
      expect(sdk.unlink).not.toHaveBeenCalled();
    } finally {
      finish();
      await supervisor.dispose();
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("does not evict during a pending model configuration operation", async () => {
    const session = Object.assign(
      createLiveSession(async () => {}),
      {
        setThinkingLevel: vi.fn(),
      },
    );
    sdk.create.mockReturnValue({});
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });
    try {
      await supervisor.createThread();
      const configuring = supervisor.setThinkingLevel("t1", "high");
      await expect(supervisor.evictThread("t1")).rejects.toThrow(
        "operation in progress",
      );
      await configuring;
      expect(session.setThinkingLevel).toHaveBeenCalledWith("high");
      expect(session.dispose).not.toHaveBeenCalled();
    } finally {
      await supervisor.dispose();
    }
  });

  it("does not evict an active run or a session without persisted history", async () => {
    const session = Object.assign(
      createLiveSession(async () => {}),
      {
        isStreaming: true,
        sessionFile: undefined,
      },
    );
    sdk.create.mockReturnValue({});
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });
    try {
      await supervisor.createThread();
      await expect(supervisor.evictThread("t1")).rejects.toThrow(
        "session is in use",
      );
      Object.assign(session, { isStreaming: false });
      await expect(supervisor.evictThread("t1")).rejects.toThrow(
        "no persisted session",
      );
      expect(session.dispose).not.toHaveBeenCalled();
    } finally {
      await supervisor.dispose();
    }
  });

  it("coalesces concurrent evictions and still disposes when shutdown emission rejects", async () => {
    const dir = await mkdtemp(join(tmpdir(), "pi-evict-test-"));
    const sessionFile = join(dir, "t1.jsonl");
    let releaseShutdown!: () => void;
    const shutdownGate = new Promise<void>((resolve) => {
      releaseShutdown = resolve;
    });
    const emit = vi.fn(async () => {
      await shutdownGate;
      throw new Error("runner crashed");
    });
    const session = Object.assign(
      createLiveSession(async () => {}),
      {
        sessionFile,
        extensionRunner: {
          hasHandlers: vi.fn(() => true),
          emit,
        },
      },
    );
    sdk.create.mockReturnValue({});
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });
    try {
      await writeFile(sessionFile, "");
      await supervisor.createThread();
      const first = supervisor.evictThread("t1");
      const waitingRead = supervisor.getThread("t1");
      const second = supervisor.evictThread("t1");
      expect(emit).toHaveBeenCalledOnce();
      expect(emit).toHaveBeenCalledWith({
        type: "session_shutdown",
        reason: "quit",
      });
      expect(session.dispose).not.toHaveBeenCalled();

      releaseShutdown();
      await expect(first).rejects.toThrow("runner crashed");
      await expect(second).rejects.toThrow("runner crashed");
      await expect(waitingRead).resolves.toMatchObject({
        metadata: { id: "t1" },
      });
      expect(session.dispose).toHaveBeenCalledOnce();
    } finally {
      releaseShutdown();
      await supervisor.dispose();
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("waits for an in-flight eviction before deleting or disposing the supervisor", async () => {
    const dir = await mkdtemp(join(tmpdir(), "pi-evict-delete-"));
    const sessionFile = join(dir, "t1.jsonl");
    let releaseShutdown!: () => void;
    const shutdownGate = new Promise<void>((resolve) => {
      releaseShutdown = resolve;
    });
    const session = Object.assign(
      createLiveSession(async () => {}),
      {
        sessionFile,
        extensionRunner: {
          hasHandlers: vi.fn(() => true),
          emit: vi.fn(async () => {
            await shutdownGate;
          }),
        },
      },
    );
    sdk.create.mockReturnValue({});
    sdk.createAgentSession.mockResolvedValue({ session });
    sdk.list.mockResolvedValue([
      {
        ...SESSION,
        path: sessionFile,
      },
    ]);
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });
    try {
      await writeFile(sessionFile, "");
      await supervisor.createThread();
      const evicting = supervisor.evictThread("t1");
      const deleting = supervisor.deleteThread("t1");
      let disposed = false;
      const disposing = supervisor.dispose().then(() => {
        disposed = true;
      });
      await Promise.resolve();
      expect(sdk.unlink).not.toHaveBeenCalled();
      expect(session.dispose).not.toHaveBeenCalled();
      expect(disposed).toBe(false);

      releaseShutdown();
      await Promise.all([evicting, deleting, disposing]);
      expect(session.dispose).toHaveBeenCalledOnce();
      expect(sdk.unlink).toHaveBeenCalledWith(sessionFile);
      expect(disposed).toBe(true);
    } finally {
      releaseShutdown();
      await supervisor.dispose();
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("does not evict while getThread or renameThread is in flight", async () => {
    const dir = await mkdtemp(join(tmpdir(), "pi-evict-read-rename-"));
    const sessionFile = join(dir, "t1.jsonl");
    const session = Object.assign(
      createLiveSession(async () => {}),
      { sessionFile, setSessionName: vi.fn() },
    );
    sdk.create.mockReturnValue({});
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });
    try {
      await writeFile(sessionFile, "");
      await supervisor.createThread();

      const reading = supervisor.getThread("t1");
      await expect(supervisor.evictThread("t1")).rejects.toThrow(
        "operation in progress",
      );
      await reading;

      const renaming = supervisor.renameThread("t1", "Renamed");
      await expect(supervisor.evictThread("t1")).rejects.toThrow(
        "operation in progress",
      );
      await renaming;
      expect(session.setSessionName).toHaveBeenCalledWith("Renamed");

      expect(session.dispose).not.toHaveBeenCalled();
      await expect(supervisor.evictThread("t1")).resolves.toBeUndefined();
      expect(session.dispose).toHaveBeenCalledOnce();
    } finally {
      await supervisor.dispose();
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("deletes a cold thread and forgets its cached catalog info", async () => {
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });
    await supervisor.getThread("t1"); // primes the per-thread catalog cache

    // The session file doesn't exist on disk; delete tolerates the ENOENT.
    await supervisor.deleteThread("t1");

    sdk.list.mockResolvedValue([]);
    await expect(supervisor.getThread("t1")).rejects.toThrow(
      "Unknown Pi thread",
    );
  });

  it("treats deleting a thread that no longer exists as done", async () => {
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });
    sdk.list.mockResolvedValue([]);

    await expect(supervisor.deleteThread("gone")).resolves.toBeUndefined();
  });

  it("returns an empty cleared queue for cold threads without going live", async () => {
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });

    await expect(supervisor.clearQueue("t1")).resolves.toEqual({
      steering: [],
      followUp: [],
    });
    expect(sdk.createAgentSession).not.toHaveBeenCalled();
  });

  it("renames cold threads through SessionManager without opening a live AgentSession", async () => {
    const manager = createReadonlySessionManager();
    sdk.open.mockReturnValue(manager);
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });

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
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });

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
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });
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
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });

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
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });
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
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });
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
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });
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
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });
    await supervisor.createThread();
    const errors = await subscribeToErrors(supervisor);

    await supervisor.sendMessage("t1", { content: "hello" });
    rejectPrompt(new Error("run failed"));
    await Promise.resolve();
    await Promise.resolve();

    expect(errors).toEqual(["run failed"]);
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
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });
    await supervisor.createThread();

    await expect(
      supervisor.sendMessage("t1", { content: "hello" }),
    ).resolves.toBeUndefined();
    resolvePrompt();
  });

  it.each(["delete", "dispose"] as const)(
    "disconnects session events before shutdown on %s",
    async (operation) => {
      const session = createLiveSession(vi.fn(async () => {}));
      session.extensionRunner.hasHandlers = vi.fn(() => true);
      vi.spyOn(session.extensionRunner, "emit").mockImplementation(async () => {
        session.emitSessionEvent({ type: "agent_start" });
        return undefined;
      });
      sdk.create.mockReturnValue({});
      sdk.createAgentSession.mockResolvedValue({ session });
      sdk.unlink.mockResolvedValue(undefined);
      const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });
      await supervisor.createThread();
      const listener = vi.fn();
      const disconnect = supervisor.subscribe("t1", listener);
      await vi.waitFor(() => expect(listener).toHaveBeenCalled());
      const beforeShutdown = listener.mock.calls.length;
      try {
        if (operation === "delete") await supervisor.deleteThread("t1");
        else await supervisor.dispose();
        expect(session.extensionRunner.emit).toHaveBeenCalled();
        expect(listener).toHaveBeenCalledTimes(beforeShutdown);
      } finally {
        disconnect();
        await supervisor.dispose();
      }
    },
  );

  it("still shuts down and disposes a deleted session when unsubscribe throws", async () => {
    const session = createLiveSession(vi.fn(async () => {}));
    session.subscribe = vi.fn(() => () => {
      throw new Error("unsubscribe failed");
    });
    session.extensionRunner.hasHandlers = vi.fn(() => true);
    sdk.create.mockReturnValue({});
    sdk.createAgentSession.mockResolvedValue({ session });
    sdk.unlink.mockResolvedValue(undefined);
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });
    await supervisor.createThread();
    await expect(supervisor.deleteThread("t1")).rejects.toThrow(
      "unsubscribe failed",
    );
    expect(session.extensionRunner.emit).toHaveBeenCalledWith({
      type: "session_shutdown",
      reason: "quit",
    });
    expect(session.dispose).toHaveBeenCalledOnce();
    expect(sdk.unlink).toHaveBeenCalledOnce();
  });

  it("emits session_shutdown before disposing on deleteThread and still disposes and unlinks if shutdown throws", async () => {
    const order: string[] = [];
    const session = createLiveSession(vi.fn(async () => {}));
    const unsubscribe = vi.fn(() => {
      order.push("unsubscribe");
    });
    session.subscribe = vi.fn(() => unsubscribe);
    session.extensionRunner.hasHandlers = vi.fn(() => true);
    session.extensionRunner.emit = vi.fn(async (event) => {
      order.push(`emit:${event.type}`);
      throw new Error("shutdown failed");
    });
    session.dispose = vi.fn(() => {
      order.push("dispose");
    });
    sdk.create.mockReturnValue({});
    sdk.createAgentSession.mockResolvedValue({ session });
    sdk.unlink.mockImplementation(async () => {
      order.push("unlink");
    });

    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });
    await supervisor.createThread();

    await expect(supervisor.deleteThread("t1")).rejects.toThrow(
      "shutdown failed",
    );
    expect(order).toEqual([
      "unsubscribe",
      "emit:session_shutdown",
      "dispose",
      "unlink",
    ]);
  });

  it("waits for a deletion even when shutdown calls dispose synchronously", async () => {
    const session = createLiveSession(vi.fn(async () => {}));
    sdk.create.mockReturnValue({});
    sdk.createAgentSession.mockResolvedValue({ session });
    sdk.unlink.mockResolvedValue(undefined);
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });
    await supervisor.createThread();
    const order: string[] = [];
    let disposing: Promise<void> | undefined;
    session.extensionRunner.hasHandlers = vi.fn(() => true);
    vi.spyOn(session.extensionRunner, "emit").mockImplementation(async () => {
      disposing = supervisor.dispose().then(() => {
        order.push("disposed");
      });
      return undefined;
    });
    sdk.unlink.mockImplementation(async () => {
      order.push("unlinked");
    });

    await supervisor.deleteThread("t1");
    await disposing;
    expect(order).toEqual(["unlinked", "disposed"]);
    expect(session.dispose).toHaveBeenCalledOnce();
  });

  it.each([0, 1, 2])(
    "disposes every live session and awaits pending deletes with %i microtask gaps",
    async (gaps) => {
      const order: string[] = [];
      let releaseDeleteShutdown!: () => void;
      const deleteShutdownGate = new Promise<void>((resolve) => {
        releaseDeleteShutdown = resolve;
      });

      const s1 = createLiveSession(vi.fn(async () => {}));
      (s1 as { sessionId: string }).sessionId = "t1";
      (s1 as { sessionFile: string }).sessionFile =
        "/ws/.pi/agent/sessions/t1.jsonl";
      s1.extensionRunner.hasHandlers = vi.fn(() => true);
      vi.spyOn(s1.extensionRunner, "emit").mockImplementation(async () => {
        order.push("s1:shutdown:start");
        await deleteShutdownGate;
        order.push("s1:shutdown:end");
        return undefined;
      });
      s1.dispose = vi.fn(() => {
        order.push("s1:dispose");
      });

      const s2 = createLiveSession(vi.fn(async () => {}));
      (s2 as { sessionId: string }).sessionId = "t2";
      (s2 as { sessionFile: string }).sessionFile =
        "/ws/.pi/agent/sessions/t2.jsonl";
      s2.extensionRunner.hasHandlers = vi.fn(() => true);
      s2.extensionRunner.emit = vi.fn(async () => {
        order.push("s2:shutdown");
        throw new Error("s2 shutdown boom");
      });
      s2.dispose = vi.fn(() => {
        order.push("s2:dispose");
      });

      const s3 = createLiveSession(vi.fn(async () => {}));
      (s3 as { sessionId: string }).sessionId = "t3";
      (s3 as { sessionFile: string }).sessionFile =
        "/ws/.pi/agent/sessions/t3.jsonl";
      s3.extensionRunner.hasHandlers = vi.fn(() => true);
      vi.spyOn(s3.extensionRunner, "emit").mockImplementation(async () => {
        order.push("s3:shutdown");
        return undefined;
      });
      s3.dispose = vi.fn(() => {
        order.push("s3:dispose");
      });

      sdk.create.mockReturnValue({});
      sdk.createAgentSession
        .mockResolvedValueOnce({ session: s1 })
        .mockResolvedValueOnce({ session: s2 })
        .mockResolvedValueOnce({ session: s3 });
      sdk.unlink.mockResolvedValue(undefined);

      const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });
      await supervisor.createThread();
      await supervisor.createThread();
      await supervisor.createThread();

      const deleting = supervisor.deleteThread("t1");

      for (let i = 0; i < gaps; i++) await Promise.resolve();
      let disposed = false;
      const disposing = supervisor.dispose().then(() => {
        disposed = true;
      });
      let disposedAgain = false;
      const disposingAgain = supervisor.dispose().then(() => {
        disposedAgain = true;
      });
      await vi.waitFor(() => {
        expect(s2.dispose).toHaveBeenCalledTimes(1);
        expect(s3.dispose).toHaveBeenCalledTimes(1);
      });
      expect(disposed).toBe(false);
      expect(disposedAgain).toBe(false);
      expect(sdk.unlink).not.toHaveBeenCalled();

      releaseDeleteShutdown();
      await Promise.all([deleting, disposing, disposingAgain]);
      expect(disposed).toBe(true);
      expect(s1.dispose).toHaveBeenCalledTimes(1);
      expect(order).toContain("s2:shutdown");
      expect(order).toContain("s3:shutdown");
    },
  );
});
