import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  AcpClient,
  AcpError,
  autoAllowPermissionHandler,
  cancelPermissionHandler,
} from "./AcpClient";
import type { AcpMcpServer, AcpSessionUpdate } from "./types";

type JsonRpcFrame = {
  jsonrpc: "2.0";
  id?: number | string;
  method?: string;
  params?: unknown;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
};

class MockWebSocket {
  static instances: MockWebSocket[] = [];

  readonly url: string;
  onopen: ((event?: unknown) => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: ((event?: { code?: number; reason?: string }) => void) | null = null;
  onerror: ((event?: unknown) => void) | null = null;

  sent: JsonRpcFrame[] = [];
  closed = false;
  failSends = 0;

  constructor(url: string) {
    this.url = url;
    MockWebSocket.instances.push(this);
  }

  send(data: string) {
    if (this.failSends > 0) {
      this.failSends -= 1;
      throw new Error("send failed");
    }
    this.sent.push(JSON.parse(data) as JsonRpcFrame);
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.onclose?.({});
  }

  open() {
    this.onopen?.({});
  }

  receive(frame: JsonRpcFrame) {
    this.onmessage?.({ data: JSON.stringify(frame) });
  }
}

async function until<T>(fn: () => T | undefined, ms = 2000): Promise<T> {
  const start = Date.now();
  for (;;) {
    const value = fn();
    if (value !== undefined) return value;
    if (Date.now() - start > ms) throw new Error("timed out waiting");
    await new Promise((r) => setTimeout(r, 5));
  }
}

const lastWs = () => MockWebSocket.instances.at(-1)!;

const mockClient = (
  options?: Partial<ConstructorParameters<typeof AcpClient>[0]>,
) =>
  new AcpClient({
    url: "ws://agent.test/",
    cwd: "/workspace",
    webSocketFactory: (url) => new MockWebSocket(url),
    ...options,
  });

async function completeHandshake(
  ws: MockWebSocket,
  agentCapabilities: Record<string, unknown> = { loadSession: true },
): Promise<void> {
  ws.open();
  const init = await until(() =>
    ws.sent.find((f) => f.method === "initialize"),
  );
  ws.receive({
    jsonrpc: "2.0",
    id: init.id!,
    result: {
      protocolVersion: 1,
      agentCapabilities,
      agentInfo: { name: "menu-agent", version: "0.1.0" },
    },
  });
}

async function connectClient(client: AcpClient): Promise<void> {
  const pending = client.connect();
  const ws = await until(() =>
    MockWebSocket.instances.at(-1)?.onopen ? lastWs() : undefined,
  );
  await completeHandshake(ws);
  await pending;
}

async function withSession(client: AcpClient): Promise<MockWebSocket> {
  const sessionPromise = client.ensureSession();
  await connectClient(client);
  const ws = lastWs();
  const newSession = await until(() =>
    ws.sent.find((f) => f.method === "session/new"),
  );
  ws.receive({
    jsonrpc: "2.0",
    id: newSession.id!,
    result: { sessionId: "s1" },
  });
  await sessionPromise;
  return ws;
}

const permissionRequest = (id: number): JsonRpcFrame => ({
  jsonrpc: "2.0",
  id,
  method: "session/request_permission",
  params: {
    sessionId: "s1",
    toolCall: { toolCallId: "t1", title: "write_file" },
    options: [
      { optionId: "reject-1", name: "Reject", kind: "reject_once" },
      { optionId: "allow-1", name: "Allow", kind: "allow_once" },
    ],
  },
});

beforeEach(() => {
  MockWebSocket.instances = [];
});

describe("AcpClient", () => {
  it("runs the initialize handshake over the WebSocket", async () => {
    const client = mockClient();
    const pending = client.connect();
    expect(client.connectionState).toBe("connecting");

    const ws = lastWs();
    expect(ws.url).toBe("ws://agent.test/");
    ws.open();

    const init = await until(() =>
      ws.sent.find((f) => f.method === "initialize"),
    );
    expect(init.params).toMatchObject({
      protocolVersion: 1,
      clientCapabilities: {},
      clientInfo: { name: "@assistant-ui/acp", version: "0.0.0" },
    });

    ws.receive({
      jsonrpc: "2.0",
      id: init.id!,
      result: { protocolVersion: 1, agentInfo: { name: "crow", version: "1" } },
    });

    const result = await pending;
    expect(result.agentInfo?.name).toBe("crow");
    expect(client.connectionState).toBe("connected");
    expect(client.agentInfo?.name).toBe("crow");
    expect(ws.sent.some((f) => f.method === "notifications/initialized")).toBe(
      false,
    );
  });

  it("leaves prompts without a deadline while timing out unanswered session creation", async () => {
    const client = mockClient({ requestTimeoutMs: 20 });
    const ws = await withSession(client);
    const prompted = client.prompt([{ type: "text", text: "hi" }]);
    const prompt = await until(() =>
      ws.sent.find((f) => f.method === "session/prompt"),
    );

    await new Promise((resolve) => setTimeout(resolve, 60));
    ws.receive({
      jsonrpc: "2.0",
      id: prompt.id!,
      result: { stopReason: "end_turn" },
    });
    await expect(prompted).resolves.toBe("end_turn");

    const unanswered = mockClient({ requestTimeoutMs: 20 });
    const pending = unanswered.ensureSession();
    await connectClient(unanswered);
    await until(() => lastWs().sent.find((f) => f.method === "session/new"));
    await expect(pending).rejects.toThrow("timed out");
  });

  it("rejects an unsupported protocol version and closes the socket", async () => {
    const client = mockClient();
    const pending = client.connect();
    const ws = lastWs();
    ws.open();
    const init = await until(() =>
      ws.sent.find((f) => f.method === "initialize"),
    );
    ws.receive({
      jsonrpc: "2.0",
      id: init.id!,
      result: { protocolVersion: 2 },
    });

    await expect(pending).rejects.toThrow("2");
    expect(ws.closed).toBe(true);
    expect(client.connectionState).toBe("disconnected");
  });

  it("rejects connect when the socket errors before handshake", async () => {
    const client = mockClient();
    const pending = client.connect();
    lastWs().onerror?.({});
    await expect(pending).rejects.toThrow(
      "connection to ws://agent.test/ failed",
    );
    expect(client.connectionState).toBe("disconnected");
  });

  it("creates one session and reuses it", async () => {
    const client = mockClient({ cwd: "/srv/app" });
    const first = client.ensureSession();
    const second = client.ensureSession();
    const ws = await withSession(client);

    expect(await first).toBe("s1");
    expect(await second).toBe("s1");
    expect(ws.sent.filter((f) => f.method === "session/new")).toHaveLength(1);
    expect(ws.sent.find((f) => f.method === "session/new")?.params).toEqual({
      cwd: "/srv/app",
      mcpServers: [],
    });
  });

  it("checks MCP transport capabilities before creating a session", async () => {
    const server = {
      type: "http" as const,
      name: "docs",
      url: "https://docs.test/mcp",
      headers: [],
    };
    const unsupported = mockClient({ mcpServers: [server] });
    const rejected = expect(unsupported.ensureSession()).rejects.toThrow(
      "docs",
    );
    await connectClient(unsupported);
    await rejected;
    expect(lastWs().sent.some((f) => f.method === "session/new")).toBe(false);

    const supported = mockClient({ mcpServers: [server] });
    const supportedSession = supported.ensureSession();
    const supportedWs = lastWs();
    await completeHandshake(supportedWs, { mcpCapabilities: { http: true } });
    const httpNew = await until(() =>
      supportedWs.sent.find((f) => f.method === "session/new"),
    );
    expect(httpNew.params).toEqual({
      cwd: "/workspace",
      mcpServers: [server],
    });
    supportedWs.receive({
      jsonrpc: "2.0",
      id: httpNew.id!,
      result: { sessionId: "http-session" },
    });
    await expect(supportedSession).resolves.toBe("http-session");

    const stdioServer = { name: "local", command: "srv", args: [], env: [] };
    const stdio = mockClient({ mcpServers: [stdioServer] });
    const stdioSession = stdio.ensureSession();
    await connectClient(stdio);
    const stdioWs = lastWs();
    const stdioNew = await until(() =>
      stdioWs.sent.find((f) => f.method === "session/new"),
    );
    expect(stdioNew.params).toEqual({
      cwd: "/workspace",
      mcpServers: [stdioServer],
    });
    stdioWs.receive({
      jsonrpc: "2.0",
      id: stdioNew.id!,
      result: { sessionId: "stdio-session" },
    });
    await expect(stdioSession).resolves.toBe("stdio-session");
  });

  it("keeps the modes and config options session/new reports", async () => {
    const client = mockClient();
    const pending = client.ensureSession();
    await connectClient(client);
    const ws = lastWs();
    const newSession = await until(() =>
      ws.sent.find((f) => f.method === "session/new"),
    );
    expect(client.modes).toBeUndefined();
    expect(client.configOptions).toBeUndefined();

    ws.receive({
      jsonrpc: "2.0",
      id: newSession.id!,
      result: {
        sessionId: "s1",
        modes: {
          currentModeId: "code",
          availableModes: [{ id: "code", name: "Code" }],
        },
        configOptions: [
          {
            type: "boolean",
            currentValue: true,
            id: "verbose",
            name: "Verbose",
          },
        ],
      },
    });

    await expect(pending).resolves.toBe("s1");
    expect(client.modes).toEqual({
      currentModeId: "code",
      availableModes: [{ id: "code", name: "Code" }],
    });
    expect(client.configOptions).toEqual([
      { type: "boolean", currentValue: true, id: "verbose", name: "Verbose" },
    ]);

    ws.close();
    expect(client.modes).toBeUndefined();
    expect(client.configOptions).toBeUndefined();
  });

  it("sends prompts and dispatches session/update notifications", async () => {
    const client = mockClient();
    const promptPromise = client.prompt([{ type: "text", text: "hi" }]);
    const ws = await withSession(client);

    const prompt = await until(() =>
      ws.sent.find((f) => f.method === "session/prompt"),
    );
    expect(prompt.params).toEqual({
      sessionId: "s1",
      prompt: [{ type: "text", text: "hi" }],
    });

    const updates: Array<{ sessionId: string; update: AcpSessionUpdate }> = [];
    client.subscribeSessionUpdate((sessionId, update) =>
      updates.push({ sessionId, update }),
    );
    ws.receive({
      jsonrpc: "2.0",
      method: "session/update",
      params: {
        sessionId: "s1",
        update: {
          sessionUpdate: "agent_message_chunk",
          content: { type: "text", text: "Hello!" },
        },
      },
    });
    expect(updates).toHaveLength(1);
    expect(updates[0]!.sessionId).toBe("s1");

    ws.receive({
      jsonrpc: "2.0",
      id: prompt.id!,
      result: { stopReason: "end_turn" },
    });
    expect(await promptPromise).toBe("end_turn");
  });

  it("notifies every session update listener until it unsubscribes", async () => {
    const client = mockClient();
    const ws = await withSession(client);
    const first: string[] = [];
    const second: string[] = [];
    const unsubscribe = client.subscribeSessionUpdate((_id, update) =>
      first.push(update.sessionUpdate),
    );
    client.subscribeSessionUpdate((_id, update) =>
      second.push(update.sessionUpdate),
    );

    const title = (value: string) => ({
      jsonrpc: "2.0" as const,
      method: "session/update",
      params: {
        sessionId: "s1",
        update: { sessionUpdate: "session_info_update", title: value },
      },
    });
    ws.receive(title("one"));
    expect(first).toEqual(["session_info_update"]);
    expect(second).toEqual(["session_info_update"]);

    unsubscribe();
    ws.receive(title("two"));
    expect(first).toHaveLength(1);
    expect(second).toHaveLength(2);
  });

  it("surfaces JSON-RPC errors as AcpError", async () => {
    const client = mockClient();
    const promptPromise = client.prompt([{ type: "text", text: "hi" }]);
    const ws = await withSession(client);
    const prompt = await until(() =>
      ws.sent.find((f) => f.method === "session/prompt"),
    );
    ws.receive({
      jsonrpc: "2.0",
      id: prompt.id!,
      error: { code: -32000, message: "model exploded" },
    });
    await expect(promptPromise).rejects.toBeInstanceOf(AcpError);
    await expect(promptPromise).rejects.toThrow("model exploded");
  });

  it("refuses permission requests unless the caller opts in", async () => {
    const client = mockClient();
    const ws = await withSession(client);

    ws.receive(permissionRequest(77));

    const response = await until(() => ws.sent.find((f) => f.id === 77));
    expect(response.result).toEqual({ outcome: { outcome: "cancelled" } });
  });

  it("routes permission requests through the configured handler", async () => {
    const client = mockClient({
      permissionHandler: autoAllowPermissionHandler,
    });
    const ws = await withSession(client);

    ws.receive(permissionRequest(78));

    const response = await until(() => ws.sent.find((f) => f.id === 78));
    expect(response.result).toEqual({
      outcome: { outcome: "selected", optionId: "allow-1" },
    });
  });

  it("answers through the latest registered handler until it unregisters", async () => {
    const client = mockClient();
    const unregisterFirst = client.registerPermissionHandler(
      autoAllowPermissionHandler,
    );
    const unregisterSecond = client.registerPermissionHandler(
      cancelPermissionHandler,
    );
    const ws = await withSession(client);

    ws.receive(permissionRequest(90));
    const latest = await until(() => ws.sent.find((f) => f.id === 90));
    expect(latest.result).toEqual({ outcome: { outcome: "cancelled" } });

    unregisterSecond();
    ws.receive(permissionRequest(91));
    const earlier = await until(() => ws.sent.find((f) => f.id === 91));
    expect(earlier.result).toEqual({
      outcome: { outcome: "selected", optionId: "allow-1" },
    });

    unregisterFirst();
    ws.receive(permissionRequest(92));
    const none = await until(() => ws.sent.find((f) => f.id === 92));
    expect(none.result).toEqual({ outcome: { outcome: "cancelled" } });
  });

  it("keeps the configured handler ahead of registered ones", async () => {
    const client = mockClient({
      permissionHandler: autoAllowPermissionHandler,
    });
    client.registerPermissionHandler(cancelPermissionHandler);
    const ws = await withSession(client);

    ws.receive(permissionRequest(93));
    const response = await until(() => ws.sent.find((f) => f.id === 93));
    expect(response.result).toEqual({
      outcome: { outcome: "selected", optionId: "allow-1" },
    });
  });

  it("replies cancelled when the permission handler throws synchronously", async () => {
    const client = mockClient({
      permissionHandler: () => {
        throw new Error("handler exploded");
      },
    });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const ws = await withSession(client);

    ws.receive(permissionRequest(79));

    const response = await until(() => ws.sent.find((f) => f.id === 79));
    expect(response.result).toEqual({ outcome: { outcome: "cancelled" } });
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it("replies cancelled to outstanding permission requests on cancel", async () => {
    const client = mockClient({
      permissionHandler: () => new Promise(() => {}),
    });
    const ws = await withSession(client);
    ws.receive(permissionRequest(80));
    await new Promise((r) => setTimeout(r, 0));

    await client.cancel();

    const response = await until(() => ws.sent.find((f) => f.id === 80));
    expect(response.result).toEqual({ outcome: { outcome: "cancelled" } });
    expect(ws.sent.find((f) => f.method === "session/cancel")?.params).toEqual({
      sessionId: "s1",
    });
  });

  it("rejects unsupported server requests", async () => {
    const client = mockClient();
    await connectClient(client);
    const ws = lastWs();

    ws.receive({
      jsonrpc: "2.0",
      id: 81,
      method: "terminal/create",
      params: {},
    });

    const response = await until(() => ws.sent.find((f) => f.id === 81));
    expect(response.error?.code).toBe(-32601);
  });

  it("sends session/cancel as a notification and clears the session on close", async () => {
    const client = mockClient();
    const ws = await withSession(client);

    await client.cancel();
    const cancel = await until(() =>
      ws.sent.find((f) => f.method === "session/cancel"),
    );
    expect(cancel.params).toEqual({ sessionId: "s1" });
    expect(cancel.id).toBeUndefined();

    const states: string[] = [];
    client.subscribeConnectionChange((state) => states.push(state));
    ws.onclose?.({});
    expect(client.connectionState).toBe("disconnected");
    expect(client.sessionId).toBeUndefined();
    expect(states).toEqual(["disconnected"]);
  });

  it("sends session/cancel once per turn", async () => {
    const client = mockClient();
    const ws = await withSession(client);
    const cancels = () => ws.sent.filter((f) => f.method === "session/cancel");
    const prompts = () => ws.sent.filter((f) => f.method === "session/prompt");
    const answer = (index: number) => {
      const frame = prompts()[index]!;
      ws.receive({
        jsonrpc: "2.0",
        id: frame.id!,
        result: { stopReason: "cancelled" },
      });
    };

    const first = client.prompt([{ type: "text", text: "hi" }]);
    await until(() => (prompts().length > 0 ? true : undefined));
    await client.cancel();
    await client.cancel();
    expect(cancels()).toHaveLength(1);
    answer(0);
    await expect(first).resolves.toBe("cancelled");

    const second = client.prompt([{ type: "text", text: "again" }]);
    await until(() => (prompts().length > 1 ? true : undefined));
    await client.cancel();
    expect(cancels()).toHaveLength(2);
    answer(1);
    await expect(second).resolves.toBe("cancelled");
  });

  it("retries session/cancel when the transport throws", async () => {
    const client = mockClient();
    const ws = await withSession(client);
    const cancels = () => ws.sent.filter((f) => f.method === "session/cancel");
    ws.failSends = 1;

    await expect(client.cancel()).rejects.toThrow("send failed");
    expect(cancels()).toHaveLength(0);

    await client.cancel();
    expect(cancels()).toHaveLength(1);
  });

  it("reloads a lost session on reconnect instead of starting a new one", async () => {
    const client = mockClient();
    const ws = await withSession(client);
    expect(client.sessionId).toBe("s1");

    ws.close();
    expect(client.sessionId).toBeUndefined();

    const reloaded = client.ensureSession();
    const next = lastWs();
    expect(next).not.toBe(ws);
    await completeHandshake(next);

    const load = await until(() =>
      next.sent.find((f) => f.method === "session/load"),
    );
    expect(load.params).toEqual({
      sessionId: "s1",
      cwd: "/workspace",
      mcpServers: [],
    });
    next.receive({ jsonrpc: "2.0", id: load.id!, result: {} });

    await expect(reloaded).resolves.toBe("s1");
    expect(client.sessionId).toBe("s1");
    expect(next.sent.some((f) => f.method === "session/new")).toBe(false);
  });

  it.each([[null], [42], [[]]] as const)(
    "rejects a malformed session/load result %j and retries the lost session",
    async (result) => {
      const client = mockClient();
      const ws = await withSession(client);
      ws.close();
      const pending = client.ensureSession();
      const next = lastWs();
      await completeHandshake(next);
      const loads = () => next.sent.filter((f) => f.method === "session/load");
      const first = await until(() => loads()[0]);
      next.receive({ jsonrpc: "2.0", id: first.id!, result });
      await expect(pending).rejects.toThrow(/malformed session\/load/i);
      expect(client.sessionId).toBeUndefined();
      const retry = client.ensureSession();
      const second = await until(() => loads()[1]);
      expect(second.params).toMatchObject({ sessionId: "s1" });
      next.receive({ jsonrpc: "2.0", id: second.id!, result: {} });
      await expect(retry).resolves.toBe("s1");
    },
  );

  it("reuses and cancels a session whose id is the empty string", async () => {
    const client = mockClient();
    const pending = client.ensureSession();
    await connectClient(client);
    const ws = lastWs();
    const req = await until(() =>
      ws.sent.find((f) => f.method === "session/new"),
    );
    ws.receive({ jsonrpc: "2.0", id: req.id!, result: { sessionId: "" } });
    await expect(pending).resolves.toBe("");
    await client.cancel();
    expect(ws.sent.at(-1)).toMatchObject({
      method: "session/cancel",
      params: { sessionId: "" },
    });
    await expect(client.ensureSession()).resolves.toBe("");
  });

  it("keeps the modes and config options a session/load response reports", async () => {
    const client = mockClient();
    const ws = await withSession(client);
    expect(client.modes).toBeUndefined();

    ws.close();
    const reloaded = client.ensureSession();
    const next = lastWs();
    await completeHandshake(next);
    const load = await until(() =>
      next.sent.find((f) => f.method === "session/load"),
    );
    next.receive({
      jsonrpc: "2.0",
      id: load.id!,
      result: {
        modes: { currentModeId: "plan", availableModes: [] },
        configOptions: [],
      },
    });

    await expect(reloaded).resolves.toBe("s1");
    expect(client.modes).toEqual({ currentModeId: "plan", availableModes: [] });
    expect(client.configOptions).toEqual([]);
  });

  it("drops the session/load replay instead of streaming it into the thread", async () => {
    const client = mockClient();
    const ws = await withSession(client);
    const updates: AcpSessionUpdate[] = [];
    client.subscribeSessionUpdate((_sessionId, update) => {
      updates.push(update);
    });

    ws.close();
    const reloaded = client.ensureSession();
    const next = lastWs();
    await completeHandshake(next);
    const load = await until(() =>
      next.sent.find((f) => f.method === "session/load"),
    );

    const replay = (update: AcpSessionUpdate) =>
      next.receive({
        jsonrpc: "2.0",
        method: "session/update",
        params: { sessionId: "s1", update },
      });
    replay({
      sessionUpdate: "user_message_chunk",
      content: { type: "text", text: "earlier question" },
    });
    replay({
      sessionUpdate: "tool_call",
      toolCallId: "t1",
      title: "read_file",
      kind: "read",
      status: "completed",
    });
    replay({
      sessionUpdate: "agent_message_chunk",
      content: { type: "text", text: "earlier answer" },
    });
    expect(updates).toHaveLength(0);

    next.receive({ jsonrpc: "2.0", id: load.id!, result: {} });
    await expect(reloaded).resolves.toBe("s1");

    const fresh: AcpSessionUpdate = {
      sessionUpdate: "agent_message_chunk",
      content: { type: "text", text: "new answer" },
    };
    replay(fresh);
    expect(updates).toEqual([fresh]);
  });

  it("keeps a timed-out session/load from streaming its late replay", async () => {
    const client = mockClient({ requestTimeoutMs: 30_000 });
    const ws = await withSession(client);
    const updates: AcpSessionUpdate[] = [];
    client.subscribeSessionUpdate((_sessionId, update) => {
      updates.push(update);
    });

    ws.close();

    // fake timers must be installed before session/load is sent, so its
    // deadline is the one being advanced
    vi.useFakeTimers();
    try {
      const reloaded = client.ensureSession();
      const next = lastWs();
      next.open();
      const init = next.sent.find((f) => f.method === "initialize")!;
      next.receive({
        jsonrpc: "2.0",
        id: init.id!,
        result: {
          protocolVersion: 1,
          agentCapabilities: { loadSession: true },
          agentInfo: { name: "menu-agent", version: "0.1.0" },
        },
      });
      await vi.advanceTimersByTimeAsync(0);
      const load = next.sent.find((f) => f.method === "session/load")!;
      expect(load.method).toBe("session/load");

      const rejected = expect(reloaded).rejects.toThrow(
        /session\/load failed.*timed out/s,
      );
      await vi.advanceTimersByTimeAsync(30_000);
      await rejected;

      // the socket is still open and the agent is still replaying
      next.receive({ jsonrpc: "2.0", id: load.id!, result: {} });
      next.receive({
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          sessionId: "s1",
          update: {
            sessionUpdate: "agent_message_chunk",
            content: { type: "text", text: "late replay" },
          },
        },
      });
      expect(updates).toHaveLength(0);
      expect(client.sessionId).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it("still delivers updates for another session while one is loading", async () => {
    const client = mockClient();
    const ws = await withSession(client);
    const seen: string[] = [];
    client.subscribeSessionUpdate((sessionId) => {
      seen.push(sessionId);
    });

    ws.close();
    const reloaded = client.ensureSession();
    const next = lastWs();
    await completeHandshake(next);
    const load = await until(() =>
      next.sent.find((f) => f.method === "session/load"),
    );

    const send = (sessionId: string) =>
      next.receive({
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          sessionId,
          update: {
            sessionUpdate: "agent_message_chunk",
            content: { type: "text", text: "hi" },
          },
        },
      });
    send("s1");
    send("s2");
    expect(seen).toEqual(["s2"]);

    next.receive({ jsonrpc: "2.0", id: load.id!, result: {} });
    await expect(reloaded).resolves.toBe("s1");
    send("s1");
    expect(seen).toEqual(["s2", "s1"]);
  });

  it("does not send a prompt the caller aborted while the session was created", async () => {
    const client = mockClient();
    const abort = new AbortController();
    const prompted = client.prompt(
      [{ type: "text", text: "hello" }],
      abort.signal,
    );

    const ws = await until(() =>
      MockWebSocket.instances.at(-1)?.onopen ? lastWs() : undefined,
    );
    await completeHandshake(ws);
    const newSession = await until(() =>
      ws.sent.find((f) => f.method === "session/new"),
    );

    abort.abort();
    ws.receive({
      jsonrpc: "2.0",
      id: newSession.id!,
      result: { sessionId: "s1" },
    });

    await expect(prompted).resolves.toBe("cancelled");
    expect(ws.sent.some((f) => f.method === "session/prompt")).toBe(false);
    expect(client.sessionId).toBe("s1");
  });

  it("never connects for a prompt that was already aborted", async () => {
    const client = mockClient();
    const abort = new AbortController();
    abort.abort();

    await expect(
      client.prompt([{ type: "text", text: "hello" }], abort.signal),
    ).resolves.toBe("cancelled");
    expect(MockWebSocket.instances).toHaveLength(0);
  });

  it("refuses to continue a lost session the agent cannot reload", async () => {
    const client = mockClient();
    const ws = await withSession(client);
    ws.close();

    const reloaded = client.ensureSession();
    const next = lastWs();
    await completeHandshake(next, {});

    await expect(reloaded).rejects.toThrow(
      /dropped session s1.*does not support session\/load/s,
    );
    expect(client.sessionId).toBeUndefined();
    expect(next.sent.some((f) => f.method === "session/new")).toBe(false);

    await expect(client.ensureSession()).rejects.toThrow(
      /dropped session s1.*does not support session\/load/s,
    );
    expect(client.sessionId).toBeUndefined();
    expect(next.sent.some((f) => f.method === "session/new")).toBe(false);
  });

  it("reports a rejected session/load rather than forking the conversation", async () => {
    const client = mockClient();
    const ws = await withSession(client);
    ws.close();

    const reloaded = client.ensureSession();
    const next = lastWs();
    await completeHandshake(next);
    const load = await until(() =>
      next.sent.find((f) => f.method === "session/load"),
    );
    next.receive({
      jsonrpc: "2.0",
      id: load.id!,
      error: { code: -32602, message: "unknown session" },
    });

    await expect(reloaded).rejects.toThrow(
      /session\/load failed.*unknown session/s,
    );
    expect(client.sessionId).toBeUndefined();
    expect(next.sent.some((f) => f.method === "session/new")).toBe(false);

    const loads = () => next.sent.filter((f) => f.method === "session/load");
    const retried = client.ensureSession();
    await until(() => (loads().length > 1 ? true : undefined));
    next.receive({
      jsonrpc: "2.0",
      id: loads().at(-1)!.id!,
      error: { code: -32602, message: "unknown session" },
    });

    await expect(retried).rejects.toThrow(
      /session\/load failed.*unknown session/s,
    );
    expect(client.sessionId).toBeUndefined();
    expect(next.sent.some((f) => f.method === "session/new")).toBe(false);
  });

  it("rejects in-flight requests when the connection closes", async () => {
    const client = mockClient();
    const promptPromise = client.prompt([{ type: "text", text: "hi" }]);
    const ws = await withSession(client);
    await until(() => ws.sent.find((f) => f.method === "session/prompt"));

    ws.onclose?.({});
    await expect(promptPromise).rejects.toThrow("connection closed");
  });

  it("ignores a superseded socket", async () => {
    const client = mockClient();
    const first = client.connect();
    const stale = lastWs();
    stale.onerror?.({});
    await expect(first).rejects.toThrow();

    const second = client.connect();
    const current = lastWs();
    current.open();
    const init = await until(() =>
      current.sent.find((f) => f.method === "initialize"),
    );
    current.receive({
      jsonrpc: "2.0",
      id: init.id!,
      result: { protocolVersion: 1 },
    });
    await expect(second).resolves.toBeDefined();

    stale.onclose?.({});
    expect(client.connectionState).toBe("connected");
  });

  it("clears the session and handshake result on dispose", async () => {
    const client = mockClient();
    const ws = await withSession(client);
    expect(client.sessionId).toBe("s1");

    client.dispose();

    expect(ws.closed).toBe(true);
    expect(ws.onmessage).toBeNull();
    expect(ws.onclose).toBeNull();
    expect(client.sessionId).toBeUndefined();
    expect(client.agentInfo).toBeUndefined();
    expect(client.connectionState).toBe("disconnected");
    await expect(client.connect()).rejects.toThrow("disposed");
  });

  it("answers outstanding permission requests before closing on dispose", async () => {
    const client = mockClient({
      permissionHandler: () => new Promise(() => {}),
    });
    const ws = await withSession(client);
    ws.receive(permissionRequest(90));
    await new Promise((r) => setTimeout(r, 0));

    client.dispose();

    expect(ws.sent.find((f) => f.id === 90)?.result).toEqual({
      outcome: { outcome: "cancelled" },
    });
    expect(ws.closed).toBe(true);
  });

  it("keeps connect resolving when a connection listener throws", async () => {
    const client = mockClient();
    client.subscribeConnectionChange(() => {
      throw new Error("listener exploded");
    });
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(connectClient(client)).resolves.toBeUndefined();
    expect(client.connectionState).toBe("connected");
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it("times out a lifecycle request the agent never answers", async () => {
    const client = mockClient({ requestTimeoutMs: 20 });
    const pending = client.connect();
    lastWs().open();
    await expect(pending).rejects.toThrow("initialize timed out after 20ms");
  });

  it("rejects connect when the client is disposed mid-handshake", async () => {
    const client = mockClient();
    const pending = client.connect();
    const ws = lastWs();
    ws.open();
    await until(() => ws.sent.find((f) => f.method === "initialize"));

    client.dispose();

    await expect(pending).rejects.toThrow("disposed");
    expect(client.connectionState).toBe("disconnected");
    expect(ws.closed).toBe(true);
  });

  it("does not open a socket when a listener disposes during connecting", async () => {
    const client = mockClient();
    const states: string[] = [];
    client.subscribeConnectionChange((state) => {
      states.push(state);
      if (state === "connecting") client.dispose();
    });

    await expect(client.connect()).rejects.toThrow("disposed");

    expect(MockWebSocket.instances).toHaveLength(0);
    expect(client.connectionState).toBe("disconnected");
    expect(states).toEqual(["connecting", "disconnected"]);
  });

  it("reports disconnected once when dispose interrupts a handshake", async () => {
    const client = mockClient();
    const pending = client.connect();
    const ws = lastWs();
    ws.open();
    await until(() => ws.sent.find((f) => f.method === "initialize"));

    const states: string[] = [];
    client.subscribeConnectionChange((state) => states.push(state));
    client.dispose();

    await expect(pending).rejects.toThrow("disposed");
    expect(states).toEqual(["disconnected"]);
  });

  it("reports disconnected once when the socket errors then closes", async () => {
    const client = mockClient();
    const states: string[] = [];
    client.subscribeConnectionChange((state) => states.push(state));
    const pending = client.connect();
    const ws = lastWs();

    ws.onerror?.({});
    ws.onclose?.({});

    await expect(pending).rejects.toThrow();
    expect(states).toEqual(["connecting", "disconnected"]);
  });

  it("notifies connection listeners once the session id is known", async () => {
    const client = mockClient();
    const seen: (string | undefined)[] = [];
    client.subscribeConnectionChange(() => {
      seen.push(client.sessionId);
    });

    await withSession(client);

    expect(seen).toContain("s1");
  });

  it("sends the configured cwd to session/new", async () => {
    const client = mockClient();
    const ws = await withSession(client);

    expect(ws.sent.find((f) => f.method === "session/new")?.params).toEqual({
      cwd: "/workspace",
      mcpServers: [],
    });
  });

  it("resets an open session and ignores its later updates", async () => {
    const client = mockClient();
    const ws = await withSession(client);
    const states: string[] = [];
    const updates: string[] = [];
    client.subscribeConnectionChange((state) => states.push(state));
    client.subscribeSessionUpdate((sessionId) => updates.push(sessionId));

    client.resetSession();
    expect(client.sessionId).toBeUndefined();
    expect(states).toEqual(["connected"]);

    const next = client.ensureSession();
    const created = await until(() =>
      ws.sent.filter((f) => f.method === "session/new").at(1),
    );
    expect(ws.sent.some((f) => f.method === "session/load")).toBe(false);
    ws.receive({
      jsonrpc: "2.0",
      id: created.id!,
      result: { sessionId: "s2" },
    });
    await expect(next).resolves.toBe("s2");

    ws.receive({
      jsonrpc: "2.0",
      method: "session/update",
      params: {
        sessionId: "s1",
        update: {
          sessionUpdate: "agent_message_chunk",
          content: { type: "text", text: "old" },
        },
      },
    });
    expect(updates).toEqual([]);
  });

  it("starts a new session after resetting one lost on a dropped socket", async () => {
    const client = mockClient();
    const ws = await withSession(client);
    ws.close();
    client.resetSession();

    const nextSession = client.ensureSession();
    const nextWs = lastWs();
    expect(nextWs).not.toBe(ws);
    await completeHandshake(nextWs, { loadSession: false });
    const created = await until(() =>
      nextWs.sent.find((f) => f.method === "session/new"),
    );
    expect(nextWs.sent.some((f) => f.method === "session/load")).toBe(false);
    nextWs.receive({
      jsonrpc: "2.0",
      id: created.id!,
      result: { sessionId: "s2" },
    });
    await expect(nextSession).resolves.toBe("s2");
  });

  it("rejects a session opening that was reset before its reply", async () => {
    const client = mockClient();
    const pending = client.ensureSession();
    await connectClient(client);
    const ws = lastWs();
    const created = await until(() =>
      ws.sent.find((f) => f.method === "session/new"),
    );
    const rejected = expect(pending).rejects.toThrow("reset");
    const updates: string[] = [];
    client.subscribeSessionUpdate((sessionId) => updates.push(sessionId));

    client.resetSession();
    ws.receive({
      jsonrpc: "2.0",
      id: created.id!,
      result: { sessionId: "abandoned" },
    });
    await rejected;
    expect(client.sessionId).toBeUndefined();

    ws.receive({
      jsonrpc: "2.0",
      method: "session/update",
      params: {
        sessionId: "abandoned",
        update: {
          sessionUpdate: "agent_message_chunk",
          content: { type: "text", text: "old" },
        },
      },
    });
    expect(updates).toEqual([]);
  });

  it("cancels a permission request for a session that is not current", async () => {
    const handler = vi.fn(autoAllowPermissionHandler);
    const client = mockClient({ permissionHandler: handler });
    const ws = await withSession(client);

    ws.receive({
      ...permissionRequest(95),
      params: {
        sessionId: "s0",
        toolCall: { toolCallId: "t1", title: "write_file" },
        options: [{ optionId: "allow-1", name: "Allow", kind: "allow_once" }],
      },
    });

    const response = await until(() => ws.sent.find((f) => f.id === 95));
    expect(response.result).toEqual({ outcome: { outcome: "cancelled" } });
    expect(handler).not.toHaveBeenCalled();
  });

  it("rejects permission options without an optionId", async () => {
    const handler = vi.fn(autoAllowPermissionHandler);
    const client = mockClient({ permissionHandler: handler });
    const ws = await withSession(client);

    ws.receive({
      ...permissionRequest(96),
      params: {
        sessionId: "s1",
        toolCall: { toolCallId: "t1", title: "write_file" },
        options: [{ name: "Allow", kind: "allow_once" }],
      },
    });

    const response = await until(() => ws.sent.find((f) => f.id === 96));
    expect(response.error?.code).toBe(-32602);
    expect(handler).not.toHaveBeenCalled();
  });

  it("unregisters exactly the registration it was returned for", async () => {
    const client = mockClient();
    const unregisterFirst = client.registerPermissionHandler(
      cancelPermissionHandler,
    );
    client.registerPermissionHandler(autoAllowPermissionHandler);
    client.registerPermissionHandler(cancelPermissionHandler);
    unregisterFirst();
    const ws = await withSession(client);

    ws.receive(permissionRequest(97));
    const response = await until(() => ws.sent.find((f) => f.id === 97));
    expect(response.result).toEqual({ outcome: { outcome: "cancelled" } });
  });

  it("never sends ACP-transport MCP servers", async () => {
    const client = mockClient({
      // SDK 2 types the ACP transport only in its unstable schema.
      mcpServers: [
        {
          type: "acp",
          name: "bridge",
          serverId: "srv-1",
        } as unknown as AcpMcpServer,
      ],
    });
    const session = expect(client.ensureSession()).rejects.toThrow("bridge");
    await completeHandshake(lastWs(), { mcpCapabilities: { acp: true } });
    await session;
    expect(lastWs().sent.some((f) => f.method === "session/new")).toBe(false);
  });

  it("delivers only the current session's updates once one is open", async () => {
    const client = mockClient();
    const ws = await withSession(client);
    const seen: string[] = [];
    client.subscribeSessionUpdate((sessionId) => seen.push(sessionId));

    for (const sessionId of ["s9", "s1"]) {
      ws.receive({
        jsonrpc: "2.0",
        method: "session/update",
        params: {
          sessionId,
          update: { sessionUpdate: "session_info_update", title: sessionId },
        },
      });
    }

    expect(seen).toEqual(["s1"]);
  });

  it("delivers an opening session's updates that arrive before its response", async () => {
    const client = mockClient();
    const seen: string[] = [];
    client.subscribeSessionUpdate((sessionId) => seen.push(sessionId));
    const opening = client.ensureSession();
    await connectClient(client);
    const ws = lastWs();
    const created = await until(() =>
      ws.sent.find((f) => f.method === "session/new"),
    );

    ws.receive({
      jsonrpc: "2.0",
      method: "session/update",
      params: {
        sessionId: "s1",
        update: {
          sessionUpdate: "available_commands_update",
          availableCommands: [],
        },
      },
    });
    ws.receive({
      jsonrpc: "2.0",
      id: created.id!,
      result: { sessionId: "s1" },
    });
    await opening;

    expect(seen).toEqual(["s1"]);
  });

  it("auto-allows with the one-time option before the standing one", async () => {
    expect(
      await autoAllowPermissionHandler({
        sessionId: "s1",
        toolCall: { toolCallId: "t1" },
        options: [
          { optionId: "always", name: "Always allow", kind: "allow_always" },
          { optionId: "once", name: "Allow", kind: "allow_once" },
        ],
      }),
    ).toEqual({ outcome: "selected", optionId: "once" });
  });

  it.each(["completes", "goes quiet"])(
    "restarts the session/load deadline until the replay %s",
    async (ending) => {
      const client = mockClient({ requestTimeoutMs: 40 });
      const ws = await withSession(client);
      ws.close();

      vi.useFakeTimers();
      try {
        const restored = client.ensureSession();
        const settled = vi.fn();
        void restored.then(settled, settled);
        const next = lastWs();
        await completeHandshake(next);
        await vi.advanceTimersByTimeAsync(0);
        const load = next.sent.find((f) => f.method === "session/load")!;
        expect(load.method).toBe("session/load");

        for (let frame = 0; frame < 4; frame++) {
          await vi.advanceTimersByTimeAsync(25);
          expect(settled).not.toHaveBeenCalled();
          next.receive({
            jsonrpc: "2.0",
            method: "session/update",
            params: {
              sessionId: "s1",
              update: {
                sessionUpdate: "agent_message_chunk",
                content: { type: "text", text: `replay ${frame}` },
              },
            },
          });
        }
        await vi.advanceTimersByTimeAsync(39);
        expect(settled).not.toHaveBeenCalled();

        if (ending === "completes") {
          next.receive({ jsonrpc: "2.0", id: load.id!, result: {} });
          await expect(restored).resolves.toBe("s1");
        } else {
          await vi.advanceTimersByTimeAsync(1);
          expect(settled).toHaveBeenCalledOnce();
          await expect(restored).rejects.toThrow(
            "session/load timed out after 40ms",
          );
        }
      } finally {
        client.dispose();
        vi.useRealTimers();
      }
    },
  );

  it("still times out a session/load that goes quiet", async () => {
    const client = mockClient({ requestTimeoutMs: 20 });
    const ws = await withSession(client);
    ws.close();

    const restored = client.ensureSession();
    await completeHandshake(lastWs());

    await expect(restored).rejects.toThrow("timed out");
  });

  it("rejects permission requests missing options without calling the handler", async () => {
    const handler = vi.fn(cancelPermissionHandler);
    const client = mockClient({ permissionHandler: handler });
    await connectClient(client);
    const ws = lastWs();
    ws.receive({
      ...permissionRequest(94),
      params: {
        sessionId: "s1",
        toolCall: { toolCallId: "t1", title: "write_file" },
      },
    });

    const response = await until(() => ws.sent.find((f) => f.id === 94));
    expect(response.error?.code).toBe(-32602);
    expect(handler).not.toHaveBeenCalled();
  });

  it("finishes dispose cleanup when the transport throws on close", async () => {
    const client = mockClient();
    const ws = await withSession(client);
    ws.close = () => {
      throw new Error("transport exploded");
    };
    const inflight = client.prompt([{ type: "text", text: "hi" }]);
    await until(() =>
      ws.sent.some((f) => f.method === "session/prompt") ? true : undefined,
    );

    expect(() => client.dispose()).not.toThrow();

    expect(client.sessionId).toBeUndefined();
    expect(client.connectionState).toBe("disconnected");
    await expect(inflight).rejects.toThrow("disposed");
  });

  it("still cleans up when a permission reply cannot be sent on dispose", async () => {
    const client = mockClient({
      permissionHandler: () => new Promise(() => {}),
    });
    const ws = await withSession(client);
    ws.receive(permissionRequest(91));
    await new Promise((r) => setTimeout(r, 0));
    ws.send = () => {
      throw new Error("transport exploded");
    };

    expect(() => client.dispose()).not.toThrow();

    expect(client.sessionId).toBeUndefined();
    expect(client.connectionState).toBe("disconnected");
  });

  it("rejects a malformed initialize result instead of crashing on it", async () => {
    const client = mockClient();
    const pending = client.connect();
    const ws = lastWs();
    ws.open();
    const init = await until(() =>
      ws.sent.find((f) => f.method === "initialize"),
    );
    ws.receive({ jsonrpc: "2.0", id: init.id!, result: null });

    await expect(pending).rejects.toThrow(/malformed initialize/i);
    expect(ws.closed).toBe(true);
    expect(client.connectionState).toBe("disconnected");
  });

  it("rejects a malformed session/new result instead of adopting it", async () => {
    for (const result of [null, { sessionId: 42 }, {}]) {
      const client = mockClient();
      const pending = client.ensureSession();
      await connectClient(client);
      const ws = lastWs();
      const newSession = await until(() =>
        ws.sent.find((f) => f.method === "session/new"),
      );
      ws.receive({ jsonrpc: "2.0", id: newSession.id!, result });

      await expect(pending).rejects.toThrow(/malformed session/i);
      expect(client.sessionId).toBeUndefined();
      client.dispose();
    }
  });

  it("drops malformed modes and config options from session/new", async () => {
    const client = mockClient();
    const pending = client.ensureSession();
    await connectClient(client);
    const ws = lastWs();
    const newSession = await until(() =>
      ws.sent.find((f) => f.method === "session/new"),
    );
    const valid = {
      id: "model",
      name: "Model",
      type: "select",
      currentValue: "m",
      options: [{ name: "M", value: "m" }],
    };
    const grouped = {
      ...valid,
      id: "grouped-model",
      options: [{ group: "local", name: "Local", options: valid.options }],
    };
    ws.receive({
      jsonrpc: "2.0",
      id: newSession.id!,
      result: {
        sessionId: "s1",
        modes: {
          currentModeId: "code",
          availableModes: [
            { id: "code", name: "Code" },
            null,
            "plan",
            {},
            { id: "a", name: "A", description: 42 },
          ],
        },
        configOptions: [
          valid,
          grouped,
          { ...valid, category: [] },
          { ...valid, description: false },
          { type: "boolean", currentValue: true, id: "verbose" },
          { id: "model", name: "Model" },
          {},
          null,
        ],
      },
    });

    await expect(pending).resolves.toBe("s1");
    expect(client.modes).toEqual({
      currentModeId: "code",
      availableModes: [{ id: "code", name: "Code" }],
    });
    expect(client.configOptions).toEqual([valid, grouped]);
  });

  it.each([
    { currentModeId: 7, availableModes: [] },
    { currentModeId: "code" },
  ])("ignores an invalid session/new mode state %j", async (modes) => {
    const client = mockClient();
    const pending = client.ensureSession();
    await connectClient(client);
    const ws = lastWs();
    const newSession = await until(() =>
      ws.sent.find((f) => f.method === "session/new"),
    );
    ws.receive({
      jsonrpc: "2.0",
      id: newSession.id!,
      result: {
        sessionId: "s1",
        modes,
        configOptions: "model",
      },
    });

    await expect(pending).resolves.toBe("s1");
    expect(client.modes).toBeUndefined();
    expect(client.configOptions).toBeUndefined();
  });

  it("defaults malformed prompt results and preserves new stop reasons", async () => {
    const client = mockClient();
    const ws = await withSession(client);
    for (const [result, expected] of [
      [null, "end_turn"],
      [{ stopReason: 42 }, "end_turn"],
      [{ stopReason: "future_reason" }, "future_reason"],
    ] as const) {
      const index = ws.sent.filter((f) => f.method === "session/prompt").length;
      const prompted = client.prompt([{ type: "text", text: "hi" }]);
      const prompt = await until(
        () => ws.sent.filter((f) => f.method === "session/prompt")[index],
      );
      ws.receive({ jsonrpc: "2.0", id: prompt.id!, result });
      await expect(prompted).resolves.toBe(expected);
    }
  });
});
