import { describe, expect, it, onTestFinished, vi } from "vitest";
import { isMessageNotSentError, type AppendMessage } from "@assistant-ui/react";
import { createPiHttpClient } from "../client/httpClient";
import { PiThreadController } from "./ThreadController";
import type { PiThreadState } from "./threadState";
import type {
  PiClient,
  PiClientEvent,
  PiClientEventBody,
  PiAgentMessage,
  PiAssistantMessage,
  PiHostUiRequest,
  PiSendMessageInput,
  PiThreadSnapshot,
} from "../types";

const THREAD = "t1";

const snapshot = (over: Partial<PiThreadSnapshot> = {}): PiThreadSnapshot => ({
  metadata: { id: THREAD, status: "idle" },
  messages: [],
  ...over,
});

type FakeClient = PiClient & {
  emit: (event: PiClientEvent) => void;
  listeners: Set<(e: PiClientEvent) => void>;
  subscribed: number;
  subscribeOptions: Array<{ includeSnapshot?: boolean } | undefined>;
  unsubscribed: number;
  sent: Array<{ threadId: string; input: PiSendMessageInput }>;
  cancelled: string[];
  queueCleared: string[];
  clearQueueResult: { steering: string[]; followUp: string[] };
  modelChanges: Array<{ threadId: string; provider: string; modelId: string }>;
  thinkingChanges: Array<{ threadId: string; level: string }>;
  hostUiResponses: Array<{ threadId: string; response: unknown }>;
  getThreadSnapshot: PiThreadSnapshot;
};

const createFakeClient = (
  initial: PiThreadSnapshot = snapshot(),
): FakeClient => {
  const listeners = new Set<(e: PiClientEvent) => void>();
  const client: FakeClient = {
    listeners,
    subscribed: 0,
    subscribeOptions: [],
    unsubscribed: 0,
    sent: [],
    cancelled: [],
    queueCleared: [],
    clearQueueResult: { steering: [], followUp: [] },
    modelChanges: [],
    thinkingChanges: [],
    hostUiResponses: [],
    getThreadSnapshot: initial,
    emit(event) {
      for (const l of listeners) l(event);
    },
    async listThreads() {
      return [];
    },
    async createThread() {
      return snapshot();
    },
    async getThread() {
      return client.getThreadSnapshot;
    },
    async sendMessage(threadId, input) {
      client.sent.push({ threadId, input });
    },
    async cancelRun(threadId) {
      client.cancelled.push(threadId);
    },
    async clearQueue(threadId) {
      client.queueCleared.push(threadId);
      return client.clearQueueResult;
    },
    async getAvailableModels() {
      return [];
    },
    async setModel(threadId, input) {
      client.modelChanges.push({ threadId, ...input });
    },
    async setThinkingLevel(threadId, level) {
      client.thinkingChanges.push({ threadId, level });
    },
    async renameThread() {},
    async archiveThread() {},
    async unarchiveThread() {},
    async deleteThread() {},
    async respondToHostUiRequest(threadId, response) {
      client.hostUiResponses.push({ threadId, response });
    },
    subscribe(_threadId, listener, options) {
      client.subscribed += 1;
      client.subscribeOptions.push(options);
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        client.unsubscribed += 1;
      };
    },
  };
  return client;
};

const assistantMessage = (text: string, timestamp = 1): PiAssistantMessage => ({
  role: "assistant",
  content: [{ type: "text", text }],
  api: "anthropic-messages",
  provider: "anthropic",
  model: "claude",
  usage: {
    input: 0,
    output: 0,
    cacheRead: 0,
    cacheWrite: 0,
    totalTokens: 0,
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
  },
  stopReason: "stop",
  timestamp,
});

const userMessage = (
  text: string,
  over: Partial<AppendMessage> = {},
): AppendMessage =>
  ({
    role: "user",
    content: [{ type: "text", text }],
    attachments: [],
    parentId: null,
    sourceId: null,
    runConfig: {},
    ...over,
  }) as AppendMessage;

const userMessageWithImage = (text: string, image: string) =>
  userMessage(text, {
    content: [
      { type: "text", text },
      { type: "image", image },
    ],
  } as Partial<AppendMessage>);

const ev = (body: PiClientEventBody, seq: number): PiClientEvent =>
  ({ ...body, threadId: THREAD, seq }) as PiClientEvent;

const textUpdate = (
  text: string,
  seq: number,
  { delta = text, timestamp = 1 } = {},
): PiClientEvent =>
  ev(
    {
      type: "message_update",
      message: assistantMessage(text, timestamp),
      assistantMessageEvent: {
        type: "text_delta",
        contentIndex: 0,
        delta,
        partial: assistantMessage(text, timestamp),
      },
    },
    seq,
  );

const stubFetch = (
  implementation: (
    input: RequestInfo | URL,
    init?: RequestInit,
  ) => Promise<Response>,
) => {
  const fetchMock = vi.fn(implementation);
  vi.stubGlobal("fetch", fetchMock);
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  return fetchMock;
};

const stubDeferredFetch = () => {
  const response = Promise.withResolvers<Response>();
  const fetchMock = stubFetch(() => response.promise);
  return { fetchMock, response };
};

const stubAbortableFetch = () =>
  stubFetch(
    (_input, init) =>
      new Promise((_resolve, reject) => {
        const signal = init?.signal;
        signal?.addEventListener("abort", () => reject(signal.reason), {
          once: true,
        });
      }),
  );

describe("PiThreadController", () => {
  it("seeds state from a snapshot on load and flips loadState", async () => {
    const client = createFakeClient(
      snapshot({
        metadata: { id: THREAD, status: "running", title: "Hi" },
        messages: [{ role: "user", content: "hello", timestamp: 1 }],
      }),
    );
    const controller = new PiThreadController(client, THREAD);
    expect(controller.getState().loadState).toBe("pending");

    await controller.load();

    const state = controller.getState();
    expect(state.loadState).toBe("loaded");
    expect(state.runStatus).toBe("running");
    expect(state.metadata.title).toBe("Hi");
    expect(state.messages).toHaveLength(1);
  });

  it("records the error and stays loaded when getThread rejects", async () => {
    const client = createFakeClient();
    client.getThread = async () => {
      throw new Error("boom");
    };
    const controller = new PiThreadController(client, THREAD);

    await expect(controller.load()).rejects.toThrow("boom");
    expect(controller.getState().lastError).toBe("boom");
    expect(controller.getState().loadState).toBe("loaded");
  });

  it("applies subscribed events and notifies listeners", () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    const notify = vi.fn();
    controller.subscribe(notify);
    controller.connect();

    client.emit(ev({ type: "agent_start" }, 1));
    expect(controller.getState().runStatus).toBe("running");
    expect(notify).toHaveBeenCalledTimes(1);

    client.emit(
      ev(
        {
          type: "message_start",
          message: { role: "user", content: "hi", timestamp: 1 },
        },
        2,
      ),
    );
    expect(controller.getState().messages).toHaveLength(1);
    expect(notify).toHaveBeenCalledTimes(2);
  });

  it("ignores events addressed to a different thread", () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.connect();
    client.emit({ type: "agent_start", threadId: "other", seq: 1 });
    expect(controller.getState().runStatus).toBe("idle");
  });

  it("sends an idle message with no streamingBehavior", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    await controller.sendMessage(userMessage("go"));
    expect(client.sent[0]!.input).toEqual({ content: "go" });
  });

  it("derives followUp while running and honors a steer runConfig", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.connect();
    client.emit(ev({ type: "agent_start" }, 1));

    await controller.sendMessage(userMessage("queued"));
    expect(client.sent[0]!.input.streamingBehavior).toBe("followUp");

    await controller.sendMessage(
      userMessage("now", {
        runConfig: { custom: { streamingBehavior: "steer" } },
      }),
    );
    expect(client.sent[1]!.input.streamingBehavior).toBe("steer");
  });

  it("treats a locally accepted send as running before Pi emits agent_start", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.subscribe(() => {});

    await controller.sendMessage(userMessage("first"));
    await controller.sendMessage(userMessage("second"));

    expect(client.sent).toHaveLength(2);
    expect(client.sent[0]!.input).toEqual({ content: "first" });
    expect(client.sent[1]!.input).toEqual({
      content: "second",
      streamingBehavior: "followUp",
    });
  });

  it("isolates subscriber errors while sending messages", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    const listenerError = new Error("listener failed");
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    onTestFinished(() => consoleError.mockRestore());
    const laterListener = vi.fn();

    controller.subscribe(() => {
      throw listenerError;
    });
    controller.subscribe(laterListener);

    await expect(
      controller.sendMessage(userMessage("hello")),
    ).resolves.toBeUndefined();

    expect(client.sent).toHaveLength(1);
    expect(laterListener).toHaveBeenCalled();
    expect(consoleError).toHaveBeenCalledWith(
      "[react-pi] Listener threw an error",
      listenerError,
    );
  });

  it("maps image attachments to Pi image content", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    await controller.sendMessage(
      userMessageWithImage("look", "data:image/png;base64,AAAA"),
    );
    expect(client.sent[0]!.input.attachments).toEqual([
      { type: "image", mimeType: "image/png", data: "AAAA" },
    ]);
  });

  it("sends a line-folded bare base64 image compact", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    await controller.sendMessage(
      userMessageWithImage("look", "/9j/4AAQ\r\nSkZJRgAB"),
    );
    expect(client.sent[0]!.input.attachments).toEqual([
      { type: "image", mimeType: "image/jpeg", data: "/9j/4AAQSkZJRgAB" },
    ]);
  });

  it("maps uppercase-scheme data URLs to Pi image content with a lowercase mime", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    await controller.sendMessage(
      userMessageWithImage("look", "DATA:IMAGE/PNG;base64,AAAA"),
    );
    expect(client.sent[0]!.input.attachments).toEqual([
      { type: "image", mimeType: "image/png", data: "AAAA" },
    ]);
  });

  it("maps parameterized base64 data URLs without fetching", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);

    await controller.sendMessage(
      userMessageWithImage(
        "look",
        "data:image/png;charset=utf-8;base64,iVBORw==",
      ),
    );

    expect(fetchMock).not.toHaveBeenCalled();
    expect(client.sent[0]!.input.attachments).toEqual([
      { type: "image", mimeType: "image/png", data: "iVBORw==" },
    ]);
  });

  it("encodes URL image attachments before sending them to Pi", async () => {
    const image = "https://cdn.example.com/image.png";
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(new Uint8Array([0, 1, 2]), {
        headers: { "content-type": "image/png" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);

    await controller.sendMessage(userMessageWithImage("look", image));

    expect(fetchMock).toHaveBeenCalledWith(image, {
      signal: expect.any(AbortSignal),
    });
    expect(client.sent[0]!.input.attachments).toEqual([
      { type: "image", mimeType: "image/png", data: "AAEC" },
    ]);
  });

  it("preserves the declared type of percent-encoded data URLs", async () => {
    const image = "data:image/svg+xml,%3Csvg%3E%3C%2Fsvg%3E";
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(new TextEncoder().encode("<svg></svg>"), {
        headers: { "content-type": "image/svg+xml" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);

    await controller.sendMessage(userMessageWithImage("look", image));

    expect(client.sent[0]!.input.attachments).toEqual([
      {
        type: "image",
        mimeType: "image/svg+xml",
        data: "PHN2Zz48L3N2Zz4=",
      },
    ]);
  });

  it("detects image bytes returned with a generic content type", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(new Uint8Array([0x89, 0x50, 0x4e, 0x47]), {
          headers: { "content-type": "application/octet-stream" },
        }),
      ),
    );
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);

    await controller.sendMessage(
      userMessageWithImage("look", "https://cdn.example.com/image"),
    );

    expect(client.sent[0]!.input.attachments?.[0]?.mimeType).toBe("image/png");
  });

  it("rejects non-image bytes returned with a generic content type", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(new Uint8Array([0, 1, 2]), {
          headers: { "content-type": "application/octet-stream" },
        }),
      ),
    );
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);

    await expect(
      controller.sendMessage(
        userMessageWithImage("look", "https://cdn.example.com/not-an-image"),
      ),
    ).rejects.toThrow("response does not contain image bytes");

    expect(client.sent).toHaveLength(0);
  });

  it.each([
    ["data:text/plain;base64,SGVsbG8=", "unsupported content type: text/plain"],
    ["data:image/png;base64,A==", "Invalid Pi image attachment source"],
    ["A==", "Invalid Pi image attachment source"],
    ["file:///tmp/image.png", "Unsupported Pi image attachment URL scheme"],
    ["/uploads/image.png", "Invalid Pi image attachment source"],
  ])("rejects invalid image sources: %s", async (image, error) => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);

    await expect(
      controller.sendMessage(userMessageWithImage("look", image)),
    ).rejects.toThrow(error);

    expect(client.sent).toHaveLength(0);
    expect(controller.getState()).toMatchObject({
      runStatus: "failed",
      lastError: expect.stringContaining(error),
    });
    expect(controller.getProjectedMessages()).toHaveLength(0);
  });

  it("cancels the run via the client", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    await controller.cancel();
    expect(client.cancelled).toEqual([THREAD]);
  });

  it("keeps a new run started during queue clearing out of a captured Stop", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.connect();
    client.emit(ev({ type: "agent_start" }, 1));

    await controller.captureCancel()();
    expect(client.cancelled).toEqual([THREAD]);
    client.cancelled.length = 0;

    const clear = Promise.withResolvers<{
      steering: string[];
      followUp: string[];
    }>();
    client.clearQueue = vi.fn(() => clear.promise);
    const cancel = controller.captureCancel();
    const clearing = controller.clearQueue();

    client.emit(ev({ type: "agent_end" }, 2));
    await controller.sendMessage(userMessage("new"));
    expect(controller.getState().runStatus).toBe("running");
    clear.resolve({ steering: [], followUp: [] });
    await clearing;
    await cancel();

    expect(client.sent.map(({ input }) => input.content)).toEqual(["new"]);
    expect(client.cancelled).toEqual([]);
    expect(controller.getState().runStatus).toBe("running");
  });

  it.each([
    [
      "the server announces it",
      [
        { type: "agent_start" },
        { type: "queue_update", steering: [], followUp: [] },
      ],
    ],
    [
      "the queue drains first",
      [
        { type: "queue_update", steering: [], followUp: [] },
        { type: "agent_start" },
      ],
    ],
  ] satisfies [string, PiClientEventBody[]][])(
    "cancels a queued run promoted while Stop clears the queue when %s",
    async (_order, promotion) => {
      const client = createFakeClient();
      const controller = new PiThreadController(client, THREAD);
      controller.connect();
      client.emit(ev({ type: "agent_start" }, 1));
      client.emit(
        ev({ type: "queue_update", steering: [], followUp: ["queued"] }, 2),
      );

      const clear = Promise.withResolvers<{
        steering: string[];
        followUp: string[];
      }>();
      client.clearQueue = vi.fn(() => clear.promise);
      const cancel = controller.captureCancel();
      const clearing = controller.clearQueue();

      client.emit(ev({ type: "agent_end" }, 3));
      promotion.forEach((body, index) => client.emit(ev(body, 4 + index)));
      clear.resolve({ steering: [], followUp: [] });
      await clearing;
      await cancel();

      expect(client.cancelled).toEqual([THREAD]);
    },
  );

  const createQueuedRun = () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.connect();
    client.emit(ev({ type: "agent_start" }, 1));
    client.emit(
      ev({ type: "queue_update", steering: [], followUp: ["queued"] }, 2),
    );

    const clear = Promise.withResolvers<{
      steering: string[];
      followUp: string[];
    }>();
    client.clearQueue = vi.fn(() => clear.promise);
    return { client, controller, clear };
  };

  it("cancels a queued run first seen in a snapshot while Stop clears the queue", async () => {
    const { client, controller, clear } = createQueuedRun();
    const cancel = controller.captureCancel();
    const clearing = controller.clearQueue();

    client.emit(ev({ type: "agent_end" }, 3));
    client.emit(
      ev(
        {
          type: "snapshot",
          snapshot: snapshot({ metadata: { id: THREAD, status: "running" } }),
        },
        4,
      ),
    );
    clear.resolve({ steering: [], followUp: [] });
    await clearing;
    await cancel();

    expect(client.cancelled).toEqual([THREAD]);
  });

  it("preserves a locally started run despite a queue at Stop", async () => {
    const { client, controller, clear } = createQueuedRun();
    const cancel = controller.captureCancel();
    const clearing = controller.clearQueue();

    client.emit(ev({ type: "agent_end" }, 3));
    await controller.sendMessage(userMessage("new"));
    client.emit(ev({ type: "agent_start" }, 4));
    clear.resolve({ steering: [], followUp: [] });
    await clearing;
    await cancel();

    expect(client.sent.map(({ input }) => input.content)).toEqual(["new"]);
    expect(client.cancelled).toEqual([]);
    expect(controller.getState().runStatus).toBe("running");
  });

  it("sets model and thinking level via the client", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);

    await controller.setModel({ provider: "anthropic", modelId: "claude" });
    await controller.setThinkingLevel("high");

    expect(client.modelChanges).toEqual([
      { threadId: THREAD, provider: "anthropic", modelId: "claude" },
    ]);
    expect(client.thinkingChanges).toEqual([
      { threadId: THREAD, level: "high" },
    ]);
  });

  it("answers a tool approval and optimistically clears the request", async () => {
    const request: PiHostUiRequest = {
      id: "r1",
      kind: "confirm",
      title: "Run?",
      message: "ok?",
      toolCallId: "tc1",
    };
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.connect();
    client.emit(ev({ type: "extension_ui_request", request }, 1));
    expect(controller.getState().hostUiRequests).toHaveLength(1);

    await controller.respondToToolApproval("r1", true);
    expect(client.hostUiResponses[0]!.response).toEqual({
      requestId: "r1",
      confirmed: true,
    });
    expect(controller.getState().hostUiRequests).toHaveLength(0);
  });

  it("answers a select approval from a decision alone only by dismissing it", async () => {
    const request: PiHostUiRequest = {
      id: "r4",
      kind: "select",
      title: "Deploy where?",
      options: ["staging", "production"],
      toolCallId: "tc1",
    };
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.connect();
    client.emit(ev({ type: "extension_ui_request", request }, 1));

    await expect(controller.respondToToolApproval("r4", true)).rejects.toThrow(
      'Pi select request "r4" was not answered with one of its options',
    );
    expect(client.hostUiResponses).toEqual([]);
    expect(controller.getState().hostUiRequests).toHaveLength(1);

    await controller.respondToToolApproval("r4", false);
    expect(client.hostUiResponses[0]!.response).toEqual({
      requestId: "r4",
      dismissed: true,
    });
    expect(controller.getState().hostUiRequests).toHaveLength(0);
  });

  it("resumes a tool-call interrupt by toolCallId", async () => {
    const request: PiHostUiRequest = {
      id: "r2",
      kind: "input",
      title: "Name?",
      toolCallId: "tc9",
    };
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.connect();
    client.emit(ev({ type: "extension_ui_request", request }, 1));

    await controller.resumeToolCall("tc9", "Ada");
    expect(client.hostUiResponses[0]!.response).toEqual({
      requestId: "r2",
      value: "Ada",
    });
    expect(controller.getState().hostUiRequests).toHaveLength(0);
  });

  it("throws when resuming an unknown tool call", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    await expect(controller.resumeToolCall("nope", "x")).rejects.toThrow(
      /No pending host-UI request/,
    );
  });

  it("defers disconnecting when the last listener unsubscribes (disconnect ≠ abort)", () => {
    vi.useFakeTimers();
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    const unsub = controller.subscribe(() => {});
    unsub();
    expect(client.subscribed).toBe(0);
    expect(client.unsubscribed).toBe(0);

    vi.advanceTimersByTime(30_000);
    expect(client.unsubscribed).toBe(0);
    expect(client.cancelled).toEqual([]);

    vi.useRealTimers();
  });

  it("keeps the event subscription while the active runtime retains it", () => {
    vi.useFakeTimers();
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    const release = controller.connect();
    const unsub = controller.subscribe(() => {});

    unsub();
    vi.advanceTimersByTime(30_000);
    expect(client.unsubscribed).toBe(0);

    release();
    vi.advanceTimersByTime(30_000);
    expect(client.unsubscribed).toBe(1);

    vi.useRealTimers();
  });

  it("finishes local cleanup when the event unsubscribe throws", () => {
    const cleanupError = new Error("unsubscribe failed");
    const client = createFakeClient();
    const eventListeners: Array<(event: PiClientEvent) => void> = [];
    client.subscribe = (_threadId, listener) => {
      const failsCleanup = eventListeners.length === 0;
      eventListeners.push(listener);
      client.listeners.add(listener);
      return () => {
        if (failsCleanup) throw cleanupError;
        client.listeners.delete(listener);
      };
    };
    const controller = new PiThreadController(client, THREAD);
    const notify = vi.fn();
    controller.subscribe(notify);
    controller.connect();

    expect(() => controller.dispose()).toThrow(cleanupError);

    controller.subscribe(notify);
    controller.connect();

    eventListeners[0]!(ev({ type: "agent_start" }, 1));
    expect(notify).not.toHaveBeenCalled();
    expect(controller.getState().runStatus).toBe("idle");

    eventListeners[1]!(ev({ type: "agent_start" }, 1));
    expect(notify).toHaveBeenCalledTimes(1);
    expect(controller.getState().runStatus).toBe("running");
    expect(() => controller.dispose()).not.toThrow();
  });

  it("keeps thread switching on the read-only getThread path", async () => {
    const client = createFakeClient(
      snapshot({ messages: [{ role: "user", content: "one", timestamp: 1 }] }),
    );
    const first = new PiThreadController(client, "thread-one");
    const second = new PiThreadController(client, "thread-two");
    first.subscribe(() => {});
    second.subscribe(() => {});

    await first.load();
    client.getThreadSnapshot = snapshot({
      metadata: { id: "thread-two", status: "idle" },
      messages: [{ role: "user", content: "two", timestamp: 2 }],
    });
    await second.load();

    expect(client.subscribed).toBe(0);
    expect(first.getState().messages[0]).toMatchObject({ content: "one" });
    expect(second.getState().messages[0]).toMatchObject({ content: "two" });
  });

  it("full-refreshes from a snapshot on an unrecognized event type", async () => {
    const client = createFakeClient(
      snapshot({ messages: [{ role: "user", content: "x", timestamp: 1 }] }),
    );
    const getThread = vi.spyOn(client, "getThread");
    const controller = new PiThreadController(client, THREAD);
    controller.connect();

    client.emit({
      type: "some_future_event",
      threadId: THREAD,
      seq: 1,
    } as unknown as PiClientEvent);

    // refreshInBackground → getThread; await the microtask queue to settle.
    await Promise.resolve();
    await Promise.resolve();
    expect(getThread).toHaveBeenCalled();
    expect(controller.getState().messages).toHaveLength(1);
  });

  it("ignores an HTTP snapshot that predates live events", async () => {
    const client = createFakeClient();
    let resolveSnapshot!: (snapshot: PiThreadSnapshot) => void;
    client.getThread = () =>
      new Promise((resolve) => {
        resolveSnapshot = resolve;
      });
    const controller = new PiThreadController(client, THREAD);
    controller.connect();

    const load = controller.load();
    client.emit(
      ev(
        {
          type: "message_start",
          message: assistantMessage("live", 1),
        },
        2,
      ),
    );
    resolveSnapshot(
      snapshot({
        seq: 1,
        messages: [],
      }),
    );
    await load;

    expect(controller.getState()).toMatchObject({
      loadState: "loaded",
      lastSeq: 2,
      messages: [assistantMessage("live", 1)],
    });
  });

  it("preserves live state and history when a cold HTTP snapshot has no sequence", async () => {
    const client = createFakeClient();
    let resolveSnapshot!: (snapshot: PiThreadSnapshot) => void;
    client.getThread = () =>
      new Promise((resolve) => {
        resolveSnapshot = resolve;
      });
    const controller = new PiThreadController(client, THREAD);

    const load = controller.load();
    const send = controller.sendMessage(userMessage("instant"));
    expect(client.subscribeOptions[0]).toEqual({ includeSnapshot: true });

    const history = { role: "user" as const, content: "history", timestamp: 1 };
    client.emit(
      ev(
        {
          type: "snapshot",
          snapshot: snapshot({ seq: 0, messages: [history] }),
        },
        0,
      ),
    );
    client.emit(ev({ type: "agent_start" }, 1));
    client.emit(
      ev({ type: "message_start", message: assistantMessage("live", 2) }, 2),
    );
    resolveSnapshot(snapshot({ messages: [history] }));

    await Promise.all([load, send]);

    expect(controller.getState()).toMatchObject({
      loadState: "loaded",
      lastSeq: 2,
      runStatus: "running",
      messages: [history, assistantMessage("live", 2)],
    });
  });

  it("advances the event watermark from a current HTTP snapshot", async () => {
    const client = createFakeClient(
      snapshot({
        seq: 3,
        messages: [{ role: "user", content: "snapshot", timestamp: 1 }],
      }),
    );
    const controller = new PiThreadController(client, THREAD);
    controller.connect();

    await controller.load();
    client.emit(
      ev(
        {
          type: "message_start",
          message: assistantMessage("stale", 2),
        },
        2,
      ),
    );

    expect(controller.getState()).toMatchObject({
      lastSeq: 3,
      messages: [{ role: "user", content: "snapshot", timestamp: 1 }],
    });
  });

  it("rebases from an HTTP snapshot after the supervisor sequence resets", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.connect();
    client.emit(
      ev(
        {
          type: "message_start",
          message: assistantMessage("old generation", 1),
        },
        5,
      ),
    );
    client.getThreadSnapshot = snapshot({
      seq: 0,
      messages: [{ role: "user", content: "new generation", timestamp: 2 }],
    });

    await controller.load();
    client.emit(
      ev(
        {
          type: "message_start",
          message: assistantMessage("first live event", 3),
        },
        1,
      ),
    );

    expect(controller.getState()).toMatchObject({
      lastSeq: 1,
      messages: [
        { role: "user", content: "new generation", timestamp: 2 },
        assistantMessage("first live event", 3),
      ],
    });
  });

  it("ignores an HTTP response from before a stream sequence reset", async () => {
    const client = createFakeClient();
    let resolveSnapshot!: (snapshot: PiThreadSnapshot) => void;
    client.getThread = () =>
      new Promise((resolve) => {
        resolveSnapshot = resolve;
      });
    const controller = new PiThreadController(client, THREAD);
    controller.connect();
    client.emit(
      ev(
        {
          type: "message_start",
          message: assistantMessage("old generation", 1),
        },
        5,
      ),
    );

    const load = controller.load();
    client.emit(
      ev(
        {
          type: "snapshot",
          snapshot: snapshot({
            seq: 0,
            messages: [
              { role: "user", content: "new generation", timestamp: 2 },
            ],
          }),
        },
        0,
      ),
    );
    resolveSnapshot(
      snapshot({
        seq: 5,
        messages: [{ role: "user", content: "stale response", timestamp: 1 }],
      }),
    );
    await load;

    expect(controller.getState()).toMatchObject({
      loadState: "loaded",
      lastSeq: 0,
      messages: [{ role: "user", content: "new generation", timestamp: 2 }],
    });
  });

  it("does not refresh snapshots for settled or custom entry events", async () => {
    const client = createFakeClient();
    const getThread = vi.spyOn(client, "getThread");
    const controller = new PiThreadController(client, THREAD);
    controller.connect();

    client.emit(ev({ type: "agent_settled" }, 1));
    client.emit(
      ev(
        {
          type: "entry_appended",
          entry: {
            type: "custom",
            id: "entry-1",
            parentId: null,
            timestamp: "2026-07-18T00:00:00.000Z",
            customType: "extension-state",
            data: { enabled: true },
          },
        },
        2,
      ),
    );

    await Promise.resolve();
    await Promise.resolve();
    expect(getThread).not.toHaveBeenCalled();
    expect(controller.getState().lastSeq).toBe(2);
  });

  it("stops running when a retry is cancelled during its backoff", () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.connect();

    client.emit(ev({ type: "agent_start" }, 1));
    client.emit(ev({ type: "agent_end", willRetry: true }, 2));
    client.emit(ev({ type: "auto_retry_start", attempt: 1, delayMs: 2000 }, 3));
    client.emit(ev({ type: "auto_retry_end", success: false }, 4));
    expect(controller.getStateSnapshot().runStatus).toBe("running");

    const notified = vi.fn();
    controller.subscribe(notified);
    client.emit(ev({ type: "agent_settled" }, 5));

    expect(notified).toHaveBeenCalled();
    expect(controller.getStateSnapshot().runStatus).toBe("idle");
    expect(controller.getStateSnapshot().metadata.status).toBe("idle");
  });

  it("keeps a new send running when the previous run settles late", async () => {
    const client = createFakeClient();
    let rejectSend: (error: Error) => void = () => {};
    const sendMessage = vi.spyOn(client, "sendMessage").mockImplementation(
      () =>
        new Promise<void>((_, reject) => {
          rejectSend = reject;
        }),
    );
    const controller = new PiThreadController(client, THREAD);
    controller.connect();

    client.emit(ev({ type: "agent_start" }, 1));
    client.emit(ev({ type: "agent_end" }, 2));
    const send = controller.sendMessage(userMessage("next"));
    client.emit(ev({ type: "agent_settled" }, 3));

    expect(controller.getState().runStatus).toBe("running");
    expect(controller.getState().lastSeq).toBe(3);

    await vi.waitFor(() => expect(sendMessage).toHaveBeenCalled());
    rejectSend(new Error("offline"));
    await expect(send).rejects.toThrow("offline");
    expect(controller.getState().runStatus).toBe("failed");
  });

  it("settles a new send once its own run has started", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.connect();

    await controller.sendMessage(userMessage("next"));
    client.emit(ev({ type: "agent_start" }, 1));
    client.emit(ev({ type: "agent_end", willRetry: true }, 2));
    client.emit(ev({ type: "agent_settled" }, 3));

    expect(controller.getState().runStatus).toBe("idle");
  });

  it("refreshes snapshots for appended entry variants without companion events", async () => {
    const client = createFakeClient();
    const getThread = vi.spyOn(client, "getThread");
    const controller = new PiThreadController(client, THREAD);
    controller.connect();

    client.emit(
      ev(
        {
          type: "entry_appended",
          entry: {
            type: "model_change",
            id: "entry-1",
            parentId: null,
            timestamp: "2026-07-18T00:00:00.000Z",
            provider: "anthropic",
            modelId: "claude-sonnet-4-5",
          },
        },
        1,
      ),
    );

    await Promise.resolve();
    await Promise.resolve();
    expect(getThread).toHaveBeenCalledOnce();
  });

  it("refreshes when an older server omits the appended entry payload", async () => {
    const client = createFakeClient();
    const getThread = vi.spyOn(client, "getThread");
    const controller = new PiThreadController(client, THREAD);
    controller.connect();

    client.emit({
      type: "entry_appended",
      threadId: THREAD,
      seq: 1,
    } as unknown as PiClientEvent);

    await Promise.resolve();
    await Promise.resolve();
    expect(getThread).toHaveBeenCalledOnce();
  });

  it("shows an optimistic user message before send resolves", async () => {
    const client = createFakeClient();
    let resolveSend!: () => void;
    client.sendMessage = async (threadId, input) => {
      client.sent.push({ threadId, input });
      await new Promise<void>((resolve) => {
        resolveSend = resolve;
      });
    };
    const controller = new PiThreadController(client, THREAD);
    const notify = vi.fn();
    controller.subscribe(notify);

    const send = controller.sendMessage(userMessage("instant"));

    expect(controller.getProjectedMessages()).toHaveLength(1);
    expect(controller.getProjectedMessages()[0]).toMatchObject({
      role: "user",
      content: [{ type: "text", text: "instant" }],
    });
    expect(controller.getVersion()).toBeGreaterThan(0);
    expect(notify).toHaveBeenCalled();
    expect(client.subscribed).toBe(1);
    expect(client.subscribeOptions[0]).toEqual({ includeSnapshot: true });

    await vi.waitFor(() => expect(client.sent).toHaveLength(1));
    resolveSend();
    await send;
  });

  it("shows URL image messages while their bytes are loading", async () => {
    const { fetchMock, response } = stubDeferredFetch();
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    const image = "https://cdn.example.com/image.png";

    const send = controller.sendMessage(userMessageWithImage("look", image));

    expect(controller.getState().runStatus).toBe("running");
    expect(controller.getProjectedMessages()[0]).toMatchObject({
      role: "user",
      content: [
        { type: "text", text: "look" },
        { type: "image", image },
      ],
    });
    expect(client.sent).toHaveLength(0);

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    response.resolve(
      new Response(new Uint8Array([0, 1, 2]), {
        headers: { "content-type": "image/png" },
      }),
    );
    await send;
  });

  it("preserves send order while URL image bytes are loading", async () => {
    const { fetchMock, response } = stubDeferredFetch();
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);

    const first = controller.sendMessage(
      userMessageWithImage("first", "https://cdn.example.com/image.png"),
    );
    const second = controller.sendMessage(userMessage("second"));

    expect(controller.getState().queue.followUp).toEqual(["second"]);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    expect(client.sent).toHaveLength(0);

    response.resolve(
      new Response(new Uint8Array([0, 1, 2]), {
        headers: { "content-type": "image/png" },
      }),
    );
    await Promise.all([first, second]);

    expect(client.sent.map(({ input }) => input.content)).toEqual([
      "first",
      "second",
    ]);
    expect(client.sent[0]!.input.streamingBehavior).toBeUndefined();
    expect(client.sent[1]!.input.streamingBehavior).toBe("followUp");
  });

  it("aborts every send that has not reached Pi", async () => {
    const fetchMock = stubAbortableFetch();
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);

    const first = controller.sendMessage(
      userMessageWithImage("first", "https://cdn.example.com/image.png"),
    );
    const firstResult = first.catch((error: unknown) => error);
    const second = controller.sendMessage(userMessage("second"));
    const secondResult = second.catch((error: unknown) => error);

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    await controller.cancel();
    const [firstError, secondError] = await Promise.all([
      firstResult,
      secondResult,
    ]);

    expect(isMessageNotSentError(firstError)).toBe(true);
    expect(isMessageNotSentError(secondError)).toBe(true);
    expect(fetchMock.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
    expect(client.sent).toHaveLength(0);
    expect(controller.getProjectedMessages()).toEqual([]);
    expect(controller.getState()).toMatchObject({
      runStatus: "idle",
      metadata: { status: "idle" },
      queue: { steering: [], followUp: [] },
      lastError: undefined,
    });
  });

  it("cancels the first send that has not reached Pi", async () => {
    const accepted = Promise.withResolvers<void>();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    const client = createFakeClient();
    client.sendMessage = vi.fn(async (threadId, input) => {
      client.sent.push({ threadId, input });
      if (input.content === "first") await accepted.promise;
    });
    const controller = new PiThreadController(client, THREAD);

    const first = controller.sendMessage(userMessage("first"));
    await vi.waitFor(() => expect(client.sent).toHaveLength(1));
    const second = controller.sendMessage(
      userMessageWithImage("second", "https://cdn.example.com/image.png"),
    );
    const secondResult = second.catch((error: unknown) => error);

    await controller.cancel();
    accepted.resolve();
    await first;
    const secondError = await secondResult;

    expect(isMessageNotSentError(secondError)).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(client.sent.map(({ input }) => input.content)).toEqual(["first"]);
  });

  it("contains image preparation abandoned by disposal", async () => {
    const fetchMock = stubAbortableFetch();
    const controller = new PiThreadController(createFakeClient(), THREAD);

    const send = controller.sendMessage(
      userMessageWithImage("look", "https://cdn.example.com/image.png"),
    );
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    controller.dispose();

    await expect(send).resolves.toBeUndefined();
    expect(fetchMock.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
  });

  it("preserves failures from sends accepted before disposal", async () => {
    const accepted = Promise.withResolvers<void>();
    const sendError = new Error("send failed");
    const client = createFakeClient();
    client.sendMessage = vi.fn(async (threadId, input) => {
      client.sent.push({ threadId, input });
      await accepted.promise;
      throw sendError;
    });
    const controller = new PiThreadController(client, THREAD);
    const send = controller.sendMessage(userMessage("hello"));
    const sendResult = send.catch((error: unknown) => error);
    await vi.waitFor(() => expect(client.sent).toHaveLength(1));

    controller.dispose();
    accepted.resolve();

    expect(await sendResult).toBe(sendError);
  });

  it("reports foreign abort errors as send failures", async () => {
    const abortError = new DOMException("network interrupted", "AbortError");
    const client = createFakeClient();
    client.sendMessage = vi.fn(async () => {
      throw abortError;
    });
    const controller = new PiThreadController(client, THREAD);

    await expect(controller.sendMessage(userMessage("hello"))).rejects.toBe(
      abortError,
    );
    expect(controller.getState()).toMatchObject({
      runStatus: "failed",
      metadata: { status: "failed" },
      lastError: "network interrupted",
    });
    expect(controller.getProjectedMessages()).toEqual([]);
  });

  it("keeps newer Pi state when an image send is cancelled", async () => {
    const fetchMock = stubAbortableFetch();
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);

    const send = controller.sendMessage(
      userMessageWithImage("look", "https://cdn.example.com/image.png"),
    );
    const sendResult = send.catch((error: unknown) => error);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());

    client.emit(ev({ type: "agent_start" }, 1));
    await controller.cancel();
    expect(isMessageNotSentError(await sendResult)).toBe(true);

    expect(controller.getState()).toMatchObject({
      runStatus: "running",
      metadata: { status: "running" },
      lastError: undefined,
    });
  });

  it("sends queued messages after failed image preparation", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response("missing", { status: 404, statusText: "Not Found" }),
        ),
    );
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);

    const first = controller.sendMessage(
      userMessageWithImage("first", "https://cdn.example.com/missing.png"),
    );
    const second = controller.sendMessage(userMessage("second"));
    const firstRejection = expect(first).rejects.toThrow(
      "Failed to load Pi image attachment: 404 Not Found",
    );

    await firstRejection;
    await second;

    expect(client.sent).toHaveLength(1);
    expect(client.sent[0]!.input).toEqual({
      content: "second",
      streamingBehavior: "followUp",
    });
    expect(controller.getState().queue).toEqual({
      steering: [],
      followUp: [],
    });
    expect(controller.getState()).toMatchObject({
      runStatus: "running",
      lastError: undefined,
      metadata: { status: "running" },
    });
    expect(controller.getProjectedMessages()).toMatchObject([
      { role: "user", content: [{ type: "text", text: "second" }] },
    ]);
  });

  it("restores a previous failure when image preparation is cancelled", async () => {
    const client = createFakeClient();
    client.sendMessage = vi
      .fn()
      .mockRejectedValueOnce(new Error("previous send failed"));
    const controller = new PiThreadController(client, THREAD);

    await expect(controller.sendMessage(userMessage("first"))).rejects.toThrow(
      "previous send failed",
    );

    const fetchMock = stubAbortableFetch();

    const send = controller.sendMessage(
      userMessageWithImage("second", "https://cdn.example.com/image.png"),
    );
    const sendResult = send.catch((error: unknown) => error);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());

    await controller.cancel();
    expect(isMessageNotSentError(await sendResult)).toBe(true);

    expect(controller.getState()).toMatchObject({
      runStatus: "failed",
      lastError: "previous send failed",
      metadata: { status: "failed" },
    });
  });

  it("contains late image failures when another source is invalid", async () => {
    const { fetchMock, response } = stubDeferredFetch();
    const unhandledRejections: unknown[] = [];
    const onUnhandledRejection = (reason: unknown) => {
      unhandledRejections.push(reason);
    };
    process.on("unhandledRejection", onUnhandledRejection);
    onTestFinished(() => {
      process.off("unhandledRejection", onUnhandledRejection);
    });
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    const message = userMessage("look", {
      content: [
        { type: "text", text: "look" },
        { type: "image", image: "https://cdn.example.com/image.png" },
        { type: "image", image: "file:///tmp/image.png" },
      ],
    } as Partial<AppendMessage>);

    const send = controller.sendMessage(message);
    const sendRejection = expect(send).rejects.toThrow(
      "Unsupported Pi image attachment URL scheme: file",
    );
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    await sendRejection;

    response.reject(new Error("late fetch failure"));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(unhandledRejections).toEqual([]);
  });

  it("rolls back URL image messages when loading fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response("missing", { status: 404, statusText: "Not Found" }),
        ),
    );
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);

    await expect(
      controller.sendMessage(
        userMessageWithImage("look", "https://cdn.example.com/missing.png"),
      ),
    ).rejects.toThrow("Failed to load Pi image attachment: 404 Not Found");

    expect(client.sent).toHaveLength(0);
    expect(controller.getProjectedMessages()).toHaveLength(0);
    expect(controller.getState()).toMatchObject({
      runStatus: "failed",
      lastError: "Failed to load Pi image attachment: 404 Not Found",
    });
  });

  it("reports image failures after unrelated Pi events", async () => {
    const { fetchMock, response } = stubDeferredFetch();
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);

    const send = controller.sendMessage(
      userMessageWithImage("look", "https://cdn.example.com/missing.png"),
    );
    const rejected = expect(send).rejects.toThrow(
      "Failed to load Pi image attachment: 404 Not Found",
    );
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    client.emit(ev({ type: "queue_update", steering: [], followUp: [] }, 1));
    response.resolve(
      new Response("missing", { status: 404, statusText: "Not Found" }),
    );
    await rejected;

    expect(controller.getState()).toMatchObject({
      runStatus: "failed",
      metadata: { status: "failed" },
      lastError: "Failed to load Pi image attachment: 404 Not Found",
    });
  });

  it("preserves authoritative run status while reporting image failures", async () => {
    const { fetchMock, response } = stubDeferredFetch();
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);

    const send = controller.sendMessage(
      userMessageWithImage("look", "https://cdn.example.com/missing.png"),
    );
    const rejected = expect(send).rejects.toThrow(
      "Failed to load Pi image attachment: 404 Not Found",
    );
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
    client.emit(ev({ type: "agent_start" }, 1));
    response.resolve(
      new Response("missing", { status: 404, statusText: "Not Found" }),
    );
    await rejected;

    expect(controller.getState()).toMatchObject({
      runStatus: "running",
      metadata: { status: "running" },
      lastError: "Failed to load Pi image attachment: 404 Not Found",
    });
  });

  it.each([
    [
      "a non-image content type",
      new Response("not an image", {
        headers: { "content-type": "text/plain" },
      }),
      "unsupported content type: text/plain",
    ],
    [
      "no content type or recognized image bytes",
      new Response(new Uint8Array([0, 1, 2])),
      "response does not contain image bytes",
    ],
  ])("rejects URL image responses with %s", async (_, response, error) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(response));
    onTestFinished(() => {
      vi.unstubAllGlobals();
    });
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);

    await expect(
      controller.sendMessage(
        userMessageWithImage("look", "https://cdn.example.com/not-an-image"),
      ),
    ).rejects.toThrow(error);

    expect(client.sent).toHaveLength(0);
    expect(controller.getState().lastError).toContain(error);
  });

  it("settles the message repository after a terminal stream error", () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    onTestFinished(() => controller.dispose());
    controller.connect();
    client.emit(ev({ type: "agent_start" }, 1));
    client.emit(
      ev(
        { type: "message_start", message: assistantMessage("partial reply") },
        2,
      ),
    );
    expect(controller.getProjectedMessages().at(-1)?.status?.type).toBe(
      "running",
    );
    const listener = vi.fn(
      () => controller.getMessageRepository().messages.at(-1)?.message.status,
    );
    controller.subscribeMessages(listener);

    client.emit(
      ev(
        {
          type: "error",
          error: "stream exceeded decoder limit",
          terminal: true,
        },
        3,
      ),
    );

    expect(controller.getState()).toMatchObject({
      runStatus: "failed",
      lastError: "stream exceeded decoder limit",
    });
    expect(controller.getProjectedMessages().at(-1)?.status?.type).not.toBe(
      "running",
    );
    expect(listener).toHaveBeenCalledOnce();
    expect(listener.mock.results[0]?.value).toEqual(
      controller.getProjectedMessages().at(-1)?.status,
    );
    expect(client.unsubscribed).toBe(1);
  });

  it("resubscribes on the next send after a decoder limit ends the stream", async () => {
    const sse = (body: string, keepOpen: boolean) =>
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new TextEncoder().encode(body));
            if (!keepOpen) controller.close();
          },
        }),
        { headers: { "content-type": "text/event-stream" } },
      );
    const frame = (event: object) => `data: ${JSON.stringify(event)}\n\n`;
    let eventStreams = 0;
    const fetchImpl = vi.fn(async (url: string) => {
      if (!url.endsWith("/events")) return new Response(null, { status: 204 });
      eventStreams += 1;
      return eventStreams === 1
        ? sse(
            frame({
              ...ev({ type: "agent_start" }, 1),
              padding: "x".repeat(2048),
            }),
            false,
          )
        : sse(
            frame(
              ev(
                {
                  type: "message_start",
                  message: { role: "user", content: "again", timestamp: 2 },
                },
                2,
              ),
            ),
            true,
          );
    }) as unknown as typeof fetch;
    const controller = new PiThreadController(
      createPiHttpClient({
        fetchImpl,
        maxStreamLineLength: 1024,
        streamCloseDelayMs: 0,
      }),
      THREAD,
    );
    onTestFinished(() => controller.dispose());
    controller.connect();
    await vi.waitFor(() =>
      expect(controller.getState().runStatus).toBe("failed"),
    );

    await controller.sendMessage(userMessage("again"));

    await vi.waitFor(() =>
      expect(controller.getState().messages).toEqual([
        { role: "user", content: "again", timestamp: 2 },
      ]),
    );
    expect(eventStreams).toBe(2);
  });

  it("skips the initial subscription snapshot after a thread has loaded", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);

    await controller.load();
    await controller.sendMessage(userMessage("instant"));

    expect(client.subscribeOptions[0]).toEqual({ includeSnapshot: false });
  });

  it("does not dispatch an idle send cancelled by its optimistic notification", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    let cancelled = false;
    const unsubscribe = controller.subscribe(() => {
      if (cancelled || controller.getState().runStatus !== "running") return;
      cancelled = true;
      void controller.cancel();
    });

    const error = await controller
      .sendMessage(userMessage("cancelled"))
      .catch((reason: unknown) => reason);

    unsubscribe();
    expect(cancelled).toBe(true);
    expect(isMessageNotSentError(error)).toBe(true);
    expect(client.sent).toHaveLength(0);
  });

  it("removes a cold-cancelled optimistic message before the next send", async () => {
    const client = createFakeClient();
    let resolveFirstSend!: () => void;
    client.sendMessage = async (threadId, input) => {
      client.sent.push({ threadId, input });
      if (client.sent.length === 1) {
        await new Promise<void>((resolve) => {
          resolveFirstSend = resolve;
        });
      }
    };
    const controller = new PiThreadController(client, THREAD);

    const first = controller.sendMessage(userMessage("cancelled"));
    await vi.waitFor(() => expect(client.sent).toHaveLength(1));
    client.emit(ev({ type: "agent_end", cancelledBeforeStart: true }, 1));
    resolveFirstSend();
    await first;

    expect(controller.getState()).toMatchObject({
      runStatus: "idle",
      lastError: undefined,
    });
    expect(controller.getProjectedMessages()).toHaveLength(0);

    await controller.sendMessage(userMessage("next"));
    client.emit(
      ev(
        {
          type: "message_start",
          message: { role: "user", content: "next", timestamp: 1 },
        },
        2,
      ),
    );
    client.emit(
      ev({ type: "message_start", message: assistantMessage("reply") }, 3),
    );
    client.emit(ev({ type: "agent_end" }, 4));

    expect(controller.getProjectedMessages()).toMatchObject([
      { role: "user", content: [{ type: "text", text: "next" }] },
      { role: "assistant", content: [{ type: "text", text: "reply" }] },
    ]);
  });

  it.each(["failure", "cancellation"] as const)(
    "keeps the previous reply complete after a new send's %s",
    async (outcome) => {
      const client = createFakeClient(
        snapshot({
          messages: [
            { role: "user", content: "hello", timestamp: 1 },
            assistantMessage("finished reply", 2),
          ],
        }),
      );
      const controller = new PiThreadController(client, THREAD);
      onTestFinished(() => controller.dispose());
      await controller.load();
      const previousMessages = controller.getProjectedMessages();
      expect(previousMessages.at(-1)?.status?.type).toBe("complete");
      client.sendMessage = vi.fn().mockRejectedValue(new Error("HTTP 503"));

      const rejected = controller
        .sendMessage(userMessage("next prompt"))
        .catch((error: unknown) => error);
      if (outcome === "cancellation") {
        await controller.cancel();
        expect(isMessageNotSentError(await rejected)).toBe(true);
        expect(client.sendMessage).not.toHaveBeenCalled();
        expect(controller.getState().runStatus).toBe("idle");
      } else {
        expect(await rejected).toEqual(new Error("HTTP 503"));
        expect(controller.getState().runStatus).toBe("failed");
      }

      expect(controller.getProjectedMessages()).toEqual(previousMessages);
      expect(
        controller.getMessageRepository().messages.at(-1)?.message.status,
      ).toEqual({ type: "complete", reason: "stop" });
    },
  );

  it("rolls back the optimistic running mark when a send rejects", async () => {
    const client = createFakeClient();
    client.sendMessage = async () => {
      throw new Error("nope");
    };
    const controller = new PiThreadController(client, THREAD);

    await expect(controller.sendMessage(userMessage("hi"))).rejects.toThrow(
      "nope",
    );

    const state = controller.getState();
    expect(state.runStatus).toBe("failed");
    expect(state.metadata.status).toBe("failed");
    expect(state.lastError).toBe("nope");
    expect(controller.getProjectedMessages()).toHaveLength(0);
  });

  it("mirrors a mid-run send into the queue instead of the transcript", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.connect();
    client.emit(ev({ type: "agent_start" }, 1));

    await controller.sendMessage(userMessage("queued"));
    expect(controller.getProjectedMessages()).toHaveLength(0);
    expect(controller.getState().queue.followUp).toEqual(["queued"]);

    await controller.sendMessage(
      userMessage("now", {
        runConfig: { custom: { streamingBehavior: "steer" } },
      }),
    );
    expect(controller.getState().queue.steering).toEqual(["now"]);

    // Pi's authoritative queue_update replaces the optimistic mirror wholesale.
    client.emit(
      ev({ type: "queue_update", steering: ["now"], followUp: ["queued"] }, 2),
    );
    expect(controller.getState().queue).toEqual({
      steering: ["now"],
      followUp: ["queued"],
    });
  });

  it("rolls back the optimistic queue entry when a mid-run send rejects", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.connect();
    client.emit(ev({ type: "agent_start" }, 1));
    client.sendMessage = async () => {
      throw new Error("nope");
    };

    await expect(controller.sendMessage(userMessage("hi"))).rejects.toThrow(
      "nope",
    );

    const state = controller.getState();
    expect(state.queue.followUp).toEqual([]);
    expect(state.lastError).toBe("nope");
    // The run itself is unaffected by a failed enqueue.
    expect(state.runStatus).toBe("running");
  });

  it("does not remove a surviving identical message when an earlier send fails", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.connect();
    client.emit(ev({ type: "agent_start" }, 1));

    let failFirst!: () => void;
    const firstFailed = new Promise<void>((_, reject) => {
      failFirst = () => reject(new Error("first failed"));
    });
    const sendMessage = vi.fn(async () => {
      await firstFailed;
    });
    client.sendMessage = sendMessage;
    const first = controller.sendMessage(userMessage("hello"));

    await vi.waitFor(() => expect(sendMessage).toHaveBeenCalledOnce());

    // Another client has queued the same text while this request is pending.
    client.emit(
      ev({ type: "queue_update", steering: [], followUp: ["hello"] }, 2),
    );
    expect(controller.getState().queue.followUp).toEqual(["hello"]);

    failFirst();
    await expect(first).rejects.toThrow("first failed");

    expect(controller.getState().queue.followUp).toEqual(["hello"]);
  });

  it("does not remove a surviving identical message reconciled by a snapshot", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.connect();
    client.emit(ev({ type: "agent_start" }, 1));

    let failFirst!: () => void;
    const firstFailed = new Promise<void>((_, reject) => {
      failFirst = () => reject(new Error("first failed"));
    });
    const sendMessage = vi.fn(async () => {
      await firstFailed;
    });
    client.sendMessage = sendMessage;
    const first = controller.sendMessage(userMessage("hello"));

    await vi.waitFor(() => expect(sendMessage).toHaveBeenCalledOnce());

    // A snapshot on (re)connect/refresh also reconciles the queue wholesale —
    // down to the one genuinely-queued "hello" — without a queue_update.
    client.emit(
      ev(
        {
          type: "snapshot",
          snapshot: snapshot({
            metadata: {
              id: THREAD,
              status: "running",
              queuedMessages: [
                { id: "q1", mode: "followUp", content: "hello" },
              ],
            },
          }),
        },
        2,
      ),
    );
    expect(controller.getState().queue.followUp).toEqual(["hello"]);

    failFirst();
    await expect(first).rejects.toThrow("first failed");

    expect(controller.getState().queue.followUp).toEqual(["hello"]);
  });

  it("does not dispatch a queued send cancelled during optimistic promotion", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.connect();
    client.emit(ev({ type: "agent_start" }, 1));
    const sending = controller.sendMessage(userMessage("queued"));
    const result = sending.catch((error: unknown) => error);
    client.emit(ev({ type: "agent_end" }, 2));
    let cancelled = false;
    const unsubscribe = controller.subscribe(() => {
      if (cancelled || controller.getState().runStatus !== "running") return;
      cancelled = true;
      void controller.cancel();
    });
    const error = await result;
    unsubscribe();
    expect(cancelled).toBe(true);
    expect(isMessageNotSentError(error)).toBe(true);
    expect(client.sent).toHaveLength(0);
  });

  it("does not dispatch a queued send cleared by its optimistic notification", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.connect();
    client.emit(ev({ type: "agent_start" }, 1));
    let clearing: ReturnType<PiThreadController["clearQueue"]> | undefined;
    const unsubscribe = controller.subscribe(() => {
      if (
        clearing ||
        !controller.getState().queue.followUp.includes("queued")
      ) {
        return;
      }
      clearing = controller.clearQueue();
    });

    await expect(
      controller.sendMessage(userMessage("queued")),
    ).resolves.toBeUndefined();
    expect(clearing).toBeDefined();
    await expect(clearing).resolves.toEqual({
      steering: [],
      followUp: ["queued"],
    });

    unsubscribe();
    expect(client.sent).toHaveLength(0);
    expect(controller.getState().queue.followUp).toEqual([]);
  });

  it("clears the queue via the client and returns the cleared text", async () => {
    const client = createFakeClient();
    client.clearQueueResult = { steering: ["a"], followUp: ["b", "c"] };
    const controller = new PiThreadController(client, THREAD);
    controller.connect();
    client.emit(ev({ type: "agent_start" }, 1));
    await controller.sendMessage(userMessage("b"));

    const cleared = await controller.clearQueue();

    expect(client.queueCleared).toEqual([THREAD]);
    expect(cleared).toEqual({ steering: ["a"], followUp: ["b", "c"] });
    expect(controller.getState().queue).toEqual({
      steering: [],
      followUp: [],
    });
  });

  it("clears a queued send parked behind image preparation", async () => {
    const { response } = stubDeferredFetch();
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);

    const first = controller.sendMessage(
      userMessageWithImage("first", "https://cdn.example.com/image.png"),
    );
    const second = controller.sendMessage(userMessage("second"));
    await vi.waitFor(() =>
      expect(controller.getState().queue.followUp).toEqual(["second"]),
    );

    await expect(controller.clearQueue()).resolves.toEqual({
      steering: [],
      followUp: ["second"],
    });
    expect(controller.getState().queue).toEqual({
      steering: [],
      followUp: [],
    });

    response.resolve(
      new Response(new Uint8Array([0, 1, 2]), {
        headers: { "content-type": "image/png" },
      }),
    );
    await first;
    await expect(second).resolves.toBeUndefined();
    expect(client.sent.map(({ input }) => input.content)).toEqual(["first"]);
  });

  it("does not empty a queue that a newer message repopulated before the clear response", async () => {
    const client = createFakeClient();
    let resolveClear!: () => void;
    client.clearQueue = async (threadId) => {
      client.queueCleared.push(threadId);
      await new Promise<void>((resolve) => {
        resolveClear = resolve;
      });
      return client.clearQueueResult;
    };
    const controller = new PiThreadController(client, THREAD);
    controller.connect();
    client.emit(ev({ type: "agent_start" }, 1));
    await controller.sendMessage(userMessage("old"));

    const clearing = controller.clearQueue();

    // The server clears, then a newer message is queued and confirmed while the
    // clear response is still in flight.
    client.emit(ev({ type: "queue_update", steering: [], followUp: [] }, 2));
    client.emit(
      ev({ type: "queue_update", steering: [], followUp: ["new"] }, 3),
    );
    expect(controller.getState().queue.followUp).toEqual(["new"]);

    resolveClear();
    await clearing;

    // The stale clear response must not wipe the newer message.
    expect(controller.getState().queue.followUp).toEqual(["new"]);
  });

  it("does not empty a queue an optimistic sendQueued repopulated before the clear response", async () => {
    const client = createFakeClient();
    let resolveClear!: () => void;
    client.clearQueue = async (threadId) => {
      client.queueCleared.push(threadId);
      await new Promise<void>((resolve) => {
        resolveClear = resolve;
      });
      return client.clearQueueResult;
    };
    const controller = new PiThreadController(client, THREAD);
    controller.connect();
    client.emit(ev({ type: "agent_start" }, 1));
    await controller.sendMessage(userMessage("old"));

    const clearing = controller.clearQueue();

    // A new mid-run send optimistically repopulates the queue while the clear
    // response is still in flight (no server queue_update involved).
    await controller.sendMessage(userMessage("new"));
    expect(controller.getState().queue.followUp).toEqual(["old", "new"]);

    resolveClear();
    await clearing;

    // The stale clear response must not wipe the optimistic entry.
    expect(controller.getState().queue.followUp).toEqual(["old", "new"]);
  });

  it("reconciles an optimistic message against an enriched echo", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.connect();

    await controller.sendMessage(userMessage("look"));
    expect(controller.getProjectedMessages()).toHaveLength(1);

    // The echoed transcript message carries array content with extra fields —
    // structurally different from the optimistic string content, same text.
    client.emit(
      ev(
        {
          type: "message_start",
          message: {
            role: "user",
            content: [
              { type: "text", text: "look" },
              { type: "image", data: "AAAA", mimeType: "image/png" },
            ],
            timestamp: 2,
          },
        },
        1,
      ),
    );

    const projected = controller.getProjectedMessages();
    expect(projected.filter((m) => m.role === "user")).toHaveLength(1);
  });

  it("reconciles an optimistic skill command against its expanded echo", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.connect();

    await controller.sendMessage(userMessage("/skill:slash-demo"));
    client.emit(ev({ type: "agent_start" }, 1));
    client.emit(
      ev(
        {
          type: "message_start",
          message: {
            role: "user",
            content: '<skill name="slash-demo">\n# Slash demo\n</skill>',
            timestamp: 1,
          },
        },
        2,
      ),
    );
    client.emit(
      ev(
        {
          type: "message_start",
          message: assistantMessage("`/skill:slash-demo` expanded.", 2),
        },
        3,
      ),
    );
    client.emit(
      ev(
        {
          type: "message_end",
          message: assistantMessage("`/skill:slash-demo` expanded.", 2),
        },
        4,
      ),
    );
    client.emit(ev({ type: "agent_end" }, 5));

    expect(
      controller.getProjectedMessages().map((message) => ({
        role: message.role,
        text:
          typeof message.content === "string"
            ? message.content
            : message.content
                .map((part) => (part.type === "text" ? part.text : part.type))
                .join(" "),
      })),
    ).toEqual([
      {
        role: "user",
        text: '<skill name="slash-demo">\n# Slash demo\n</skill>',
      },
      { role: "assistant", text: "`/skill:slash-demo` expanded." },
    ]);
  });

  it("keeps an un-echoed command ahead of the assistant reply", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.connect();

    await controller.sendMessage(userMessage("/hello"));
    client.emit(ev({ type: "agent_start" }, 1));
    client.emit(
      ev({ type: "message_start", message: assistantMessage("hi", 2) }, 2),
    );
    client.emit(
      ev({ type: "message_end", message: assistantMessage("hi", 2) }, 3),
    );
    client.emit(ev({ type: "agent_end" }, 4));

    expect(
      controller.getProjectedMessages().map((message) => message.role),
    ).toEqual(["user", "assistant"]);
    expect(controller.getProjectedMessages()[0]!.content).toEqual([
      { type: "text", text: "/hello" },
    ]);
  });

  it("does not confirm a pre-load send against snapshot history", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.connect();

    await controller.sendMessage(userMessage("next"));
    client.emit(
      ev(
        {
          type: "snapshot",
          snapshot: snapshot({
            messages: [
              { role: "user", content: "old", timestamp: 1 },
              assistantMessage("old reply", 2),
            ],
          }),
        },
        1,
      ),
    );

    expect(
      controller.getProjectedMessages().map((message) => message.role),
    ).toEqual(["user", "assistant", "user"]);
    expect(controller.getProjectedMessages()[2]!.content).toEqual([
      { type: "text", text: "next" },
    ]);
  });

  it("does not let a settled un-echoed command claim a later skill echo", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.connect();

    await controller.sendMessage(userMessage("/hello"));
    client.emit(ev({ type: "agent_start" }, 1));
    client.emit(
      ev(
        {
          type: "message_start",
          message: assistantMessage("hi", 2),
        },
        2,
      ),
    );
    client.emit(ev({ type: "agent_end" }, 3));

    await controller.sendMessage(userMessage("/skill:demo"));
    client.emit(ev({ type: "agent_start" }, 4));
    client.emit(
      ev(
        {
          type: "message_start",
          message: {
            role: "user",
            content: '<skill name="demo">\n# Demo\n</skill>',
            timestamp: 3,
          },
        },
        5,
      ),
    );
    client.emit(
      ev(
        {
          type: "message_start",
          message: assistantMessage("done", 4),
        },
        6,
      ),
    );
    client.emit(ev({ type: "agent_end" }, 7));

    expect(
      controller.getProjectedMessages().map((message) => message.role),
    ).toEqual(["user", "assistant", "user", "assistant"]);
    expect(controller.getProjectedMessages()[0]!.content).toEqual([
      { type: "text", text: "/hello" },
    ]);
  });

  it("keeps un-echoed sends in send order after compaction shrinks the transcript", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.connect();
    client.emit(
      ev(
        {
          type: "snapshot",
          snapshot: snapshot({
            messages: [
              { role: "user", content: "old", timestamp: 1 },
              assistantMessage("old reply", 2),
            ],
          }),
        },
        1,
      ),
    );

    await controller.sendMessage(userMessage("/first"));
    client.emit(ev({ type: "agent_start" }, 2));
    client.emit(ev({ type: "agent_end" }, 3));
    client.emit(
      ev({ type: "snapshot", snapshot: snapshot({ messages: [] }) }, 4),
    );
    await controller.sendMessage(userMessage("/second"));

    expect(
      controller
        .getProjectedMessages()
        .map((message) =>
          typeof message.content === "string"
            ? message.content
            : message.content
                .map((part) => (part.type === "text" ? part.text : part.type))
                .join(" "),
        ),
    ).toEqual(["/first", "/second"]);
  });

  it("confirms a pre-load send whose exact echo is already in the snapshot", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.connect();

    await controller.sendMessage(userMessage("next"));
    client.emit(
      ev(
        {
          type: "snapshot",
          snapshot: snapshot({
            messages: [
              { role: "user", content: "old", timestamp: 1 },
              assistantMessage("old reply", 2),
              { role: "user", content: "next", timestamp: 3 },
            ],
          }),
        },
        1,
      ),
    );

    expect(
      controller.getProjectedMessages().map((message) => message.role),
    ).toEqual(["user", "assistant", "user"]);
  });

  it("claims an expanded echo after a snapshot shrinks the transcript", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.connect();
    client.emit(
      ev(
        {
          type: "snapshot",
          snapshot: snapshot({
            messages: [
              { role: "user", content: "old", timestamp: 1 },
              assistantMessage("old reply", 2),
            ],
          }),
        },
        1,
      ),
    );

    await controller.sendMessage(userMessage("/skill:demo"));
    client.emit(ev({ type: "agent_start" }, 2));
    client.emit(
      ev({ type: "snapshot", snapshot: snapshot({ messages: [] }) }, 3),
    );
    client.emit(
      ev(
        {
          type: "message_start",
          message: {
            role: "user",
            content: '<skill name="demo">\n# Demo\n</skill>',
            timestamp: 3,
          },
        },
        4,
      ),
    );
    client.emit(
      ev({ type: "message_start", message: assistantMessage("done", 4) }, 5),
    );
    client.emit(ev({ type: "agent_end" }, 6));

    expect(
      controller.getProjectedMessages().map((message) => message.role),
    ).toEqual(["user", "assistant"]);
    expect(controller.getProjectedMessages()[0]!.content).toEqual([
      { type: "text", text: '<skill name="demo">\n# Demo\n</skill>' },
    ]);
  });

  it("claims an expanded echo after a compaction snapshot lands mid-send", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.connect();
    client.emit(
      ev(
        {
          type: "snapshot",
          snapshot: snapshot({
            messages: [
              { role: "user", content: "old", timestamp: 1 },
              assistantMessage("old reply", 2),
            ],
          }),
        },
        1,
      ),
    );

    await controller.sendMessage(userMessage("/skill:demo"));
    client.emit(ev({ type: "agent_start" }, 2));
    client.emit(
      ev(
        {
          type: "snapshot",
          snapshot: snapshot({
            messages: [
              {
                role: "compactionSummary",
                summary: "earlier work",
                tokensBefore: 10,
                timestamp: 3,
              },
            ],
          }),
        },
        3,
      ),
    );
    client.emit(
      ev(
        {
          type: "message_start",
          message: {
            role: "user",
            content: '<skill name="demo">\n# Demo\n</skill>',
            timestamp: 4,
          },
        },
        4,
      ),
    );
    client.emit(
      ev({ type: "message_start", message: assistantMessage("done", 5) }, 5),
    );
    client.emit(ev({ type: "agent_end" }, 6));

    const userTexts = controller
      .getProjectedMessages()
      .filter((message) => message.role === "user")
      .map((message) =>
        typeof message.content === "string"
          ? message.content
          : message.content
              .map((part) => (part.type === "text" ? part.text : part.type))
              .join(" "),
      );
    expect(userTexts).toEqual(['<skill name="demo">\n# Demo\n</skill>']);
  });

  it("does not let a settled send claim a later same-base exact echo, even after a snapshot rematerializes it", async () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    controller.connect();
    client.emit(
      ev({ type: "snapshot", snapshot: snapshot({ messages: [] }) }, 1),
    );

    await controller.sendMessage(userMessage("/same"));
    client.emit(ev({ type: "agent_start" }, 2));
    client.emit(ev({ type: "agent_end" }, 3));

    await controller.sendMessage(userMessage("/same"));
    client.emit(ev({ type: "agent_start" }, 4));
    client.emit(
      ev(
        {
          type: "message_start",
          message: { role: "user", content: "/same", timestamp: 10 },
        },
        5,
      ),
    );
    client.emit(
      ev(
        {
          type: "message_end",
          message: { role: "user", content: "/same", timestamp: 10 },
        },
        6,
      ),
    );
    client.emit(
      ev({ type: "message_start", message: assistantMessage("done", 11) }, 7),
    );

    expect(
      controller.getProjectedMessages().map((message) => message.role),
    ).toEqual(["user", "user", "assistant"]);

    client.emit(ev({ type: "agent_end" }, 8));

    expect(
      controller.getProjectedMessages().map((message) => message.role),
    ).toEqual(["user", "user", "assistant"]);

    client.emit(
      ev(
        {
          type: "snapshot",
          snapshot: snapshot({
            messages: [
              { role: "user", content: "/same", timestamp: 10 },
              assistantMessage("done", 11),
            ],
          }),
        },
        9,
      ),
    );

    expect(
      controller.getProjectedMessages().map((message) => message.role),
    ).toEqual(["user", "user", "assistant"]);
  });

  it("coalesces high-frequency stream notifications", () => {
    const client = createFakeClient();
    const scheduled: Array<() => void> = [];
    const controller = new PiThreadController(client, THREAD, {
      scheduleNotify: (flush) => scheduled.push(flush),
    });
    const notify = vi.fn();
    controller.subscribe(notify);
    controller.connect();

    client.emit(
      ev(
        {
          type: "message_start",
          message: assistantMessage("", 1),
        },
        1,
      ),
    );
    notify.mockClear();

    for (let i = 0; i < 1000; i++) {
      client.emit(textUpdate(`token-${i}`, i + 2));
    }

    expect(scheduled).toHaveLength(1);
    expect(notify).not.toHaveBeenCalled();

    scheduled[0]!();

    expect(notify).toHaveBeenCalledTimes(1);
    expect(controller.getProjectedMessages()[0]!.content).toMatchObject([
      { type: "text", text: "token-999" },
    ]);
  });

  it("preserves unchanged projected message identities across a stream delta", () => {
    const client = createFakeClient(
      snapshot({
        messages: [{ role: "user", content: "stable", timestamp: 1 }],
      }),
    );
    const scheduled: Array<() => void> = [];
    const controller = new PiThreadController(client, THREAD, {
      scheduleNotify: (flush) => scheduled.push(flush),
    });
    controller.connect();

    client.emit(
      ev(
        {
          type: "snapshot",
          snapshot: client.getThreadSnapshot,
        },
        1,
      ),
    );
    client.emit(
      ev(
        {
          type: "message_start",
          message: assistantMessage("a", 2),
        },
        2,
      ),
    );

    const before = controller.getProjectedMessages();
    const stableUser = before[0]!;
    const stableRepositoryItem = controller.getMessageRepository().messages[0];

    client.emit(textUpdate("ab", 3, { delta: "b", timestamp: 2 }));
    scheduled[0]!();

    const after = controller.getProjectedMessages();
    expect(after[0]).toBe(stableUser);
    expect(after[1]).not.toBe(before[1]);
    expect(after[1]!.content).toMatchObject([{ type: "text", text: "ab" }]);
    expect(controller.getMessageRepository().messages[0]).toBe(
      stableRepositoryItem,
    );
    expect(controller.getMessageRepository().messages[1]!.parentId).toBe(
      stableRepositoryItem!.message.id,
    );
  });

  it("does not revisit the unchanged transcript prefix for a stream delta", () => {
    let prefixRoleReads = 0;
    const stableMessages = Array.from({ length: 500 }, (_, index) => {
      const message = {
        content: `message-${index}`,
        timestamp: index,
      };
      Object.defineProperty(message, "role", {
        enumerable: true,
        get: () => {
          prefixRoleReads += 1;
          return "user";
        },
      });
      return message as PiAgentMessage;
    });
    const client = createFakeClient(snapshot({ messages: stableMessages }));
    const scheduled: Array<() => void> = [];
    const controller = new PiThreadController(client, THREAD, {
      scheduleNotify: (flush) => scheduled.push(flush),
    });
    controller.connect();

    client.emit(
      ev({ type: "snapshot", snapshot: client.getThreadSnapshot }, 1),
    );
    client.emit(
      ev({ type: "message_start", message: assistantMessage("a", 501) }, 2),
    );
    prefixRoleReads = 0;

    client.emit(textUpdate("ab", 3, { delta: "b", timestamp: 501 }));
    scheduled.at(-1)!();

    expect(prefixRoleReads).toBe(2);
  });
});

describe("PiThreadController state snapshot", () => {
  it("holds the snapshot steady while a coalesced message frame is pending", () => {
    const client = createFakeClient();
    const scheduled: Array<() => void> = [];
    const controller = new PiThreadController(client, THREAD, {
      scheduleNotify: (flush) => scheduled.push(flush),
    });
    const notify = vi.fn();
    controller.subscribe(notify);
    controller.connect();

    client.emit(
      ev({ type: "message_start", message: assistantMessage("", 1) }, 1),
    );
    const settled = controller.getStateSnapshot();
    expect(settled).toBe(controller.getState());
    notify.mockClear();

    client.emit(textUpdate("a", 2));

    expect(controller.getState()).not.toBe(settled);
    expect(controller.getStateSnapshot()).toBe(settled);
    expect(notify).not.toHaveBeenCalled();

    scheduled.at(-1)!();

    expect(controller.getStateSnapshot()).toBe(controller.getState());
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it("advances the snapshot to live state on every notification", () => {
    const client = createFakeClient();
    const controller = new PiThreadController(client, THREAD);
    const seen: PiThreadState[] = [];
    controller.subscribe(() => seen.push(controller.getStateSnapshot()));
    controller.connect();

    client.emit(
      ev({ type: "queue_update", steering: ["now"], followUp: [] }, 1),
    );
    client.emit(
      ev(
        {
          type: "message_start",
          message: { role: "user", content: "hi", timestamp: 1 },
        },
        2,
      ),
    );

    expect(seen).toHaveLength(2);
    expect(seen[0]).not.toBe(seen[1]);
    expect(seen[1]).toBe(controller.getState());
  });

  it("publishes state when a message event leaves the projection unchanged", () => {
    const client = createFakeClient();
    const scheduled: Array<() => void> = [];
    const controller = new PiThreadController(client, THREAD, {
      scheduleNotify: (flush) => scheduled.push(flush),
    });
    const notify = vi.fn();
    const notifyMetadata = vi.fn();
    controller.subscribe(notify);
    controller.subscribeMetadata(notifyMetadata);
    controller.connect();

    client.emit(
      ev({ type: "message_start", message: assistantMessage("", 1) }, 1),
    );
    client.emit(textUpdate("a", 2));
    scheduled.at(-1)!();
    const projection = controller.getMessageRepository();
    notify.mockClear();
    notifyMetadata.mockClear();

    client.emit(
      ev({ type: "message_end", message: assistantMessage("a", 1) }, 3),
    );

    expect(controller.getMessageRepository()).toBe(projection);
    expect(controller.getState().streamingMessageIndex).toBeUndefined();
    expect(controller.getStateSnapshot()).toBe(controller.getState());
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notifyMetadata).not.toHaveBeenCalled();
  });

  it("does not notify when neither the projection nor state moved", () => {
    const client = createFakeClient();
    const scheduled: Array<() => void> = [];
    const controller = new PiThreadController(client, THREAD, {
      scheduleNotify: (flush) => scheduled.push(flush),
    });
    const notify = vi.fn();
    controller.subscribe(notify);
    controller.connect();

    client.emit(
      ev({ type: "message_start", message: assistantMessage("", 1) }, 1),
    );
    notify.mockClear();

    // A stale-seq event the reducer drops entirely.
    client.emit(
      ev({ type: "message_start", message: assistantMessage("", 1) }, 0),
    );

    expect(notify).not.toHaveBeenCalled();
    expect(controller.getStateSnapshot()).toBe(controller.getState());
  });

  it("starts the snapshot at the initial state", () => {
    const controller = new PiThreadController(createFakeClient(), THREAD);
    expect(controller.getStateSnapshot()).toBe(controller.getState());
  });

  // A metadata notification publishes whatever the reducer has already applied,
  // including a message frame whose projection has not been flushed yet, so
  // state leads the repository until the frame lands.
  it("publishes live state on a metadata notification mid-frame", () => {
    const client = createFakeClient();
    const scheduled: Array<() => void> = [];
    const controller = new PiThreadController(client, THREAD, {
      scheduleNotify: (flush) => scheduled.push(flush),
    });
    controller.subscribe(() => {});
    controller.connect();

    client.emit(
      ev({ type: "message_start", message: assistantMessage("", 1) }, 1),
    );
    const repositoryBeforeFrame = controller.getMessageRepository();

    client.emit(textUpdate("a", 2));
    client.emit(
      ev({ type: "queue_update", steering: ["now"], followUp: [] }, 3),
    );

    expect(controller.getStateSnapshot()).toBe(controller.getState());
    expect(controller.getMessageRepository()).toBe(repositoryBeforeFrame);

    scheduled.at(-1)!();

    expect(controller.getMessageRepository()).not.toBe(repositoryBeforeFrame);
    expect(controller.getStateSnapshot()).toBe(controller.getState());
  });
});
