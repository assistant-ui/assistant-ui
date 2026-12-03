import { beforeEach, describe, expect, it, vi } from "vitest";
import type * as PiSdk from "@earendil-works/pi-coding-agent";
import type {
  AgentSession,
  SessionInfo,
} from "@earendil-works/pi-coding-agent";
import { createPiHttpClient } from "../client/httpClient";
import { PiThreadController } from "../runtime/ThreadController";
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
  name: "Extension error fixture",
  created: new Date("2026-06-01T00:00:00.000Z"),
  modified: new Date("2026-06-02T00:00:00.000Z"),
  messageCount: 0,
  firstMessage: "",
  allMessagesText: "",
};

type SessionEvent = Parameters<Parameters<AgentSession["subscribe"]>[0]>[0];

/** A fake live session whose run is driven manually by the test. */
const createStreamableSession = () => {
  const listeners = new Set<(event: SessionEvent) => void>();
  let onErrorListener: ((error: PiSdk.ExtensionError) => void) | undefined;
  const session = {
    sessionId: "t1",
    sessionFile: SESSION.path,
    state: {
      pendingToolCalls: new Set<string>(),
      errorMessage: undefined as string | undefined,
    },
    messages: [],
    sessionName: undefined,
    model: undefined,
    thinkingLevel: "off",
    isStreaming: false,
    isCompacting: false,
    isRetrying: false,
    retryAttempt: 0,
    bindExtensions: vi.fn(
      async (options?: { onError?: (error: PiSdk.ExtensionError) => void }) => {
        onErrorListener = options?.onError;
      },
    ),
    subscribe: vi.fn((listener: (event: SessionEvent) => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }),
    prompt: vi.fn(
      async (
        _content?: unknown,
        _options?: { streamingBehavior?: string },
      ) => {},
    ),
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
  return session as unknown as AgentSession & typeof session;
};

const EXTENSION_ERROR: PiSdk.ExtensionError = {
  extensionPath: "/ws/extensions/noisy.ts",
  event: "provider_stream_event",
  error: "extension boom",
  stack: "Error: extension boom\n    at noisy.ts:1:1",
};

describe("PiThreadSupervisor extension error regression", () => {
  beforeEach(() => {
    sdk.list.mockResolvedValue([SESSION]);
    sdk.listAll.mockResolvedValue([]);
    sdk.open.mockReturnValue({
      appendSessionInfo: vi.fn(),
      buildSessionContext: vi.fn(() => ({
        messages: [],
        thinkingLevel: "off",
        model: undefined,
      })),
      getBranch: vi.fn(() => []),
    });
    sdk.unlink.mockRejectedValue(
      Object.assign(new Error("missing session file"), { code: "ENOENT" }),
    );
  });

  const wireController = (
    supervisor: PiThreadSupervisor,
    onMessage?: (input: unknown) => void,
  ) => {
    const httpClient = createPiHttpClient({
      baseUrl: "http://localhost/api/pi",
      fetchImpl: async (request, init) => {
        const pathname = new URL(String(request)).pathname;
        if (pathname.endsWith("/messages")) {
          const body = JSON.parse(String(init?.body));
          onMessage?.(body);
          await supervisor.sendMessage("t1", body.input as never);
          return new Response(null, { status: 204 });
        }
        return new Response(null, { status: 404 });
      },
    });
    return new PiThreadController(
      {
        ...httpClient,
        subscribe: (threadId, listener, options) =>
          supervisor.subscribe(threadId, listener, options),
      },
      "t1",
    );
  };

  const sendMessage = (controller: PiThreadController) =>
    controller.sendMessage({
      parentId: null,
      sourceId: null,
      runConfig: {},
      role: "user",
      content: [{ type: "text", text: "hello" }],
      attachments: [],
      metadata: { custom: {} },
      createdAt: new Date(),
    });

  it("keeps the run active when a recoverable extension-handler error arrives mid-stream, preserving the full diagnostic", async () => {
    const session = createStreamableSession();
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });

    const events: { type: string }[] = [];
    supervisor.subscribe(
      "t1",
      (event) => events.push(event as { type: string }),
      { includeSnapshot: false },
    );

    let midStreamRunStatus: string | undefined;
    let diagnosticInEvent: PiSdk.ExtensionError | undefined;
    let sawFatalErrorEvent = false;

    session.prompt.mockImplementation(async () => {
      session.isStreaming = true;
      session.emitSessionEvent({ type: "agent_start" });
      // Recoverable diagnostic: the SDK continues the stream after this.
      session.failExtension(EXTENSION_ERROR);
      // The run is still active — check the state the controller exposes.
      midStreamRunStatus = (
        session as never as { __controller?: PiThreadController }
      ).__controller?.getState().runStatus;
      // The stream keeps delivering events after the diagnostic.
      session.emitSessionEvent({
        type: "agent_end",
        messages: [],
        willRetry: false,
      });
      session.isStreaming = false;
    });

    const controller = wireController(supervisor, () => {});
    (session as unknown as { __controller: PiThreadController }).__controller =
      controller;

    const eventListener = (event: { type: string }) => {
      if (event.type === "extension_error") {
        diagnosticInEvent = (
          event as unknown as { diagnostic: PiSdk.ExtensionError }
        ).diagnostic;
      }
      if (event.type === "error") {
        sawFatalErrorEvent = true;
      }
    };
    supervisor.subscribe("t1", eventListener as never, {
      includeSnapshot: false,
    });

    await sendMessage(controller);

    expect(diagnosticInEvent).toEqual(EXTENSION_ERROR);
    expect(sawFatalErrorEvent).toBe(false);
    expect(midStreamRunStatus).toBe("running");
    expect(controller.getState().runStatus).toBe("idle");
    expect(controller.getState().lastError).toBeUndefined();
  });

  it("keeps followUp streamingBehavior on a mid-stream send sent while the run is active", async () => {
    const session = createStreamableSession();
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });

    const capturedInputs: { streamingBehavior?: string }[] = [];
    // Real SDK behavior: prompt() resolves immediately while the run keeps
    // streaming via events; a prompt during an active run is queued (no-op).
    session.prompt.mockImplementation(async () => {
      if (session.isStreaming) return;
      session.isStreaming = true;
      session.emitSessionEvent({ type: "agent_start" });
      session.failExtension(EXTENSION_ERROR);
    });

    const controller = wireController(supervisor, (body) => {
      const input = (body as { input: { streamingBehavior?: string } }).input;
      capturedInputs.push(input);
    });

    const first = sendMessage(controller);
    await vi.waitFor(() => {
      expect(session.prompt).toHaveBeenCalledTimes(1);
    });

    // The diagnostic fired but the run is still active.
    expect(controller.getState().runStatus).toBe("running");

    const second = sendMessage(controller);
    await vi.waitFor(() => {
      expect(capturedInputs.length).toBe(2);
    });

    const input = capturedInputs.at(-1);
    expect(input?.streamingBehavior).toBe("followUp");
    const lastPromptOptions = session.prompt.mock.calls.at(-1)?.[1];
    expect(lastPromptOptions?.streamingBehavior).toBe("followUp");

    // The run settles through its own terminal stream events.
    session.emitSessionEvent({
      type: "agent_end",
      messages: [],
      willRetry: false,
    });
    session.isStreaming = false;
    await first;
    await second;
    await vi.waitFor(() => {
      expect(controller.getState().runStatus).toBe("idle");
    });
  });

  it("still marks the run failed on a genuine provider/terminal error", async () => {
    const session = createStreamableSession();
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });

    const controller = wireController(supervisor);

    session.prompt.mockImplementation(async () => {
      session.isStreaming = true;
      session.emitSessionEvent({ type: "agent_start" });
      // Genuine provider failure surfaces as the settled session error.
      session.state.errorMessage = "provider boom";
      session.emitSessionEvent({
        type: "agent_end",
        messages: [],
        willRetry: false,
      });
      session.isStreaming = false;
    });

    await sendMessage(controller);

    expect(controller.getState().runStatus).toBe("failed");
    expect(controller.getState().lastError).toBe("provider boom");
  });

  it("replays bind-time extension diagnostics to late subscribers", async () => {
    const session = createStreamableSession();
    // The SDK runs session_start handlers inside bindExtensions; a handler
    // that throws reaches onError before the record is registered, when no
    // subscriber can hold a listener. The diagnostic must be retained and
    // replayed to every subscriber that attaches afterwards.
    session.bindExtensions.mockImplementation(
      async (options?: { onError?: (error: PiSdk.ExtensionError) => void }) => {
        options?.onError?.(EXTENSION_ERROR);
      },
    );
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });

    const diagnostics: PiSdk.ExtensionError[] = [];
    const fatalErrors: unknown[] = [];
    supervisor.subscribe(
      "t1",
      (event) => {
        const e = event as {
          type: string;
          diagnostic?: unknown;
          error?: string;
        };
        if (e.type === "extension_error")
          diagnostics.push(e.diagnostic as PiSdk.ExtensionError);
        if (e.type === "error") fatalErrors.push(e.error);
      },
      { includeSnapshot: false },
    );

    await vi.waitFor(() => {
      expect(diagnostics).toHaveLength(1);
    });
    expect(diagnostics[0]).toEqual(EXTENSION_ERROR);
    expect(fatalErrors).toEqual([]);

    // A second subscriber receives the replay too (snapshots carry no event
    // history, so the replay is per-subscriber after its snapshot).
    const secondDiagnostics: PiSdk.ExtensionError[] = [];
    supervisor.subscribe(
      "t1",
      (event) => {
        const e = event as { type: string; diagnostic?: unknown };
        if (e.type === "extension_error")
          secondDiagnostics.push(e.diagnostic as PiSdk.ExtensionError);
      },
      { includeSnapshot: false },
    );
    await vi.waitFor(() => {
      expect(secondDiagnostics).toHaveLength(1);
    });
    expect(secondDiagnostics[0]).toEqual(EXTENSION_ERROR);
    expect(diagnostics).toHaveLength(1);
  });

  it("stops replaying bind-time diagnostics after the run boundary", async () => {
    const session = createStreamableSession();
    let bindOnError: ((error: PiSdk.ExtensionError) => void) | undefined;
    session.bindExtensions.mockImplementation(
      async (options?: { onError?: (error: PiSdk.ExtensionError) => void }) => {
        bindOnError = options?.onError;
        options?.onError?.(EXTENSION_ERROR);
      },
    );
    sdk.createAgentSession.mockResolvedValue({ session });
    const supervisor = new PiThreadSupervisor({ workspacePath: "/ws" });

    const preRunDiagnostics: unknown[] = [];
    supervisor.subscribe(
      "t1",
      (event) => {
        const e = event as { type: string; diagnostic?: unknown };
        if (e.type === "extension_error") preRunDiagnostics.push(e.diagnostic);
      },
      { includeSnapshot: false },
    );
    await vi.waitFor(() => {
      expect(preRunDiagnostics).toHaveLength(1);
    });

    // A run begins: the reducer clears run-scoped diagnostics at this boundary,
    // so the supervisor's replay buffer must end here as well.
    session.emitSessionEvent({ type: "agent_start" });
    // A live diagnostic mid-run: registered record means no buffering — it is
    // delivered to attached listeners through the ordinary emit path only.
    bindOnError?.({
      ...EXTENSION_ERROR,
      error: "mid-run boom",
    });
    expect(preRunDiagnostics).toHaveLength(2);

    // A subscriber attaching after the run boundary receives no resurrected
    // setup diagnostic and no duplicate of the live one. The snapshot handshake
    // proves the subscribe callback ran; the replay loop — if any — executes in
    // the same synchronous block right after it, so the absence check is final.
    const postRunDiagnostics: unknown[] = [];
    const postRunEventTypes: string[] = [];
    supervisor.subscribe(
      "t1",
      (event) => {
        const e = event as { type: string; diagnostic?: unknown };
        postRunEventTypes.push(e.type);
        if (e.type === "extension_error") postRunDiagnostics.push(e.diagnostic);
      },
      { includeSnapshot: true },
    );
    await vi.waitFor(() => {
      expect(postRunEventTypes).toContain("snapshot");
    });
    expect(postRunDiagnostics).toEqual([]);
  });
});
