import { describe, it, expect, vi, beforeEach } from "vitest";
import { createAdkStream } from "./AdkClient";
import { createAdkApiRoute } from "./server/createAdkApiRoute";
import { adkEventStream } from "./server/adkEventStream";
import { AdkEventAccumulator } from "./AdkEventAccumulator";
import { parseAdkRequest, toAdkContent } from "./server/parseAdkRequest";
import type { AdkEvent, AdkMessage, AdkSendMessageConfig } from "./types";

// ── Helpers ──

const makeConfig = (
  overrides: Partial<
    AdkSendMessageConfig & {
      abortSignal: AbortSignal;
      initialize: () => Promise<{
        remoteId: string;
        externalId: string | undefined;
      }>;
    }
  > = {},
) => ({
  abortSignal: new AbortController().signal,
  initialize: vi.fn().mockResolvedValue({
    remoteId: "r1",
    externalId: "session-1",
  }),
  ...overrides,
});

/** Encode SSE text into a ReadableStream of Uint8Array chunks. */
const sseBodyChunks = (chunks: string[]): ReadableStream<Uint8Array> => {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
};

const sseBody = (text: string): ReadableStream<Uint8Array> =>
  sseBodyChunks([text]);

const sseResponse = (
  body: BodyInit | null,
  contentType: string | null = "text/event-stream",
): Response =>
  new Response(body, {
    status: 200,
    ...(contentType === null
      ? {}
      : { headers: { "Content-Type": contentType } }),
  });

const nextWithTimeout = async <T>(
  promise: Promise<IteratorResult<T>>,
): Promise<IteratorResult<T> | "timeout"> => {
  return Promise.race([
    promise,
    new Promise<"timeout">((resolve) => {
      setTimeout(() => resolve("timeout"), 100);
    }),
  ]);
};

const mockFetch =
  vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>();

beforeEach(() => {
  vi.stubGlobal("fetch", mockFetch);
  mockFetch.mockReset();
});

describe.each(["direct", "proxy"] as const)(
  "%s user message identity",
  (mode) => {
    it.each([
      { label: "one human", humanCount: 1, toolCount: 0 },
      { label: "one human with a cancellation", humanCount: 1, toolCount: 1 },
      { label: "only tools", humanCount: 0, toolCount: 2 },
      { label: "several humans", humanCount: 2, toolCount: 0 },
      { label: "no messages", humanCount: 0, toolCount: 0 },
    ])(
      "sends the first human message's identity ($label)",
      async ({ humanCount, toolCount }) => {
        mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));
        const messages: AdkMessage[] = [
          ...Array.from({ length: toolCount }, (_, index) => ({
            id: `tool-${index}`,
            type: "tool" as const,
            name: "confirm",
            tool_call_id: `call-${index}`,
            content: "cancelled",
            status: "error" as const,
          })),
          ...Array.from({ length: humanCount }, (_, index) => ({
            id: `human-${index}`,
            type: "human" as const,
            content: "Hi",
          })),
        ];
        const stream = createAdkStream(
          mode === "direct"
            ? { api: "http://localhost:8000", appName: "app", userId: "user" }
            : { api: "/api/adk" },
        );
        const events = await stream(messages, makeConfig());
        for await (const event of events) expect(event).toBeUndefined();
        const body = JSON.parse(mockFetch.mock.calls[0]![1]!.body as string);
        if (humanCount > 0) {
          if (mode === "direct") {
            expect(body.customMetadata).toEqual({
              assistant_ui_message_id: "human-0",
            });
            expect(body).not.toHaveProperty("messageId");
          } else {
            expect(body.messageId).toBe("human-0");
            expect(body).not.toHaveProperty("customMetadata");
          }
        } else {
          expect(body).not.toHaveProperty("customMetadata");
          expect(body).not.toHaveProperty("messageId");
        }
      },
    );
  },
);

describe.each(["direct", "proxy", "proxy batch"] as const)(
  "%s tool outcomes",
  (mode) => {
    it.each(["error", "success"] as const)(
      "preserves %s through the runner request",
      async (status) => {
        mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));
        const stream = createAdkStream(
          mode === "direct"
            ? { api: "http://localhost:8000", appName: "app", userId: "user" }
            : { api: "/api/adk" },
        );
        const messages: AdkMessage[] = [
          {
            id: "result",
            type: "tool",
            name: "search",
            tool_call_id: "tc-1",
            content: "permission denied",
            status,
          },
        ];
        if (mode === "proxy batch")
          messages.push({ id: "human", type: "human", content: "continue" });
        const events = await stream(messages, makeConfig());
        for await (const event of events) expect(event).toBeUndefined();
        const body = JSON.parse(mockFetch.mock.calls[0]![1]!.body as string);
        const content =
          mode === "direct"
            ? body.newMessage
            : toAdkContent(
                await parseAdkRequest(
                  new Request("http://localhost/api/adk", {
                    method: "POST",
                    body: JSON.stringify(body),
                    headers: { "Content-Type": "application/json" },
                  }),
                ),
              );
        expect(content.parts[0]).toEqual({
          functionResponse: {
            id: "tc-1",
            name: "search",
            response:
              status === "error"
                ? { error: "permission denied" }
                : { result: "permission denied" },
          },
        });
      },
    );
  },
);

// ── Proxy mode ──

describe("createAdkStream - proxy mode", () => {
  it("aborts while dynamic headers are pending", async () => {
    const controller = new AbortController();
    const stream = createAdkStream({
      api: "/api/adk",
      headers: () => new Promise<Record<string, string>>(() => {}),
    });
    const events = await stream(
      [{ id: "m1", type: "human", content: "Hello" }],
      makeConfig({ abortSignal: controller.signal }),
    );

    const next = events.next();
    controller.abort();

    await expect(next).rejects.toBe(controller.signal.reason);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("accumulates snake_case image and file parts from SSE", async () => {
    const event = {
      id: "media",
      author: "agent",
      content: {
        parts: [
          { inline_data: { mime_type: "image/png", data: "aGVsbG8=" } },
          {
            file_data: {
              mime_type: "application/pdf",
              file_uri: "https://example.test/report.pdf",
            },
          },
        ],
      },
    };
    mockFetch.mockResolvedValueOnce(
      sseResponse(sseBody(`data: ${JSON.stringify(event)}\n\n`)),
    );
    const stream = createAdkStream({ api: "/api/adk" });
    const events = await stream(
      [{ id: "human", type: "human", content: "show files" }],
      makeConfig(),
    );
    const acc = new AdkEventAccumulator();
    for await (const item of events) acc.processEvent(item);
    expect(acc.getMessages()).toMatchObject([
      {
        content: [
          { type: "image", mimeType: "image/png", data: "aGVsbG8=" },
          {
            type: "file_url",
            mimeType: "application/pdf",
            url: "https://example.test/report.pdf",
          },
        ],
      },
    ]);
  });

  it("POSTs to the api URL directly", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));

    const stream = createAdkStream({ api: "/api/adk" });
    const messages: AdkMessage[] = [
      { id: "m1", type: "human", content: "Hello" },
    ];
    const config = makeConfig();
    const gen = await stream(messages, config);
    // drain
    for await (const _ of gen) {
      /* noop */
    }

    expect(mockFetch).toHaveBeenCalledOnce();
    const [url, init] = mockFetch.mock.calls[0]!;
    expect(url).toBe("/api/adk");
    expect(init?.method).toBe("POST");
    const body = JSON.parse(init?.body as string);
    expect(body).toMatchObject({ message: "Hello", sessionId: "session-1" });
    expect(config.initialize).toHaveBeenCalledOnce();
  });

  it("falls back to the remote thread ID for proxy sessions", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));
    const initialize = vi
      .fn()
      .mockResolvedValue({ remoteId: "remote-1", externalId: undefined });

    const stream = createAdkStream({ api: "/api/adk" });
    const gen = await stream(
      [{ id: "m1", type: "human", content: "Hello" }],
      makeConfig({ initialize }),
    );
    for await (const _ of gen) {
      /* noop */
    }

    const body = JSON.parse(mockFetch.mock.calls[0]![1]?.body as string);
    expect(body.sessionId).toBe("remote-1");
  });

  it("sends runConfig and checkpointId in proxy body", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));

    const stream = createAdkStream({ api: "/api/adk" });
    const gen = await stream(
      [{ id: "m1", type: "human", content: "Hi" }],
      makeConfig({ runConfig: { temp: 0.5 }, checkpointId: "cp-1" }),
    );
    for await (const _ of gen) {
      /* noop */
    }

    const body = JSON.parse(mockFetch.mock.calls[0]![1]?.body as string);
    expect(body.runConfig).toEqual({ temp: 0.5 });
    expect(body.checkpointId).toBe("cp-1");
  });

  it("sends a tool-result body when message type is tool", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));

    const stream = createAdkStream({ api: "/api/adk" });
    const messages: AdkMessage[] = [
      {
        id: "t1",
        type: "tool",
        content: '{"ok":true}',
        tool_call_id: "tc-1",
        name: "search",
        status: "success",
      },
    ];
    const gen = await stream(messages, makeConfig());
    for await (const _ of gen) {
      /* noop */
    }

    const body = JSON.parse(mockFetch.mock.calls[0]![1]?.body as string);
    expect(body.type).toBe("tool-result");
    expect(body.toolCallId).toBe("tc-1");
    expect(body.toolName).toBe("search");
    expect(body.result).toEqual({ ok: true });
    expect(body.isError).toBe(false);
  });

  it("sends parts when message has multimodal content", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));

    const stream = createAdkStream({ api: "/api/adk" });
    const messages: AdkMessage[] = [
      {
        id: "m1",
        type: "human",
        content: [
          { type: "text", text: "Look" },
          {
            type: "image",
            mimeType: "image/png",
            data: "abc",
            filename: "photo.png",
          },
        ],
      },
    ];
    const gen = await stream(messages, makeConfig());
    for await (const _ of gen) {
      /* noop */
    }

    const body = JSON.parse(mockFetch.mock.calls[0]![1]?.body as string);
    expect(body.parts).toHaveLength(2);
    expect(body.parts[0]).toEqual({ text: "Look" });
    expect(body.parts[1]).toEqual({
      inlineData: {
        mimeType: "image/png",
        data: "abc",
        displayName: "photo.png",
      },
    });
  });

  it("sends file parts as inlineData in proxy mode", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));

    const stream = createAdkStream({ api: "/api/adk" });
    const messages: AdkMessage[] = [
      {
        id: "m1",
        type: "human",
        content: [
          { type: "text", text: "see attached" },
          {
            type: "file",
            mimeType: "application/pdf",
            data: "JVBERi0xLjQK",
            filename: "report.pdf",
          },
        ],
      },
    ];
    const gen = await stream(messages, makeConfig());
    for await (const _ of gen) {
      /* noop */
    }

    const body = JSON.parse(mockFetch.mock.calls[0]![1]?.body as string);
    expect(body.parts).toHaveLength(2);
    expect(body.parts[1]).toEqual({
      inlineData: {
        mimeType: "application/pdf",
        data: "JVBERi0xLjQK",
        displayName: "report.pdf",
      },
    });
  });

  it("sends parts array when multiple messages are provided", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));

    const stream = createAdkStream({ api: "/api/adk" });
    const messages: AdkMessage[] = [
      {
        id: "t1",
        type: "tool",
        content: '{"cancelled":true}',
        tool_call_id: "tc-0",
        name: "cancel",
        status: "error",
      },
      { id: "m1", type: "human", content: "Hello" },
    ];
    const gen = await stream(messages, makeConfig());
    for await (const _ of gen) {
      /* noop */
    }

    const body = JSON.parse(mockFetch.mock.calls[0]![1]?.body as string);
    expect(body.parts).toBeDefined();
    expect(Array.isArray(body.parts)).toBe(true);
  });

  it("marks isError=true when tool status is error", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));

    const stream = createAdkStream({ api: "/api/adk" });
    const messages: AdkMessage[] = [
      {
        id: "t1",
        type: "tool",
        content: "failed",
        tool_call_id: "tc-1",
        name: "search",
        status: "error",
      },
    ];
    const gen = await stream(messages, makeConfig());
    for await (const _ of gen) {
      /* noop */
    }

    const body = JSON.parse(mockFetch.mock.calls[0]![1]?.body as string);
    expect(body.isError).toBe(true);
  });
});

// ── Direct mode ──

describe("createAdkStream - direct mode", () => {
  it("rejects direct mode with an empty appName", () => {
    expect(() =>
      createAdkStream({
        api: "http://localhost:8000",
        appName: "",
        userId: "user-1",
      }),
    ).toThrow('createAdkStream direct mode requires a non-empty "appName".');
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it.each([
    ["missing", undefined],
    ["empty", ""],
  ])("rejects direct mode with a %s userId", (_label, userId) => {
    expect(() =>
      createAdkStream({
        api: "http://localhost:8000",
        appName: "my-app",
        userId,
      }),
    ).toThrow(
      'createAdkStream direct mode requires "userId" when "appName" is provided.',
    );
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("waits for the session rewind before posting the replacement run", async () => {
    let resolve!: (response: Response) => void;
    const promise = new Promise<Response>((done) => {
      resolve = done;
    });
    mockFetch
      .mockReturnValueOnce(promise)
      .mockResolvedValueOnce(sseResponse(""));
    const stream = createAdkStream({
      api: "https://adk.test/base/",
      appName: "my app",
      userId: "user?1",
      headers: async () => ({ Authorization: "Bearer token" }),
    });
    const config = makeConfig({
      checkpointId: "inv-2",
      initialize: async () => ({ remoteId: "cloud-id", externalId: "s#1" }),
    });
    const gen = await stream(
      [{ type: "human", id: "edited", content: "new" }],
      config,
    );
    const next = gen.next();
    await vi.waitFor(() => expect(mockFetch).toHaveBeenCalledOnce());
    const [url, init] = mockFetch.mock.calls[0]!;
    expect(url).toBe(
      "https://adk.test/base/apps/my%20app/users/user%3F1/sessions/s%231/rewind",
    );
    expect(init).toMatchObject({
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer token",
      },
      signal: config.abortSignal,
    });
    expect(JSON.parse(init!.body as string)).toEqual({
      rewindBeforeInvocationId: "inv-2",
    });

    resolve(Response.json({ id: "s#1" }));
    await expect(next).resolves.toMatchObject({ done: true });
    const [runUrl, runInit] = mockFetch.mock.calls[1]!;
    expect(runUrl).toBe("https://adk.test/base/run_sse");
    expect(JSON.parse(runInit!.body as string)).toMatchObject({
      sessionId: "s#1",
      newMessage: { role: "user", parts: [{ text: "new" }] },
    });
  });

  it.each([
    ["edit", "camelCase"],
    ["reload", "camelCase"],
    ["edit", "snake_case"],
    ["reload", "snake_case"],
  ] as const)(
    "preserves a tool reply submitted with the original prompt on %s (%s)",
    async (replacement, casing) => {
      const toolReply = {
        functionResponse: {
          id: "call",
          name: "lookup",
          response: { result: 42 },
        },
      };
      const original = {
        id: "original",
        author: "user",
        ...(casing === "snake_case"
          ? {
              invocation_id: "i2",
              custom_metadata: { assistant_ui_message_id: "stored" },
              content: {
                parts: [
                  { function_response: toolReply.functionResponse },
                  { text: "question" },
                ],
              },
            }
          : {
              invocationId: "i2",
              content: { parts: [toolReply, { text: "question" }] },
            }),
      };
      mockFetch.mockImplementation(async (url) =>
        String(url).endsWith("/rewind")
          ? Response.json({
              events: [
                {
                  author: "user",
                  invocationId: "older",
                  content: { parts: "unavailable" },
                },
                original,
              ],
            })
          : sseResponse(""),
      );
      const stream = createAdkStream({
        api: "/adk",
        appName: "app",
        userId: "user",
      });
      const config = { ...makeConfig({ checkpointId: "i2" }), replacement };
      const gen = await stream(
        replacement === "edit"
          ? [{ type: "human", id: "edit", content: "edited" }]
          : [],
        config,
      );
      await gen.next();
      const run = mockFetch.mock.calls.find(([url]) => url === "/adk/run_sse");
      const body = JSON.parse(run![1]!.body as string);
      expect(body.newMessage.parts).toEqual([
        toolReply,
        { text: replacement === "edit" ? "edited" : "question" },
      ]);
      expect(body.customMetadata).toEqual({
        assistant_ui_message_id:
          replacement === "edit"
            ? "edit"
            : casing === "snake_case"
              ? "stored"
              : "original",
      });
    },
  );

  it("stops a direct replacement when the checkpoint lookup returned no invocation", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(""));
    const stream = createAdkStream({
      api: "/adk",
      appName: "app",
      userId: "user",
    });
    const config = { ...makeConfig(), replacement: "edit" as const };
    const gen = await stream(
      [{ id: "edit", type: "human", content: "edit" }],
      config,
    );
    await expect(gen.next()).rejects.toThrow(/invocation ID/);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("does not run when cancelled during the rewind", async () => {
    const controller = new AbortController();
    mockFetch.mockImplementation(async (url) => {
      if (String(url).endsWith("/rewind")) {
        controller.abort();
        return Response.json({ id: "session-1" });
      }
      return sseResponse("");
    });
    const stream = createAdkStream({
      api: "/adk",
      appName: "app",
      userId: "user",
    });
    const gen = await stream(
      [{ id: "edit", type: "human", content: "edit" }],
      makeConfig({ checkpointId: "i2", abortSignal: controller.signal }),
    );
    await expect(gen.next()).rejects.toMatchObject({ name: "AbortError" });
    expect(mockFetch).toHaveBeenCalledOnce();
  });

  it("cancels the unread replacement body when aborted during rewind", async () => {
    const controller = new AbortController();
    const cancel = vi.fn();
    const response = new Response(new ReadableStream({ cancel }));
    const json = vi.spyOn(response, "json");
    let finishRewind!: (response: Response) => void;
    mockFetch.mockReturnValueOnce(
      new Promise((resolve) => {
        finishRewind = resolve;
      }),
    );
    const stream = createAdkStream({
      api: "/adk",
      appName: "app",
      userId: "user",
    });
    const events = await stream(
      [],
      makeConfig({
        checkpointId: "i2",
        abortSignal: controller.signal,
      }),
    );

    const next = events.next();
    await vi.waitFor(() => expect(mockFetch).toHaveBeenCalledOnce());
    controller.abort();
    try {
      await expect(nextWithTimeout(next)).rejects.toBe(
        controller.signal.reason,
      );
    } finally {
      finishRewind(response);
    }
    await vi.waitFor(() => expect(cancel).toHaveBeenCalledOnce());
    expect(json).not.toHaveBeenCalled();
    expect(mockFetch).toHaveBeenCalledOnce();
  });

  it("aborts a pending rewind JSON read before the replacement run", async () => {
    const controller = new AbortController();
    const response = Response.json({});
    const json = vi
      .spyOn(response, "json")
      .mockImplementation(() => new Promise(() => {}));
    mockFetch.mockResolvedValueOnce(response);
    const stream = createAdkStream({
      api: "/adk",
      appName: "app",
      userId: "user",
    });
    const events = await stream(
      [],
      makeConfig({
        checkpointId: "i2",
        abortSignal: controller.signal,
      }),
    );

    const next = events.next();
    await vi.waitFor(() => expect(json).toHaveBeenCalledOnce());
    controller.abort();
    await expect(nextWithTimeout(next)).rejects.toBe(controller.signal.reason);
    expect(mockFetch).toHaveBeenCalledOnce();
  });

  it("stops a checkpointed run when the server rejects the rewind", async () => {
    mockFetch.mockImplementation(async (url) =>
      String(url).endsWith("/rewind")
        ? new Response(null, { status: 409, statusText: "Conflict" })
        : sseResponse(""),
    );
    const stream = createAdkStream({
      api: "/adk",
      appName: "app",
      userId: "user",
    });
    const gen = await stream(
      [{ type: "human", id: "edit", content: "edit" }],
      makeConfig({ checkpointId: "inv" }),
    );
    await expect(gen.next()).rejects.toThrow(/rewind.*409/);
    expect(mockFetch.mock.calls.map(([url]) => url)).toEqual([
      "/adk/apps/app/users/user/sessions/session-1/rewind",
    ]);
  });

  it("POSTs to /run_sse with ADK-native body", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));

    const stream = createAdkStream({
      api: "http://localhost:8000",
      appName: "my-app",
      userId: "user-1",
    });
    const gen = await stream(
      [{ id: "m1", type: "human", content: "Hello" }],
      makeConfig(),
    );
    for await (const _ of gen) {
      /* noop */
    }

    const [url, init] = mockFetch.mock.calls[0]!;
    expect(url).toBe("http://localhost:8000/run_sse");

    const body = JSON.parse(init?.body as string);
    expect(body.appName).toBe("my-app");
    expect(body.userId).toBe("user-1");
    expect(body.sessionId).toBe("session-1");
    expect(body.streaming).toBe(true);
    expect(body.newMessage).toMatchObject({
      role: "user",
      parts: [{ text: "Hello" }],
    });
  });

  it.each(["http://localhost:8000/", "http://localhost:8000//"])(
    "normalizes trailing slashes in the api URL: %s",
    async (api) => {
      mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));

      const stream = createAdkStream({
        api,
        appName: "my-app",
        userId: "user-1",
      });
      const gen = await stream(
        [{ id: "m1", type: "human", content: "Hello" }],
        makeConfig(),
      );
      for await (const _ of gen) {
        /* noop */
      }

      expect(mockFetch.mock.calls[0]![0]).toBe("http://localhost:8000/run_sse");
    },
  );

  it("calls config.initialize() to get the sessionId", async () => {
    const initialize = vi
      .fn()
      .mockResolvedValue({ remoteId: "r1", externalId: "s-42" });
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));

    const stream = createAdkStream({
      api: "http://localhost:8000",
      appName: "app",
      userId: "u",
    });
    const gen = await stream(
      [{ id: "m1", type: "human", content: "Hi" }],
      makeConfig({ initialize }),
    );
    for await (const _ of gen) {
      /* noop */
    }

    expect(initialize).toHaveBeenCalledOnce();
    const body = JSON.parse(mockFetch.mock.calls[0]![1]?.body as string);
    expect(body.sessionId).toBe("s-42");
  });

  it("converts tool messages to functionResponse parts", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));

    const stream = createAdkStream({
      api: "http://localhost:8000",
      appName: "app",
      userId: "u",
    });
    const messages: AdkMessage[] = [
      {
        id: "t1",
        type: "tool",
        content: '{"result":"ok"}',
        tool_call_id: "tc-1",
        name: "search",
      },
    ];
    const gen = await stream(messages, makeConfig());
    for await (const _ of gen) {
      /* noop */
    }

    const body = JSON.parse(mockFetch.mock.calls[0]![1]?.body as string);
    expect(body.newMessage.parts[0]).toMatchObject({
      functionResponse: {
        name: "search",
        id: "tc-1",
        response: { result: "ok" },
      },
    });
  });

  it("wraps non-JSON tool content in a function response object", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));

    const stream = createAdkStream({
      api: "http://localhost:8000",
      appName: "app",
      userId: "u",
    });
    const messages: AdkMessage[] = [
      {
        id: "t1",
        type: "tool",
        content: "not-json",
        tool_call_id: "tc-1",
        name: "search",
      },
    ];
    const gen = await stream(messages, makeConfig());
    for await (const _ of gen) {
      /* noop */
    }

    const body = JSON.parse(mockFetch.mock.calls[0]![1]?.body as string);
    expect(body.newMessage.parts[0].functionResponse.response).toEqual({
      result: "not-json",
    });
  });

  it.each([
    ["false", { result: false }],
    ["0", { result: 0 }],
    ["null", { result: null }],
    ['"done"', { result: "done" }],
    ["[1,2]", { results: [1, 2] }],
  ])(
    "wraps scalar or array tool result %s in direct mode",
    async (content, response) => {
      mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));

      const stream = createAdkStream({
        api: "http://localhost:8000",
        appName: "app",
        userId: "u",
      });
      const gen = await stream(
        [
          {
            id: "t1",
            type: "tool",
            content,
            tool_call_id: "tc-1",
            name: "search",
          },
        ],
        makeConfig(),
      );
      for await (const _ of gen) {
        /* noop */
      }

      const body = JSON.parse(mockFetch.mock.calls[0]![1]?.body as string);
      expect(body.newMessage.parts[0].functionResponse.response).toEqual(
        response,
      );
    },
  );

  it("sends empty text part when no messages provided", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));

    const stream = createAdkStream({
      api: "http://localhost:8000",
      appName: "app",
      userId: "u",
    });
    const gen = await stream([], makeConfig());
    for await (const _ of gen) {
      /* noop */
    }

    const body = JSON.parse(mockFetch.mock.calls[0]![1]?.body as string);
    expect(body.newMessage.parts).toEqual([{ text: "" }]);
  });
});

// ── SSE parsing ──

describe("createAdkStream - SSE parsing", () => {
  it.each([
    ["one initial BOM", ["\uFEFF"], ["e1", "e2"]],
    ["two initial BOMs", ["\uFEFF\uFEFF"], ["e2"]],
    ["two initial BOMs in separate chunks", ["\uFEFF", "\uFEFF"], ["e2"]],
  ] as const)(
    "strips only one initial BOM: %s",
    async (_, prefixes, expected) => {
      const first: AdkEvent = {
        id: "e1",
        content: { parts: [{ text: "first" }] },
      };
      const second: AdkEvent = {
        id: "e2",
        content: { parts: [{ text: "second" }] },
      };
      const text =
        `data: ${JSON.stringify(first)}\n\n` +
        `data: ${JSON.stringify(second)}\n\n`;
      const chunks = prefixes.map((prefix, index) =>
        index === prefixes.length - 1 ? `${prefix}${text}` : prefix,
      );
      mockFetch.mockResolvedValueOnce(sseResponse(sseBodyChunks(chunks)));

      const stream = createAdkStream({ api: "/api/adk" });
      const events = await stream(
        [{ id: "m1", type: "human", content: "Hi" }],
        makeConfig(),
      );
      const collected: AdkEvent[] = [];
      for await (const event of events) collected.push(event);

      expect(collected.map((event) => event.id)).toEqual(expected);
    },
  );

  it("parses data lines into AdkEvent objects", async () => {
    const events: AdkEvent[] = [
      { id: "e1", content: { parts: [{ text: "hello" }] } },
      { id: "e2", content: { parts: [{ text: "world" }] } },
    ];
    const text = events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join("");
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody(text)));

    const stream = createAdkStream({ api: "/api/adk" });
    const gen = await stream(
      [{ id: "m1", type: "human", content: "Hi" }],
      makeConfig(),
    );
    const collected: AdkEvent[] = [];
    for await (const evt of gen) {
      collected.push(evt);
    }

    expect(collected).toHaveLength(2);
    expect(collected[0]!.id).toBe("e1");
    expect(collected[1]!.id).toBe("e2");
  });

  it("forwards configurable SSE line and event limits", async () => {
    const event: AdkEvent = {
      id: "e1",
      content: { parts: [{ text: "x".repeat(64) }] },
    };
    const text = `data: ${JSON.stringify(event)}\n\n`;
    const consume = async (options: {
      maxStreamLineLength: number;
      maxStreamEventLength: number;
    }) => {
      mockFetch.mockResolvedValueOnce(sseResponse(sseBody(text)));
      const stream = createAdkStream({ api: "/api/adk", ...options });
      const gen = await stream(
        [{ id: "m1", type: "human", content: "Hi" }],
        makeConfig(),
      );
      const events: AdkEvent[] = [];
      for await (const parsedEvent of gen) events.push(parsedEvent);
      return events;
    };

    await expect(
      consume({ maxStreamLineLength: 32, maxStreamEventLength: 1_024 }),
    ).rejects.toThrow("SSE line exceeds maxLineLength");
    await expect(
      consume({ maxStreamLineLength: 1_024, maxStreamEventLength: 32 }),
    ).rejects.toThrow("SSE event exceeds maxEventLength");
    await expect(
      consume({ maxStreamLineLength: 1_024, maxStreamEventLength: 1_024 }),
    ).resolves.toEqual([event]);
  });

  it("releases the response reader when decoder limits are invalid", async () => {
    const cancel = vi.fn();
    const body = new ReadableStream<Uint8Array>({ cancel });
    mockFetch.mockResolvedValueOnce(sseResponse(body));
    const stream = createAdkStream({
      api: "/api/adk",
      maxStreamLineLength: 0,
    });
    const consume = async () => {
      const gen = await stream(
        [{ id: "m1", type: "human", content: "Hi" }],
        makeConfig(),
      );
      for await (const _event of gen) void _event;
    };

    await expect(consume()).rejects.toThrow(
      "maxLineLength must be a positive safe integer",
    );
    expect(cancel).toHaveBeenCalledOnce();
    expect(body.locked).toBe(false);
  });

  it.each(["{}", "null", "[]", '["event"]', '"event"'])(
    "rejects empty or non-object stream events: %s",
    async (payload) => {
      mockFetch.mockResolvedValueOnce(
        sseResponse(sseBody(`data: ${payload}\n\n`)),
      );

      const stream = createAdkStream({ api: "/api/adk" });
      const consume = async () => {
        const gen = await stream(
          [{ id: "m1", type: "human", content: "Hi" }],
          makeConfig(),
        );
        for await (const _event of gen) {
          void _event;
        }
      };

      await expect(consume()).rejects.toThrow(
        "Invalid ADK stream event: expected a non-empty object.",
      );
    },
  );

  it.each([
    [{ content: [] }, "content", "an object"],
    [{ content: { parts: 42 } }, "content.parts", "an array of objects"],
    [{ content: { parts: [null] } }, "content.parts", "an array of objects"],
  ])(
    "rejects malformed nested stream event content: %#",
    async (event, field, expectation) => {
      mockFetch.mockResolvedValueOnce(
        sseResponse(sseBody(`data: ${JSON.stringify(event)}\n\n`)),
      );

      const stream = createAdkStream({ api: "/api/adk" });
      const consume = async () => {
        const gen = await stream(
          [{ id: "m1", type: "human", content: "Hi" }],
          makeConfig(),
        );
        for await (const _event of gen) {
          void _event;
        }
      };

      await expect(consume()).rejects.toThrow(
        `Invalid ADK stream event: expected "${field}" to be ${expectation} when present.`,
      );
    },
  );

  it.each([
    [{ id: "e1", content: null }, undefined],
    [{ id: "e1", content: { role: "model", parts: null } }, { role: "model" }],
  ])(
    "accepts null optional nested stream event content: %#",
    async (event, expectedContent) => {
      mockFetch.mockResolvedValueOnce(
        sseResponse(sseBody(`data: ${JSON.stringify(event)}\n\n`)),
      );

      const stream = createAdkStream({ api: "/api/adk" });
      const gen = await stream(
        [{ id: "m1", type: "human", content: "Hi" }],
        makeConfig(),
      );
      const collected: AdkEvent[] = [];
      for await (const parsedEvent of gen) {
        collected.push(parsedEvent);
      }

      expect(collected).toHaveLength(1);
      expect(collected[0]!.content).toEqual(expectedContent);
    },
  );

  it("reports invalid JSON as an ADK stream event error", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody("data: not-json\n\n")));

    const stream = createAdkStream({ api: "/api/adk" });
    const gen = await stream(
      [{ id: "m1", type: "human", content: "Hi" }],
      makeConfig(),
    );

    await expect(gen.next()).rejects.toThrow(
      "Invalid ADK stream event: expected valid JSON.",
    );
  });

  it("preserves internal stream error events with an empty id", async () => {
    const event: AdkEvent = {
      id: "",
      errorCode: "STREAM_ERROR",
      errorMessage: "stream failed",
    };
    async function* failingEvents(): AsyncGenerator<never, void, undefined> {
      throw new Error(event.errorMessage);
    }
    mockFetch.mockResolvedValueOnce(adkEventStream(failingEvents()));

    const stream = createAdkStream({ api: "/api/adk" });
    const gen = await stream(
      [{ id: "m1", type: "human", content: "Hi" }],
      makeConfig(),
    );

    await expect(gen.next()).resolves.toEqual({ done: false, value: event });
  });

  it("normalizes id-less Python ADK error events", async () => {
    const event = {
      error: "ValueError: stream failed",
      error_details: "traceback",
    };
    mockFetch.mockResolvedValueOnce(
      sseResponse(sseBody(`data: ${JSON.stringify(event)}\n\n`)),
    );

    const stream = createAdkStream({ api: "/api/adk" });
    const gen = await stream(
      [{ id: "m1", type: "human", content: "Hi" }],
      makeConfig(),
    );

    await expect(gen.next()).resolves.toEqual({
      done: false,
      value: {
        ...event,
        errorMessage: event.error,
      },
    });
  });

  it.each([
    ["camel-case", { errorCode: "PROVIDER_ERROR" }],
    ["snake-case", { error_code: "PROVIDER_ERROR" }],
  ])("preserves %s provider error codes", async (_, providerError) => {
    const event = { error: "stream failed", ...providerError };
    mockFetch.mockResolvedValueOnce(
      sseResponse(sseBody(`data: ${JSON.stringify(event)}\n\n`)),
    );

    const stream = createAdkStream({ api: "/api/adk" });
    const gen = await stream(
      [{ id: "m1", type: "human", content: "Hi" }],
      makeConfig(),
    );

    await expect(gen.next()).resolves.toEqual({
      done: false,
      value: { ...event, errorMessage: event.error },
    });
  });

  it("normalizes numeric event ids", async () => {
    mockFetch.mockResolvedValueOnce(
      sseResponse(sseBody('data: {"id":123}\n\n')),
    );

    const stream = createAdkStream({ api: "/api/adk" });
    const gen = await stream(
      [{ id: "m1", type: "human", content: "Hi" }],
      makeConfig(),
    );

    await expect(gen.next()).resolves.toEqual({
      done: false,
      value: { id: "123" },
    });
  });

  it("rejects unsupported event id types", async () => {
    mockFetch.mockResolvedValueOnce(
      sseResponse(sseBody('data: {"id":true}\n\n')),
    );

    const stream = createAdkStream({ api: "/api/adk" });
    const gen = await stream(
      [{ id: "m1", type: "human", content: "Hi" }],
      makeConfig(),
    );

    await expect(gen.next()).rejects.toThrow(
      'Invalid ADK stream event: expected "id" to be a string or finite number when present.',
    );
  });

  it("accepts parameterized event-stream content types", async () => {
    const event: AdkEvent = { id: "e1" };
    mockFetch.mockResolvedValueOnce(
      sseResponse(
        sseBody(`data: ${JSON.stringify(event)}\n\n`),
        "Text/Event-Stream; charset=utf-8",
      ),
    );

    const stream = createAdkStream({ api: "/api/adk" });
    const gen = await stream(
      [{ id: "m1", type: "human", content: "Hi" }],
      makeConfig(),
    );
    const collected: AdkEvent[] = [];
    for await (const value of gen) collected.push(value);

    expect(collected).toEqual([event]);
  });

  it("skips :ok SSE comments", async () => {
    const text = `:ok\n\ndata: ${JSON.stringify({ id: "e1" })}\n\n`;
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody(text)));

    const stream = createAdkStream({ api: "/api/adk" });
    const gen = await stream(
      [{ id: "m1", type: "human", content: "Hi" }],
      makeConfig(),
    );
    const collected: AdkEvent[] = [];
    for await (const evt of gen) {
      collected.push(evt);
    }

    expect(collected).toHaveLength(1);
    expect(collected[0]!.id).toBe("e1");
  });

  it("parses data fields without a space after the colon", async () => {
    const text = `data:${JSON.stringify({ id: "e1" })}\n\n`;
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody(text)));

    const stream = createAdkStream({ api: "/api/adk" });
    const gen = await stream(
      [{ id: "m1", type: "human", content: "Hi" }],
      makeConfig(),
    );
    const collected: AdkEvent[] = [];
    for await (const evt of gen) {
      collected.push(evt);
    }

    expect(collected).toHaveLength(1);
    expect(collected[0]!.id).toBe("e1");
  });

  it("parses CR-delimited SSE events", async () => {
    const events: AdkEvent[] = [{ id: "e1" }, { id: "e2" }];
    const text = events.map((e) => `data: ${JSON.stringify(e)}\r\r`).join("");
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody(text)));

    const stream = createAdkStream({ api: "/api/adk" });
    const gen = await stream(
      [{ id: "m1", type: "human", content: "Hi" }],
      makeConfig(),
    );
    const collected: AdkEvent[] = [];
    for await (const evt of gen) {
      collected.push(evt);
    }

    expect(collected).toHaveLength(2);
    expect(collected[0]!.id).toBe("e1");
    expect(collected[1]!.id).toBe("e2");
  });

  it("emits CRLF-delimited SSE events before the response closes", async () => {
    const encoder = new TextEncoder();
    let controller!: ReadableStreamDefaultController<Uint8Array>;
    const body = new ReadableStream<Uint8Array>({
      start(nextController) {
        controller = nextController;
      },
    });
    mockFetch.mockResolvedValueOnce(sseResponse(body));

    const stream = createAdkStream({ api: "/api/adk" });
    const gen = await stream(
      [{ id: "m1", type: "human", content: "Hi" }],
      makeConfig(),
    );

    const first = gen.next();
    controller.enqueue(
      encoder.encode(`data: ${JSON.stringify({ id: "e1" })}\r`),
    );
    controller.enqueue(encoder.encode("\n\r\n"));

    await expect(nextWithTimeout(first)).resolves.toMatchObject({
      done: false,
      value: { id: "e1" },
    });

    controller.close();
  });

  it("handles partial chunks that split across reads", async () => {
    const event = { id: "e1", content: { parts: [{ text: "split" }] } };
    const fullText = `data: ${JSON.stringify(event)}\n\n`;
    const mid = Math.floor(fullText.length / 2);
    const chunk1 = fullText.slice(0, mid);
    const chunk2 = fullText.slice(mid);

    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(chunk1));
        controller.enqueue(encoder.encode(chunk2));
        controller.close();
      },
    });
    mockFetch.mockResolvedValueOnce(sseResponse(body));

    const stream = createAdkStream({ api: "/api/adk" });
    const gen = await stream(
      [{ id: "m1", type: "human", content: "Hi" }],
      makeConfig(),
    );
    const collected: AdkEvent[] = [];
    for await (const evt of gen) {
      collected.push(evt);
    }

    expect(collected).toHaveLength(1);
    expect(collected[0]!.id).toBe("e1");
  });

  it("parses CR-delimited events split across chunks", async () => {
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ id: "e1" })}\r`),
        );
        controller.enqueue(encoder.encode("\r"));
        controller.close();
      },
    });
    mockFetch.mockResolvedValueOnce(sseResponse(body));

    const stream = createAdkStream({ api: "/api/adk" });
    const gen = await stream(
      [{ id: "m1", type: "human", content: "Hi" }],
      makeConfig(),
    );
    const collected: AdkEvent[] = [];
    for await (const evt of gen) {
      collected.push(evt);
    }

    expect(collected).toHaveLength(1);
    expect(collected[0]!.id).toBe("e1");
  });

  it("handles remaining buffer at end of stream", async () => {
    // No trailing \n\n
    const event = { id: "e1" };
    const text = `data: ${JSON.stringify(event)}\n`;
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody(text)));

    const stream = createAdkStream({ api: "/api/adk" });
    const gen = await stream(
      [{ id: "m1", type: "human", content: "Hi" }],
      makeConfig(),
    );
    const collected: AdkEvent[] = [];
    for await (const evt of gen) {
      collected.push(evt);
    }

    expect(collected).toHaveLength(1);
    expect(collected[0]!.id).toBe("e1");
  });

  it("cancels the response body when iteration stops early", async () => {
    const cancel = vi.fn();
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ id: "e1" })}\n\n`),
        );
      },
      cancel,
    });
    mockFetch.mockResolvedValueOnce(sseResponse(body));

    const stream = createAdkStream({ api: "/api/adk" });
    const gen = await stream(
      [{ id: "m1", type: "human", content: "Hi" }],
      makeConfig(),
    );

    for await (const _event of gen) {
      break;
    }

    expect(cancel).toHaveBeenCalledOnce();
  });

  it("does not surface cancellation errors on early exit", async () => {
    const encoder = new TextEncoder();
    let controller!: ReadableStreamDefaultController<Uint8Array>;
    const body = new ReadableStream<Uint8Array>({
      start(streamController) {
        controller = streamController;
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ id: "e1" })}\n\n`),
        );
      },
    });
    mockFetch.mockResolvedValueOnce(sseResponse(body));

    const stream = createAdkStream({ api: "/api/adk" });
    const gen = await stream(
      [{ id: "m1", type: "human", content: "Hi" }],
      makeConfig(),
    );

    const consume = async () => {
      for await (const _event of gen) {
        controller.error(new Error("stream failed"));
        break;
      }
    };

    await expect(consume()).resolves.toBeUndefined();
  });
});

// ── Error handling ──

describe("createAdkStream - error handling", () => {
  it("throws when response is not ok", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response("Not found", { status: 404, statusText: "Not Found" }),
    );

    const stream = createAdkStream({ api: "/api/adk" });
    await expect(async () => {
      const gen = await stream(
        [{ id: "m1", type: "human", content: "Hi" }],
        makeConfig(),
      );
      for await (const _ of gen) {
        /* noop */
      }
    }).rejects.toThrow("ADK request failed: 404 Not Found");
  });

  it("rejects successful HTML responses and cancels their body", async () => {
    const cancelBody = vi.fn();
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("<html>Sign in</html>"));
      },
      cancel: cancelBody,
    });
    mockFetch.mockResolvedValueOnce(
      sseResponse(body, "text/html; charset=utf-8"),
    );

    const stream = createAdkStream({ api: "/api/adk" });
    await expect(async () => {
      const gen = await stream(
        [{ id: "m1", type: "human", content: "Hi" }],
        makeConfig(),
      );
      for await (const _ of gen) {
        /* noop */
      }
    }).rejects.toThrow(
      'Expected ADK stream response Content-Type "text/event-stream", received "text/html; charset=utf-8"',
    );
    expect(cancelBody).toHaveBeenCalledOnce();
  });

  it("rejects successful responses without a content type", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody(""), null));

    const stream = createAdkStream({ api: "/api/adk" });
    await expect(async () => {
      const gen = await stream(
        [{ id: "m1", type: "human", content: "Hi" }],
        makeConfig(),
      );
      for await (const _ of gen) {
        /* noop */
      }
    }).rejects.toThrow(
      'Expected ADK stream response Content-Type "text/event-stream", received no Content-Type header',
    );
  });

  it("rejects event-stream responses without a body", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(null));

    const stream = createAdkStream({ api: "/api/adk" });
    await expect(async () => {
      const gen = await stream(
        [{ id: "m1", type: "human", content: "Hi" }],
        makeConfig(),
      );
      for await (const _ of gen) {
        /* noop */
      }
    }).rejects.toThrow("Expected ADK stream response body, received no body");
  });

  it("rejects non-standard responses with an undefined body", async () => {
    const response = sseResponse(null);
    Object.defineProperty(response, "body", { value: undefined });
    mockFetch.mockResolvedValueOnce(response);

    const stream = createAdkStream({ api: "/api/adk" });
    await expect(async () => {
      const gen = await stream(
        [{ id: "m1", type: "human", content: "Hi" }],
        makeConfig(),
      );
      for await (const _ of gen) {
        /* noop */
      }
    }).rejects.toThrow("Expected ADK stream response body, received no body");
  });
});

// ── Headers ──

describe("createAdkStream - headers", () => {
  it("sends static headers", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));

    const stream = createAdkStream({
      api: "/api/adk",
      headers: { Authorization: "Bearer tok" },
    });
    const gen = await stream(
      [{ id: "m1", type: "human", content: "Hi" }],
      makeConfig(),
    );
    for await (const _ of gen) {
      /* noop */
    }

    const headers = mockFetch.mock.calls[0]![1]?.headers as Record<
      string,
      string
    >;
    expect(headers.Authorization).toBe("Bearer tok");
    expect(headers["Content-Type"]).toBe("application/json");
  });

  it("resolves async dynamic headers", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));

    const stream = createAdkStream({
      api: "/api/adk",
      headers: async () => ({ "X-Async": "yes" }),
    });
    const gen = await stream(
      [{ id: "m1", type: "human", content: "Hi" }],
      makeConfig(),
    );
    for await (const _ of gen) {
      /* noop */
    }

    const headers = mockFetch.mock.calls[0]![1]?.headers as Record<
      string,
      string
    >;
    expect(headers["X-Async"]).toBe("yes");
  });

  it("sends no extra headers when headers option is undefined", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));

    const stream = createAdkStream({ api: "/api/adk" });
    const gen = await stream(
      [{ id: "m1", type: "human", content: "Hi" }],
      makeConfig(),
    );
    for await (const _ of gen) {
      /* noop */
    }

    const headers = mockFetch.mock.calls[0]![1]?.headers as Record<
      string,
      string
    >;
    expect(Object.keys(headers)).toEqual(["Content-Type"]);
  });
});

// ── AbortSignal ──

describe("createAdkStream - AbortSignal", () => {
  it("forwards the AbortSignal to fetch", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));

    const controller = new AbortController();
    const stream = createAdkStream({ api: "/api/adk" });
    const gen = await stream(
      [{ id: "m1", type: "human", content: "Hi" }],
      makeConfig({ abortSignal: controller.signal }),
    );
    for await (const _ of gen) {
      /* noop */
    }

    expect(mockFetch.mock.calls[0]![1]?.signal).toBe(controller.signal);
  });
});

// ── Content conversion helpers ──

describe("createAdkStream - content conversion", () => {
  it("converts reasoning content parts to thought parts in direct mode", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));

    const stream = createAdkStream({
      api: "http://localhost:8000",
      appName: "app",
      userId: "u",
    });
    const messages: AdkMessage[] = [
      {
        id: "m1",
        type: "human",
        content: [{ type: "reasoning", text: "thinking..." }],
      },
    ];
    const gen = await stream(messages, makeConfig());
    for await (const _ of gen) {
      /* noop */
    }

    const body = JSON.parse(mockFetch.mock.calls[0]![1]?.body as string);
    expect(body.newMessage.parts[0]).toEqual({
      text: "thinking...",
      thought: true,
    });
  });

  it("converts image_url content parts to fileData in direct mode", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));

    const stream = createAdkStream({
      api: "http://localhost:8000",
      appName: "app",
      userId: "u",
    });
    const messages: AdkMessage[] = [
      {
        id: "m1",
        type: "human",
        content: [
          {
            type: "image_url",
            url: "https://example.com/img.png",
            filename: "photo.png",
          },
        ],
      },
    ];
    const gen = await stream(messages, makeConfig());
    for await (const _ of gen) {
      /* noop */
    }

    const body = JSON.parse(mockFetch.mock.calls[0]![1]?.body as string);
    expect(body.newMessage.parts[0]).toEqual({
      fileData: {
        fileUri: "https://example.com/img.png",
        displayName: "photo.png",
      },
    });
  });

  it("converts an unnamed image_url part without a displayName in direct mode", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));

    const stream = createAdkStream({
      api: "http://localhost:8000",
      appName: "app",
      userId: "u",
    });
    const messages: AdkMessage[] = [
      {
        id: "m1",
        type: "human",
        content: [{ type: "image_url", url: "https://example.com/img.png" }],
      },
    ];
    const gen = await stream(messages, makeConfig());
    for await (const _ of gen) {
      /* noop */
    }

    const body = JSON.parse(mockFetch.mock.calls[0]![1]?.body as string);
    expect(body.newMessage.parts[0]).toEqual({
      fileData: { fileUri: "https://example.com/img.png" },
    });
  });

  it("converts file content parts to inlineData in direct mode", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));

    const stream = createAdkStream({
      api: "http://localhost:8000",
      appName: "app",
      userId: "u",
    });
    const messages: AdkMessage[] = [
      {
        id: "m1",
        type: "human",
        content: [
          {
            type: "file",
            mimeType: "application/pdf",
            data: "JVBERi0xLjQK",
            filename: "report.pdf",
          },
        ],
      },
    ];
    const gen = await stream(messages, makeConfig());
    for await (const _ of gen) {
      /* noop */
    }

    const body = JSON.parse(mockFetch.mock.calls[0]![1]?.body as string);
    expect(body.newMessage.parts[0]).toEqual({
      inlineData: {
        mimeType: "application/pdf",
        data: "JVBERi0xLjQK",
        displayName: "report.pdf",
      },
    });
  });

  it("converts file_url content parts to fileData with mimeType in direct mode", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));

    const stream = createAdkStream({
      api: "http://localhost:8000",
      appName: "app",
      userId: "u",
    });
    const messages: AdkMessage[] = [
      {
        id: "m1",
        type: "human",
        content: [
          {
            type: "file_url",
            url: "gs://bucket/report.pdf",
            mimeType: "application/pdf",
            filename: "report.pdf",
          },
        ],
      },
    ];
    const gen = await stream(messages, makeConfig());
    for await (const _ of gen) {
      /* noop */
    }

    const body = JSON.parse(mockFetch.mock.calls[0]![1]?.body as string);
    expect(body.newMessage.parts[0]).toEqual({
      fileData: {
        fileUri: "gs://bucket/report.pdf",
        mimeType: "application/pdf",
        displayName: "report.pdf",
      },
    });
  });

  it("converts code content parts to executableCode", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));

    const stream = createAdkStream({
      api: "http://localhost:8000",
      appName: "app",
      userId: "u",
    });
    const messages: AdkMessage[] = [
      {
        id: "m1",
        type: "human",
        content: [{ type: "code", code: "print(1)", language: "python" }],
      },
    ];
    const gen = await stream(messages, makeConfig());
    for await (const _ of gen) {
      /* noop */
    }

    const body = JSON.parse(mockFetch.mock.calls[0]![1]?.body as string);
    expect(body.newMessage.parts[0]).toEqual({
      executableCode: { code: "print(1)", language: "python" },
    });
  });

  it("converts code_result content parts to codeExecutionResult", async () => {
    mockFetch.mockResolvedValueOnce(sseResponse(sseBody("")));

    const stream = createAdkStream({
      api: "http://localhost:8000",
      appName: "app",
      userId: "u",
    });
    const messages: AdkMessage[] = [
      {
        id: "m1",
        type: "human",
        content: [{ type: "code_result", output: "1", outcome: "OUTCOME_OK" }],
      },
    ];
    const gen = await stream(messages, makeConfig());
    for await (const _ of gen) {
      /* noop */
    }

    const body = JSON.parse(mockFetch.mock.calls[0]![1]?.body as string);
    expect(body.newMessage.parts[0]).toEqual({
      codeExecutionResult: { output: "1", outcome: "OUTCOME_OK" },
    });
  });
});

describe("proxy rewind acknowledgement", () => {
  const replace = async (onRewind: () => void, checkpointId?: string) => {
    const stream = createAdkStream({ api: "/api/adk" });
    const events = await stream([], {
      ...makeConfig({ checkpointId }),
      replacement: "reload",
      onRewind,
    });
    return events.next();
  };
  it("accepts legacy proxy events without reporting an explicit rewind", async () => {
    mockFetch.mockResolvedValueOnce(
      sseResponse(sseBody('data: {"id":"legacy"}\n\n')),
    );
    const onRewind = vi.fn();
    await expect(replace(onRewind, "turn")).resolves.toMatchObject({
      value: { id: "legacy" },
    });
    expect(onRewind).not.toHaveBeenCalled();
  });

  it("confirms a checkpoint even without a replacement discriminator", async () => {
    const response = sseResponse(sseBody(""));
    response.headers.set("x-assistant-ui-adk-rewound", "1");
    mockFetch.mockResolvedValueOnce(response);
    const onRewind = vi.fn();
    const events = await createAdkStream({ api: "/api/adk" })([], {
      ...makeConfig({ checkpointId: "turn" }),
      onRewind,
    });
    await events.next();
    expect(onRewind).toHaveBeenCalledOnce();
  });
  it("requires a checkpoint before submitting a replacement", async () => {
    await expect(replace(vi.fn())).rejects.toThrow(/invocation ID/);
    expect(mockFetch).not.toHaveBeenCalled();
  });
  it.each(["text/plain", "text/event-stream"])(
    "rejects an unconfirmed %s response without discarding rollback",
    async (type) => {
      const onRewind = vi.fn();
      const cancel = vi.fn();
      const response = sseResponse(new ReadableStream({ cancel }), type);
      response.headers.set(
        "x-assistant-ui-adk-rewound",
        type === "text/plain" ? "1" : "0",
      );
      mockFetch.mockResolvedValueOnce(response);
      await expect(replace(onRewind, "turn")).rejects.toThrow();
      expect(onRewind).not.toHaveBeenCalled();
      expect(cancel).toHaveBeenCalledOnce();
    },
  );
  it("releases rollback on explicit confirmation before the first event", async () => {
    const response = sseResponse(sseBody("data: invalid\n\n"));
    response.headers.set("x-assistant-ui-adk-rewound", "1");
    mockFetch.mockResolvedValueOnce(response);
    const onRewind = vi.fn();
    await expect(replace(onRewind, "turn")).rejects.toThrow(
      /Invalid ADK stream/,
    );
    expect(onRewind).toHaveBeenCalledOnce();
    expect(
      JSON.parse(mockFetch.mock.calls[0]![1]!.body as string),
    ).toMatchObject({ replacement: "reload", checkpointId: "turn" });
  });
});

it.each(["edit", "reload"] as const)(
  "retries a lost proxy %s acknowledgement without running twice",
  async (action) => {
    let events = ["previous", "turn", "discarded"].map((id) => ({
      invocationId: id,
      id,
      author: "user",
      content: { parts: [{ text: id }] },
    }));
    const run = vi.fn();
    const answer = {
      id: "new",
      author: "agent",
      content: { parts: [{ text: "answer" }] },
    };
    let committed: string | undefined;
    const route = createAdkApiRoute({
      runner: {
        runAsync: vi.fn(),
        async runFromCheckpoint({
          userId,
          sessionId,
          checkpointId,
          replacement,
          input,
          prepare,
        }) {
          const key = JSON.stringify([
            userId,
            sessionId,
            checkpointId,
            replacement,
            input,
          ]);
          if (!committed) {
            const args = prepare({ events });
            events = events.slice(
              0,
              events.findIndex((e) => e.invocationId === checkpointId),
            );
            run(
              events.map((e) => e.id),
              args.newMessage,
            );
            committed = key;
          } else if (key !== committed)
            throw new Error("conflicting replacement");
          return (async function* () {
            yield answer;
          })();
        },
      },
      userId: "user",
      sessionId: "session-1",
    });
    const post = async (url: RequestInfo | URL, init?: RequestInit) =>
      route(new Request(String(url), init));
    mockFetch
      .mockImplementationOnce(async (url, init) => {
        const response = await post(url, init);
        await response.body?.cancel();
        throw new Error("connection lost");
      })
      .mockImplementation(post);
    const onRewind = vi.fn();
    const stream = createAdkStream({ api: "https://example.test/api/adk" });
    let attempt = 0;
    const retry = async (checkpointId = "turn") => {
      const messages: AdkMessage[] =
        action === "edit"
          ? [{ id: "attempt-" + ++attempt, type: "human", content: "new text" }]
          : [];
      const response = await stream(messages, {
        ...makeConfig({ checkpointId }),
        replacement: action,
        onRewind,
      });
      const result = [];
      for await (const event of response) result.push(event.id);
      return result;
    };
    await expect(retry()).rejects.toThrow("connection lost");
    expect(onRewind).not.toHaveBeenCalled();
    await expect(retry()).resolves.toEqual(["new"]);
    await expect(retry("other")).rejects.toThrow("conflicting replacement");
    expect(onRewind).toHaveBeenCalledOnce();
    expect(run).toHaveBeenCalledExactlyOnceWith(["previous"], {
      role: "user",
      parts: [{ text: action === "edit" ? "new text" : "turn" }],
    });
  },
);
