import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { A2AClient, A2AError } from "./A2AClient";
import type { A2AMessage, A2AStreamEvent } from "./types";

// --- Fetch mock helpers ---

function mockFetchResponse(body: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    statusText: ok ? "OK" : "Error",
    headers: new Headers(),
    json: vi.fn().mockResolvedValue(body),
  } as unknown as Response;
}

function mockSSETextResponse(
  text: string | string[],
  contentType: string | null = "text/event-stream",
): Response {
  const encoder = new TextEncoder();
  const chunks = (Array.isArray(text) ? text : [text]).map((chunk) =>
    encoder.encode(chunk),
  );
  let index = 0;
  const headers = new Headers();
  if (contentType !== null) headers.set("content-type", contentType);

  return {
    ok: true,
    status: 200,
    statusText: "OK",
    headers,
    body: {
      getReader: () => ({
        read: vi.fn().mockImplementation(() => {
          if (index < chunks.length) {
            return Promise.resolve({
              done: false,
              value: chunks[index++],
            });
          }
          return Promise.resolve({ done: true, value: undefined });
        }),
        releaseLock: vi.fn(),
        cancel: vi.fn(async () => {}),
      }),
    },
  } as unknown as Response;
}

function mockSSEResponse(
  lines: string[],
  contentType: string | null = "text/event-stream",
): Response {
  return mockSSETextResponse(lines.join("\n"), contentType);
}

const userMessage: A2AMessage = {
  messageId: "msg-1",
  role: "user",
  parts: [{ text: "Hello" }],
};

describe("A2AClient", () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  let client: A2AClient;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    client = new A2AClient({ baseUrl: "https://agent.test" });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // --- Headers ---

  describe("headers", () => {
    it("sends A2A-Version header", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          task: { id: "t1", status: { state: "completed" } },
        }),
      );

      await client.sendMessage(userMessage);

      const [, init] = fetchMock.mock.calls[0]!;
      expect(init.headers["A2A-Version"]).toBe("1.0");
    });

    it("sends application/a2a+json content type for POST", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          task: { id: "t1", status: { state: "completed" } },
        }),
      );

      await client.sendMessage(userMessage);

      const [, init] = fetchMock.mock.calls[0]!;
      expect(init.headers["Content-Type"]).toBe("application/a2a+json");
    });

    it("does not send Content-Type for GET requests", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          name: "Test",
          description: "desc",
          version: "1.0",
          supportedInterfaces: [],
          capabilities: {},
          defaultInputModes: [],
          defaultOutputModes: [],
          skills: [],
        }),
      );

      await client.getAgentCard();

      const [, init] = fetchMock.mock.calls[0]!;
      expect(init.headers["Content-Type"]).toBeUndefined();
    });

    it("sends A2A-Extensions header when extensions configured", async () => {
      const extClient = new A2AClient({
        baseUrl: "https://agent.test",
        extensions: ["urn:ext:one", "urn:ext:two"],
      });

      fetchMock.mockResolvedValue(
        mockFetchResponse({
          task: { id: "t1", status: { state: "completed" } },
        }),
      );

      await extClient.sendMessage(userMessage);

      const [, init] = fetchMock.mock.calls[0]!;
      expect(init.headers["A2A-Extensions"]).toBe("urn:ext:one, urn:ext:two");
    });

    it("supports dynamic headers via function", async () => {
      const dynamicClient = new A2AClient({
        baseUrl: "https://agent.test",
        headers: () => ({ Authorization: "Bearer tok123" }),
      });

      fetchMock.mockResolvedValue(
        mockFetchResponse({
          task: { id: "t1", status: { state: "completed" } },
        }),
      );

      await dynamicClient.sendMessage(userMessage);

      const [, init] = fetchMock.mock.calls[0]!;
      expect(init.headers.Authorization).toBe("Bearer tok123");
    });

    it("aborts a request while dynamic headers are pending", async () => {
      const dynamicClient = new A2AClient({
        baseUrl: "https://agent.test",
        headers: () => new Promise<Record<string, string>>(() => {}),
      });
      const controller = new AbortController();
      const reason = new Error("cancelled");

      const request = dynamicClient.sendMessage(
        userMessage,
        undefined,
        undefined,
        controller.signal,
      );
      controller.abort(reason);

      await expect(request).rejects.toBe(reason);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it("aborts a stream while dynamic headers are pending", async () => {
      const dynamicClient = new A2AClient({
        baseUrl: "https://agent.test",
        headers: () => new Promise<Record<string, string>>(() => {}),
      });
      const controller = new AbortController();
      const reason = new Error("cancelled");
      const stream = dynamicClient.streamMessage(
        userMessage,
        undefined,
        undefined,
        controller.signal,
      );

      const next = stream.next();
      controller.abort(reason);

      await expect(next).rejects.toBe(reason);
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe("fetchOptions", () => {
    it("applies fetchOptions to all request types", async () => {
      const fetchOptionsClient = new A2AClient({
        baseUrl: "https://agent.test",
        fetchOptions: { credentials: "include" },
      });

      fetchMock
        .mockResolvedValueOnce(
          mockFetchResponse({
            task: { id: "t1", status: { state: "completed" } },
          }),
        )
        .mockResolvedValueOnce(
          mockFetchResponse({
            name: "Test Agent",
            description: "A test",
            version: "1.0",
            supportedInterfaces: [],
            capabilities: {},
            defaultInputModes: [],
            defaultOutputModes: [],
            skills: [],
          }),
        )
        .mockResolvedValueOnce(
          mockSSEResponse([
            `data: ${JSON.stringify({ status_update: { task_id: "t1", context_id: "ctx-1", status: { state: "TASK_STATE_WORKING" } } })}`,
            "",
            "",
          ]),
        )
        .mockResolvedValueOnce(
          mockSSEResponse([
            `data: ${JSON.stringify({ status_update: { task_id: "t1", context_id: "ctx-1", status: { state: "TASK_STATE_WORKING" } } })}`,
            "",
            "",
          ]),
        )
        .mockResolvedValueOnce({
          ok: true,
          status: 204,
          statusText: "No Content",
          headers: new Headers(),
        });

      await fetchOptionsClient.sendMessage(userMessage);
      await fetchOptionsClient.getAgentCard();
      for await (const _ of fetchOptionsClient.streamMessage(userMessage)) {
        void _;
      }
      for await (const _ of fetchOptionsClient.subscribeToTask("t1")) {
        void _;
      }
      await fetchOptionsClient.deleteTaskPushNotificationConfig("t1", "pnc-1");

      for (const [, init] of fetchMock.mock.calls) {
        expect(init.credentials).toBe("include");
      }
    });

    it("strips internally-managed fields even when smuggled via cast", async () => {
      const smuggledSignal = new AbortController().signal;
      const fetchOptionsClient = new A2AClient({
        baseUrl: "https://agent.test",
        fetchOptions: {
          method: "GET",
          headers: { "X-Injected": "1" },
          body: "smuggled",
          signal: smuggledSignal,
        } as RequestInit,
      });

      fetchMock
        .mockResolvedValueOnce(
          mockFetchResponse({
            task: { id: "t1", status: { state: "completed" } },
          }),
        )
        .mockResolvedValueOnce(
          mockFetchResponse({
            name: "Test",
            description: "desc",
            version: "1.0",
            supportedInterfaces: [],
            capabilities: {},
            defaultInputModes: [],
            defaultOutputModes: [],
            skills: [],
          }),
        );

      await fetchOptionsClient.sendMessage(userMessage);
      await fetchOptionsClient.getAgentCard();

      for (const [, init] of fetchMock.mock.calls) {
        expect(init.headers["X-Injected"]).toBeUndefined();
        expect(init.body).not.toBe("smuggled");
        expect(init.signal).not.toBe(smuggledSignal);
      }

      expect(fetchMock.mock.calls[0]![1].method).toBe("POST");
      expect(fetchMock.mock.calls[0]![1].headers["Content-Type"]).toBe(
        "application/a2a+json",
      );
      expect(fetchMock.mock.calls[1]![1].method).toBeUndefined();
    });
  });

  // --- Tenant ---

  describe("tenant", () => {
    it("prepends tenant to URL path", async () => {
      const tenantClient = new A2AClient({
        baseUrl: "https://agent.test",
        tenant: "my-org",
      });

      fetchMock.mockResolvedValue(
        mockFetchResponse({
          task: { id: "t1", status: { state: "completed" } },
        }),
      );

      await tenantClient.sendMessage(userMessage);

      const [url] = fetchMock.mock.calls[0]!;
      expect(url).toBe("https://agent.test/my-org/message:send");
    });
  });

  // --- basePath ---

  describe("basePath", () => {
    it("prepends basePath to API endpoint URLs", async () => {
      const basePathClient = new A2AClient({
        baseUrl: "https://agent.test",
        basePath: "/v1",
      });

      fetchMock.mockResolvedValue(
        mockFetchResponse({
          task: { id: "t1", status: { state: "completed" } },
        }),
      );

      await basePathClient.sendMessage(userMessage);

      const [url] = fetchMock.mock.calls[0]!;
      expect(url).toBe("https://agent.test/v1/message:send");
    });

    it("does not apply basePath to agent card discovery URL", async () => {
      const basePathClient = new A2AClient({
        baseUrl: "https://agent.test",
        basePath: "/v1",
      });

      fetchMock.mockResolvedValue(
        mockFetchResponse({
          name: "Test",
          description: "desc",
          version: "1.0",
          supportedInterfaces: [],
          capabilities: {},
          defaultInputModes: [],
          defaultOutputModes: [],
          skills: [],
        }),
      );

      await basePathClient.getAgentCard();

      const [url] = fetchMock.mock.calls[0]!;
      expect(url).toBe("https://agent.test/.well-known/agent-card.json");
    });

    it("normalizes basePath without leading slash", async () => {
      const basePathClient = new A2AClient({
        baseUrl: "https://agent.test",
        basePath: "v1",
      });

      fetchMock.mockResolvedValue(
        mockFetchResponse({
          task: { id: "t1", status: { state: "completed" } },
        }),
      );

      await basePathClient.sendMessage(userMessage);

      const [url] = fetchMock.mock.calls[0]!;
      expect(url).toBe("https://agent.test/v1/message:send");
    });

    it("combines basePath and tenant", async () => {
      const combinedClient = new A2AClient({
        baseUrl: "https://agent.test",
        basePath: "/v1",
        tenant: "my-org",
      });

      fetchMock.mockResolvedValue(
        mockFetchResponse({
          task: { id: "t1", status: { state: "completed" } },
        }),
      );

      await combinedClient.sendMessage(userMessage);

      const [url] = fetchMock.mock.calls[0]!;
      expect(url).toBe("https://agent.test/v1/my-org/message:send");
    });
  });

  // --- sendMessage ---

  describe("sendMessage", () => {
    it("sends POST to /message:send with wire-format role", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          task: { id: "t1", status: { state: "completed" } },
        }),
      );

      await client.sendMessage(userMessage);

      const [url, init] = fetchMock.mock.calls[0]!;
      expect(url).toBe("https://agent.test/message:send");
      expect(init.method).toBe("POST");

      const body = JSON.parse(init.body);
      expect(body.message.role).toBe("ROLE_USER");
      expect(body.message.messageId).toBe("msg-1");
    });

    it("sends 'parts' per A2A v1.0 spec (gRPC + JSON-RPC unified in a2aproject/A2A#1100)", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          task: { id: "t1", status: { state: "completed" } },
        }),
      );

      await client.sendMessage(userMessage);

      const body = JSON.parse(fetchMock.mock.calls[0]![1].body);
      expect(body.message.parts).toEqual([{ text: "Hello" }]);
      expect(body.message.content).toBeUndefined();
    });

    it("unwraps task from SendMessageResponse", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          task: {
            id: "t1",
            status: { state: "TASK_STATE_COMPLETED" },
          },
        }),
      );

      const result = await client.sendMessage(userMessage);
      expect((result as any).id).toBe("t1");
      expect((result as any).status.state).toBe("completed");
    });

    it("unwraps message from SendMessageResponse", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          message: {
            messageId: "m2",
            role: "ROLE_AGENT",
            parts: [{ text: "Hi" }],
          },
        }),
      );

      const result = await client.sendMessage(userMessage);
      expect((result as any).messageId).toBe("m2");
      expect((result as any).role).toBe("agent");
    });

    it.each([
      ["an empty object", {}],
      ["a malformed task", { task: {} }],
      [
        "a task with an unknown state",
        { task: { id: "t1", status: { state: "typo" } } },
      ],
      ["a malformed message", { message: {} }],
      [
        "a message with a malformed part",
        {
          message: {
            messageId: "m2",
            role: "agent",
            parts: [null],
          },
        },
      ],
      [
        "a message with an unknown role",
        {
          message: {
            messageId: "m2",
            role: "banana",
            parts: [{ text: "Hi" }],
          },
        },
      ],
    ])("rejects %s returned with a successful status", async (_name, body) => {
      fetchMock.mockResolvedValue(mockFetchResponse(body));

      await expect(client.sendMessage(userMessage)).rejects.toThrow(
        "Invalid A2A message:send response: expected a valid task or message payload.",
      );
    });

    it.each([
      ["text", { invalid: true }],
      ["raw", 42],
      ["url", false],
      ["filename", []],
      ["mediaType", {}],
      ["metadata", []],
    ])("rejects a message part with malformed %s", async (field, value) => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          message: {
            messageId: "m2",
            role: "agent",
            parts: [{ [field]: value }],
          },
        }),
      );

      await expect(client.sendMessage(userMessage)).rejects.toThrow(
        "Invalid A2A message:send response: expected a valid task or message payload.",
      );
    });

    it("normalizes null optional message-part fields", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          message: {
            messageId: "m2",
            role: "agent",
            parts: [
              {
                text: null,
                raw: null,
                url: null,
                data: null,
                metadata: null,
                filename: null,
                mediaType: null,
              },
            ],
          },
        }),
      );

      const result = await client.sendMessage(userMessage);

      expect((result as A2AMessage).parts).toEqual([{ data: null }]);
    });

    it.each([
      [
        "status message",
        {
          status: {
            state: "completed",
            message: { parts: [{ text: { invalid: true } }] },
          },
        },
      ],
      ["null history entry", { history: [null] }],
      ["null artifact", { artifacts: [null] }],
      ["non-object artifact", { artifacts: ["bad"] }],
      ["array artifact", { artifacts: [[]] }],
      ["history message", { history: [{ parts: [{ raw: 42 }] }] }],
      ["artifact", { artifacts: [{ parts: [{ metadata: [] }] }] }],
      ["non-array artifacts", { artifacts: "bad" }],
      ["non-array history", { history: {} }],
      ["history role", { history: [{ role: 42, parts: [] }] }],
      ["unknown history role", { history: [{ role: "banana" }] }],
      ["history message id", { history: [{ message_id: 7 }] }],
      [
        "status message task id",
        { status: { state: "completed", message: { task_id: 42 } } },
      ],
      [
        "non-object status message",
        { status: { state: "completed", message: "bad" } },
      ],
      ["artifact with non-array parts", { artifacts: [{ parts: "bad" }] }],
      ["history entry with non-array parts", { history: [{ parts: "bad" }] }],
      [
        "status message with non-array parts",
        { status: { state: "completed", message: { parts: "bad" } } },
      ],
      [
        "artifact with non-array legacy content",
        { artifacts: [{ content: "bad" }] },
      ],
      [
        "history entry with non-array legacy content",
        { history: [{ content: "bad" }] },
      ],
      [
        "status message with non-array legacy content",
        { status: { state: "completed", message: { content: "bad" } } },
      ],
    ])("rejects a task with malformed %s", async (_name, nested) => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          task: {
            id: "t1",
            status: { state: "completed" },
            ...nested,
          },
        }),
      );

      await expect(client.sendMessage(userMessage)).rejects.toThrow(
        "Invalid A2A message:send response: expected a valid task or message payload.",
      );
    });

    it("keeps nested ProtoJSON defaults and normalizes legacy content without rewriting user data", async () => {
      const data = { content: "opaque", parts: 42 };
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          task: {
            id: "t1",
            status: { state: "completed", message: null },
            artifacts: null,
            history: [
              { role: "ROLE_AGENT", content: [{ data }] },
              { role: null, parts: null },
            ],
          },
        }),
      );
      await expect(client.sendMessage(userMessage)).resolves.toEqual({
        id: "t1",
        status: { state: "completed", message: null },
        artifacts: null,
        history: [
          { role: "agent", parts: [{ data }] },
          { role: null, parts: null },
        ],
      });
    });

    it.each([
      ["artifactId", { artifactId: { nested: "object" } }],
      ["name", { artifactId: "a1", name: { text: "report" } }],
      ["description", { artifactId: "a1", description: ["report"] }],
    ])(
      "rejects a task with a non-string artifact %s",
      async (_name, fields) => {
        fetchMock.mockResolvedValue(
          mockFetchResponse({
            task: {
              id: "t1",
              status: { state: "completed" },
              artifacts: [{ ...fields, parts: [{ text: "done" }] }],
            },
          }),
        );

        await expect(client.sendMessage(userMessage)).rejects.toThrow(
          "Invalid A2A message:send response: expected a valid task or message payload.",
        );
      },
    );

    it.each([
      ["task", { id: "t1", status: { state: "completed" } }],
      [
        "message",
        {
          messageId: "m2",
          role: "agent",
          parts: [{ text: "Hi" }],
        },
      ],
    ])("accepts a direct %s response", async (_name, body) => {
      fetchMock.mockResolvedValue(mockFetchResponse(body));

      await expect(client.sendMessage(userMessage)).resolves.toEqual(body);
    });

    it("normalizes 'content' array from v0.3 server response to internal 'parts'", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          message: {
            messageId: "m2",
            role: "ROLE_AGENT",
            content: [{ text: "Hi from v1 server" }],
          },
        }),
      );

      const result = await client.sendMessage(userMessage);
      expect((result as any).parts).toEqual([{ text: "Hi from v1 server" }]);
      expect((result as any).content).toBeUndefined();
    });

    it("prefers content over parts when server sends both", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          message: {
            messageId: "m1",
            role: "ROLE_AGENT",
            content: [{ text: "from content" }],
            parts: [{ text: "from parts" }],
          },
        }),
      );

      const result = (await client.sendMessage(userMessage)) as any;
      expect(result.parts).toEqual([{ text: "from content" }]);
    });

    it("includes metadata in request body", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          task: { id: "t1", status: { state: "completed" } },
        }),
      );

      await client.sendMessage(userMessage, undefined, { foo: "bar" });

      const body = JSON.parse(fetchMock.mock.calls[0]![1].body);
      expect(body.metadata).toEqual({ foo: "bar" });
    });
  });

  // --- Enum normalization ---

  describe("enum normalization", () => {
    it("normalizes TASK_STATE_* to lowercase", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          task: {
            id: "t1",
            status: { state: "TASK_STATE_WORKING" },
          },
        }),
      );

      const result = (await client.sendMessage(userMessage)) as any;
      expect(result.id).toBe("t1");
      expect(result.status.state).toBe("working");
    });

    it("normalizes ROLE_AGENT to lowercase", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          message: {
            messageId: "m1",
            role: "ROLE_AGENT",
            parts: [{ text: "Hi" }],
          },
        }),
      );

      const result = (await client.sendMessage(userMessage)) as any;
      expect(result.role).toBe("agent");
    });

    it("passes through already-lowercase values", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          task: { id: "t1", status: { state: "working" } },
        }),
      );

      const result = (await client.sendMessage(userMessage)) as any;
      expect(result.status.state).toBe("working");
    });

    it("normalizes snake_case keys to camelCase", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          task: {
            id: "t1",
            context_id: "ctx-1",
            status: { state: "completed" },
          },
        }),
      );

      const result = (await client.sendMessage(userMessage)) as any;
      expect(result.contextId).toBe("ctx-1");
    });

    it("preserves metadata keys without camelCase conversion", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          task: {
            id: "t1",
            status: { state: "completed" },
            metadata: {
              my_custom_key: "value1",
              another_snake_key: { nested_key: 42 },
            },
          },
        }),
      );

      const result = (await client.sendMessage(userMessage)) as any;
      // metadata keys should NOT be camelCased
      expect(result.metadata.my_custom_key).toBe("value1");
      expect(result.metadata.another_snake_key.nested_key).toBe(42);
      expect(result.metadata.myCustomKey).toBeUndefined();
    });

    it("does not normalize enum-like values inside metadata", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          task: {
            id: "t1",
            status: { state: "completed" },
            metadata: {
              state: "TASK_STATE_WORKING",
              role: "ROLE_AGENT",
            },
          },
        }),
      );

      const result = (await client.sendMessage(userMessage)) as any;
      // metadata values should NOT be enum-normalized
      expect(result.metadata.state).toBe("TASK_STATE_WORKING");
      expect(result.metadata.role).toBe("ROLE_AGENT");
    });

    it("preserves data field values in parts", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          message: {
            message_id: "m1",
            role: "ROLE_AGENT",
            parts: [
              {
                data: {
                  snake_case_key: "preserved",
                  state: "TASK_STATE_SHOULD_NOT_CHANGE",
                },
              },
            ],
          },
        }),
      );

      const result = (await client.sendMessage(userMessage)) as any;
      const data = result.parts[0].data;
      expect(data.snake_case_key).toBe("preserved");
      expect(data.state).toBe("TASK_STATE_SHOULD_NOT_CHANGE");
    });
  });

  // --- Error handling ---

  describe("error handling", () => {
    it("throws A2AError with structured error body", async () => {
      fetchMock.mockResolvedValue({
        ok: false,
        status: 404,
        statusText: "Not Found",
        headers: new Headers(),
        json: vi.fn().mockResolvedValue({
          error: {
            code: 404,
            status: "NOT_FOUND",
            message: "Task not found",
            details: [{ reason: "TASK_NOT_FOUND" }],
          },
        }),
      });

      await expect(client.getTask("missing")).rejects.toThrow(A2AError);

      try {
        await client.getTask("missing");
      } catch (e) {
        const err = e as A2AError;
        expect(err.code).toBe(404);
        expect(err.status).toBe("NOT_FOUND");
        expect(err.message).toBe("Task not found");
        expect(err.details).toEqual([{ reason: "TASK_NOT_FOUND" }]);
      }
    });

    it("falls back to the HTTP error when the error envelope is null", async () => {
      fetchMock.mockResolvedValueOnce(
        Response.json(
          { error: null },
          { status: 503, statusText: "Unavailable" },
        ),
      );

      const task = client.getTask("t1");
      await expect(task).rejects.toBeInstanceOf(A2AError);
      await expect(task).rejects.toMatchObject({
        code: 503,
        status: "Unavailable",
        message: "A2A request failed: 503 Unavailable",
      });
    });

    it("keeps a server message and wraps non-array details", async () => {
      fetchMock.mockResolvedValueOnce(
        Response.json(
          {
            error: {
              code: "BUSY",
              status: 42,
              message: "Try again later",
              details: { reason: "overloaded" },
            },
          },
          { status: 429, statusText: "Too Many Requests" },
        ),
      );

      await expect(client.getTask("t1")).rejects.toMatchObject({
        code: 429,
        status: "Too Many Requests",
        message: "Try again later",
        details: [{ reason: "overloaded" }],
      });
    });

    it.each(["3.5", "1e400"])(
      "uses HTTP fallbacks for invalid error code %s and message",
      async (code) => {
        fetchMock.mockResolvedValueOnce(
          new Response(`{"error":{"code":${code},"message":false}}`, {
            status: 503,
            statusText: "Unavailable",
          }),
        );

        await expect(client.getTask("t1")).rejects.toMatchObject({
          code: 503,
          status: "Unavailable",
          message: "A2A request failed: 503 Unavailable",
        });
      },
    );

    it("throws A2AError with generic error when no body", async () => {
      fetchMock.mockResolvedValue({
        ok: false,
        status: 500,
        statusText: "Internal Server Error",
        headers: new Headers(),
        json: vi.fn().mockRejectedValue(new Error("no body")),
      });

      await expect(client.getTask("t1")).rejects.toThrow(A2AError);
    });
  });

  // --- getTask ---

  describe("getTask", () => {
    it("sends GET to /tasks/{id}", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({ id: "t1", status: { state: "completed" } }),
      );

      await client.getTask("t1");

      const [url] = fetchMock.mock.calls[0]!;
      expect(url).toBe("https://agent.test/tasks/t1");
    });

    it("includes history_length query param", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({ id: "t1", status: { state: "completed" } }),
      );

      await client.getTask("t1", 5);

      const [url] = fetchMock.mock.calls[0]!;
      expect(url).toBe("https://agent.test/tasks/t1?history_length=5");
    });

    it("rejects malformed successful responses", async () => {
      fetchMock.mockResolvedValue(mockFetchResponse({}));

      await expect(client.getTask("t1")).rejects.toThrow(
        "Invalid A2A tasks:get response: expected a valid task payload.",
      );
    });

    it("rejects a non-string contextId", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          id: "t1",
          contextId: 999,
          status: { state: "completed" },
        }),
      );

      await expect(client.getTask("t1")).rejects.toThrow(
        "Invalid A2A tasks:get response: expected a valid task payload.",
      );
    });
  });

  // --- listTasks ---

  describe("listTasks", () => {
    it("sends GET to /tasks with query params", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          tasks: [],
          nextPageToken: "",
          pageSize: 50,
          totalSize: 0,
        }),
      );

      await client.listTasks({
        contextId: "ctx-1",
        status: "working",
        pageSize: 10,
      });

      const [url] = fetchMock.mock.calls[0]!;
      expect(url).toContain("/tasks?");
      expect(url).toContain("context_id=ctx-1");
      expect(url).toContain("status=TASK_STATE_WORKING");
      expect(url).toContain("page_size=10");
    });

    it("rejects malformed successful responses", async () => {
      fetchMock.mockResolvedValue(mockFetchResponse({ tasks: 42 }));

      await expect(client.listTasks()).rejects.toThrow(
        "Invalid A2A tasks:list response: expected a valid task list payload.",
      );
    });

    it("normalizes empty responses", async () => {
      fetchMock.mockResolvedValue(mockFetchResponse({}));

      await expect(client.listTasks()).resolves.toEqual({
        tasks: [],
        nextPageToken: "",
        pageSize: 0,
        totalSize: 0,
      });
    });

    it("rejects malformed tasks in successful responses", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          tasks: [{}],
          nextPageToken: "",
          pageSize: 1,
          totalSize: 1,
        }),
      );

      await expect(client.listTasks()).rejects.toThrow(
        "Invalid A2A tasks:list response: expected a valid task list payload.",
      );
    });

    it("normalizes omitted pagination defaults", async () => {
      const tasks = [{ id: "t1", status: { state: "completed" } }];
      fetchMock.mockResolvedValue(mockFetchResponse({ tasks }));

      await expect(client.listTasks()).resolves.toEqual({
        tasks,
        nextPageToken: "",
        pageSize: 0,
        totalSize: 0,
      });
    });

    it("rejects malformed pagination fields", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          tasks: [],
          nextPageToken: 42,
        }),
      );

      await expect(client.listTasks()).rejects.toThrow(
        "Invalid A2A tasks:list response: expected a valid task list payload.",
      );
    });
  });

  // --- cancelTask ---

  describe("cancelTask", () => {
    it("sends POST to /tasks/{id}:cancel", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({ id: "t1", status: { state: "canceled" } }),
      );

      await client.cancelTask("t1");

      const [url, init] = fetchMock.mock.calls[0]!;
      expect(url).toBe("https://agent.test/tasks/t1:cancel");
      expect(init.method).toBe("POST");
    });

    it("includes metadata in cancel request", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({ id: "t1", status: { state: "canceled" } }),
      );

      await client.cancelTask("t1", { reason: "user requested" });

      const body = JSON.parse(fetchMock.mock.calls[0]![1].body);
      expect(body.metadata).toEqual({ reason: "user requested" });
    });

    it("rejects malformed successful responses", async () => {
      fetchMock.mockResolvedValue(mockFetchResponse({}));

      await expect(client.cancelTask("t1")).rejects.toThrow(
        "Invalid A2A tasks:cancel response: expected a valid task payload.",
      );
    });
  });

  // --- getAgentCard ---

  describe("getAgentCard", () => {
    it("fetches from /.well-known/agent-card.json", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          name: "Test Agent",
          description: "A test",
          version: "1.0",
          supported_interfaces: [
            {
              url: "https://agent.test",
              protocol_binding: "HTTP+JSON",
              protocol_version: "1.0",
            },
          ],
          capabilities: { streaming: true },
          default_input_modes: ["text"],
          default_output_modes: ["text"],
          skills: [],
        }),
      );

      const card = await client.getAgentCard();

      const [url] = fetchMock.mock.calls[0]!;
      expect(url).toBe("https://agent.test/.well-known/agent-card.json");
      expect(card.name).toBe("Test Agent");
      expect(card.capabilities.streaming).toBe(true);
      // snake_case keys should be normalized
      expect(card.supportedInterfaces).toHaveLength(1);
      expect(card.supportedInterfaces[0]!.protocolBinding).toBe("HTTP+JSON");
    });

    it.each([
      ["an empty payload", {}],
      ["a payload without a name", { version: "1.0", skills: [] }],
      ["a non-object payload", "not a card"],
      [
        "a wrong-typed supportedInterfaces",
        { name: "Test Agent", supportedInterfaces: "invalid" },
      ],
      ["a wrong-typed skill entry", { name: "Test Agent", skills: ["nope"] }],
      [
        "a wrong-typed skill tags field",
        { name: "Test Agent", skills: [{ id: "s", tags: "broken" }] },
      ],
    ])("rejects %s", async (_name, body) => {
      fetchMock.mockResolvedValue(mockFetchResponse(body));

      await expect(client.getAgentCard()).rejects.toThrow(
        "Invalid A2A agent card response: expected a valid agent card payload.",
      );
    });

    it("treats explicit null fields as defaults", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          name: "Test Agent",
          description: null,
          skills: null,
        }),
      );

      const card = await client.getAgentCard();

      expect(card.description).toBe("");
      expect(card.skills).toEqual([]);
    });

    it("fills defaults for fields omitted by proto3 JSON serialization", async () => {
      fetchMock.mockResolvedValue(mockFetchResponse({ name: "Test Agent" }));

      const card = await client.getAgentCard();

      expect(card).toMatchObject({
        name: "Test Agent",
        description: "",
        version: "",
        supportedInterfaces: [],
        capabilities: {},
        defaultInputModes: [],
        defaultOutputModes: [],
        skills: [],
      });
    });

    it("fills defaults inside interfaces and skills", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          name: "Test Agent",
          supported_interfaces: [{ url: "https://agent.test/a2a" }],
          skills: [{ id: "recipes", name: "Recipes" }],
        }),
      );

      const card = await client.getAgentCard();

      expect(card.supportedInterfaces[0]).toMatchObject({
        url: "https://agent.test/a2a",
        protocolBinding: "",
        protocolVersion: "",
      });
      expect(card.skills[0]).toMatchObject({
        id: "recipes",
        name: "Recipes",
        description: "",
        tags: [],
      });
    });
  });

  // --- SSE streaming ---

  describe("streamMessage", () => {
    it.each([
      ["one initial BOM", ["\uFEFF"], ["working", "completed"]],
      ["two initial BOMs", ["\uFEFF\uFEFF"], ["completed"]],
      [
        "two initial BOMs in separate chunks",
        ["\uFEFF", "\uFEFF"],
        ["completed"],
      ],
    ] as const)(
      "strips only one initial BOM: %s",
      async (_, prefixes, expected) => {
        const statusUpdate = (state: string) =>
          JSON.stringify({
            status_update: {
              task_id: "t1",
              context_id: "ctx-1",
              status: { state },
            },
          });
        const text =
          `data: ${statusUpdate("TASK_STATE_WORKING")}\n\n` +
          `data: ${statusUpdate("TASK_STATE_COMPLETED")}\n\n`;
        const chunks = prefixes.map((prefix, index) =>
          index === prefixes.length - 1 ? `${prefix}${text}` : prefix,
        );
        fetchMock.mockResolvedValue(mockSSETextResponse(chunks));

        const events: A2AStreamEvent[] = [];
        for await (const event of client.streamMessage(userMessage)) {
          events.push(event);
        }

        expect(
          events.map((event) =>
            event.type === "statusUpdate"
              ? event.event.status.state
              : "unexpected",
          ),
        ).toEqual(expected);
      },
    );

    it("parses SSE status update events", async () => {
      const sseData = JSON.stringify({
        status_update: {
          task_id: "t1",
          context_id: "ctx-1",
          status: {
            state: "TASK_STATE_WORKING",
            message: {
              message_id: "s1",
              role: "ROLE_AGENT",
              parts: [{ text: "Thinking..." }],
            },
          },
        },
      });

      fetchMock.mockResolvedValue(
        mockSSEResponse([`data: ${sseData}`, "", ""]),
      );

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      expect(events).toHaveLength(1);
      expect(events[0]!.type).toBe("statusUpdate");
      const evt = events[0] as Extract<
        A2AStreamEvent,
        { type: "statusUpdate" }
      >;
      expect(evt.event.taskId).toBe("t1");
      expect(evt.event.status.state).toBe("working");
      expect(evt.event.status.message?.role).toBe("agent");
    });

    it("forwards configurable SSE line and event limits", async () => {
      const sseData = JSON.stringify({
        status_update: {
          task_id: "t1",
          context_id: "ctx-1",
          status: {
            state: "TASK_STATE_WORKING",
            message: {
              message_id: "s1",
              role: "ROLE_AGENT",
              parts: [{ text: "x".repeat(64) }],
            },
          },
        },
      });
      const consume = async (options: {
        maxStreamLineLength: number;
        maxStreamEventLength: number;
      }) => {
        fetchMock.mockResolvedValueOnce(
          mockSSEResponse([`data: ${sseData}`, "", ""]),
        );
        const limitedClient = new A2AClient({
          baseUrl: "https://agent.test",
          ...options,
        });
        const events: A2AStreamEvent[] = [];
        for await (const event of limitedClient.streamMessage(userMessage)) {
          events.push(event);
        }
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
      ).resolves.toHaveLength(1);
    });

    it("releases the response reader when decoder limits are invalid", async () => {
      const cancel = vi.fn();
      const body = new ReadableStream<Uint8Array>({ cancel });
      fetchMock.mockResolvedValueOnce(
        new Response(body, {
          headers: { "Content-Type": "text/event-stream" },
        }),
      );
      const limitedClient = new A2AClient({
        baseUrl: "https://agent.test",
        maxStreamLineLength: 0,
      });
      const consume = async () => {
        for await (const _event of limitedClient.streamMessage(userMessage)) {
          void _event;
        }
      };

      await expect(consume()).rejects.toThrow(
        "maxLineLength must be a positive safe integer",
      );
      expect(cancel).toHaveBeenCalledOnce();
      expect(body.locked).toBe(false);
    });

    it("drops a wrapped task or message whose ids are not strings", async () => {
      const frames = [
        {
          task: {
            id: "t1",
            context_id: 999,
            status: { state: "TASK_STATE_WORKING" },
          },
        },
        {
          message: {
            message_id: "m1",
            context_id: 42,
            role: "ROLE_AGENT",
            parts: [{ text: "hi" }],
          },
        },
        {
          message: {
            message_id: "m2",
            task_id: { nested: "object" },
            role: "ROLE_AGENT",
            parts: [{ text: "hi" }],
          },
        },
      ];

      for (const frame of frames) {
        fetchMock.mockResolvedValue(
          mockSSEResponse([`data: ${JSON.stringify(frame)}`, "", ""]),
        );

        const events: A2AStreamEvent[] = [];
        for await (const event of client.streamMessage(userMessage)) {
          events.push(event);
        }

        expect(events).toEqual([]);
      }
    });

    it("drops wrapped messages and artifact updates with malformed parts", async () => {
      const frames = [
        {
          message: {
            message_id: "m1",
            role: "ROLE_AGENT",
            parts: [{ text: { invalid: true } }],
          },
        },
        {
          artifact_update: {
            task_id: "t1",
            context_id: "c1",
            artifact: {
              artifact_id: "a1",
              parts: [{ url: 42 }],
            },
          },
        },
        {
          status_update: {
            task_id: "t1",
            context_id: "c1",
            status: {
              state: "TASK_STATE_WORKING",
              message: { parts: [{ text: { invalid: true } }] },
            },
          },
        },
        {
          task: {
            id: "t1",
            status: {
              state: "TASK_STATE_WORKING",
              message: { parts: [{ text: { invalid: true } }] },
            },
          },
        },
      ];

      for (const frame of frames) {
        fetchMock.mockResolvedValue(
          mockSSEResponse([`data: ${JSON.stringify(frame)}`, "", ""]),
        );

        const events: A2AStreamEvent[] = [];
        for await (const event of client.streamMessage(userMessage)) {
          events.push(event);
        }

        expect(events).toEqual([]);
      }
    });

    it("drops a wrapped status update whose contextId is not a string", async () => {
      const sseData = JSON.stringify({
        status_update: {
          task_id: "t1",
          context_id: 999,
          status: { state: "TASK_STATE_WORKING" },
        },
      });

      fetchMock.mockResolvedValue(
        mockSSEResponse([`data: ${sseData}`, "", ""]),
      );

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      expect(events).toEqual([]);
    });

    it("drops a wrapped artifact update whose ids are not strings", async () => {
      const artifact = { artifact_id: "a1", parts: [{ text: "hi" }] };
      for (const ids of [
        { task_id: 12345, context_id: "c1" },
        { task_id: "t1", context_id: { nested: "object" } },
      ]) {
        const sseData = JSON.stringify({
          artifact_update: { ...ids, artifact },
        });

        fetchMock.mockResolvedValue(
          mockSSEResponse([`data: ${sseData}`, "", ""]),
        );

        const events: A2AStreamEvent[] = [];
        for await (const event of client.streamMessage(userMessage)) {
          events.push(event);
        }

        expect(events).toEqual([]);
      }
    });

    it("drops artifact updates whose name or description is not a string", async () => {
      const artifact = { artifactId: "a1", parts: [{ text: "done" }] };
      const frames = [
        {
          artifactUpdate: {
            taskId: "t1",
            contextId: "c1",
            artifact: { ...artifact, name: { text: "report" } },
          },
        },
        {
          artifactUpdate: {
            taskId: "t1",
            contextId: "c1",
            artifact: { ...artifact, description: ["report"] },
          },
        },
        {
          kind: "artifact-update",
          taskId: "t1",
          contextId: "c1",
          artifact: { ...artifact, name: 42 },
        },
        {
          task: {
            id: "t1",
            contextId: "c1",
            status: { state: "TASK_STATE_WORKING" },
            artifacts: [{ ...artifact, name: { text: "report" } }],
          },
        },
      ];

      for (const frame of frames) {
        fetchMock.mockResolvedValue(
          mockSSEResponse([`data: ${JSON.stringify(frame)}`, "", ""]),
        );

        const events: A2AStreamEvent[] = [];
        for await (const event of client.streamMessage(userMessage)) {
          events.push(event);
        }

        expect(events).toEqual([]);
      }
    });

    it("keeps artifact updates whose name and description are strings or null", async () => {
      const sseData = JSON.stringify({
        artifactUpdate: {
          taskId: "t1",
          contextId: "c1",
          artifact: {
            artifactId: "a1",
            name: "report",
            description: null,
            parts: [{ text: "done" }],
          },
        },
      });

      fetchMock.mockResolvedValue(
        mockSSEResponse([`data: ${sseData}`, "", ""]),
      );

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      expect(events).toHaveLength(1);
      expect(events[0]!.type).toBe("artifactUpdate");
    });

    it("normalizes default-valued wrapped status updates", async () => {
      const sseData = JSON.stringify({
        status_update: {
          status: {
            message: {
              message_id: "s1",
              role: "ROLE_AGENT",
              parts: [{ text: "Waiting..." }],
            },
          },
        },
      });

      fetchMock.mockResolvedValue(
        mockSSEResponse([`data: ${sseData}`, "", ""]),
      );

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      expect(events).toHaveLength(1);
      const evt = events[0] as Extract<
        A2AStreamEvent,
        { type: "statusUpdate" }
      >;
      expect(evt.event).toMatchObject({
        taskId: "",
        contextId: "",
        status: {
          state: "unspecified",
          message: { parts: [{ text: "Waiting..." }] },
        },
      });
    });

    it("normalizes null-valued wrapped status defaults", async () => {
      const sseData = JSON.stringify({
        status_update: {
          task_id: null,
          context_id: null,
          status: { state: null },
        },
      });

      fetchMock.mockResolvedValue(
        mockSSEResponse([`data: ${sseData}`, "", ""]),
      );

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      expect(events).toMatchObject([
        {
          type: "statusUpdate",
          event: {
            taskId: "",
            contextId: "",
            status: { state: "unspecified" },
          },
        },
      ]);
    });

    it("normalizes ProtoJSON defaults across wrapped event types", async () => {
      const frames = [
        {
          task: {
            id: "t1",
            status: {
              message: {
                message_id: "m1",
                role: "ROLE_AGENT",
                parts: [{ text: "Working..." }],
              },
            },
          },
        },
        {
          message: {
            message_id: "m2",
            role: "ROLE_AGENT",
          },
        },
        {
          artifact_update: {
            artifact: {},
          },
        },
      ];

      fetchMock.mockResolvedValue(
        mockSSEResponse(
          frames
            .flatMap((frame) => [`data: ${JSON.stringify(frame)}`, ""])
            .concat(""),
        ),
      );

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      expect(events).toMatchObject([
        {
          type: "task",
          task: {
            id: "t1",
            contextId: "",
            status: { state: "unspecified" },
          },
        },
        {
          type: "message",
          message: {
            messageId: "m2",
            contextId: "",
            taskId: "",
            role: "agent",
            parts: [],
          },
        },
        {
          type: "artifactUpdate",
          event: {
            taskId: "",
            contextId: "",
            artifact: { artifactId: "", parts: [] },
          },
        },
      ]);
    });

    it("cancels the response body when iteration stops early", async () => {
      const sseData = JSON.stringify({
        status_update: {
          task_id: "t1",
          context_id: "ctx-1",
          status: { state: "TASK_STATE_WORKING" },
        },
      });
      const cancel = vi.fn();
      const encoder = new TextEncoder();
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(encoder.encode(`data: ${sseData}\n\n`));
        },
        cancel,
      });

      fetchMock.mockResolvedValue(
        new Response(body, {
          headers: { "Content-Type": "text/event-stream" },
        }),
      );

      for await (const _event of client.streamMessage(userMessage)) {
        break;
      }

      expect(cancel).toHaveBeenCalledOnce();
    });

    it("does not surface cancellation errors on early exit", async () => {
      const sseData = JSON.stringify({
        status_update: {
          task_id: "t1",
          context_id: "ctx-1",
          status: { state: "TASK_STATE_WORKING" },
        },
      });
      const encoder = new TextEncoder();
      let controller!: ReadableStreamDefaultController<Uint8Array>;
      const body = new ReadableStream<Uint8Array>({
        start(streamController) {
          controller = streamController;
          controller.enqueue(encoder.encode(`data: ${sseData}\n\n`));
        },
      });

      fetchMock.mockResolvedValue(
        new Response(body, {
          headers: { "Content-Type": "text/event-stream" },
        }),
      );

      const consume = async () => {
        for await (const _event of client.streamMessage(userMessage)) {
          controller.error(new Error("stream failed"));
          break;
        }
      };

      await expect(consume()).resolves.toBeUndefined();
    });

    it("parses CRLF-delimited SSE events", async () => {
      const sseData = JSON.stringify({
        status_update: {
          task_id: "t1",
          context_id: "ctx-1",
          status: { state: "TASK_STATE_WORKING" },
        },
      });

      fetchMock.mockResolvedValue(
        mockSSETextResponse(`data: ${sseData}\r\n\r\n`),
      );

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      expect(events).toHaveLength(1);
      expect(events[0]!.type).toBe("statusUpdate");
    });

    it("parses CR-delimited SSE events", async () => {
      const sseData = JSON.stringify({
        status_update: {
          task_id: "t1",
          context_id: "ctx-1",
          status: { state: "TASK_STATE_WORKING" },
        },
      });

      fetchMock.mockResolvedValue(mockSSETextResponse(`data: ${sseData}\r\r`));

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      expect(events).toHaveLength(1);
      expect(events[0]!.type).toBe("statusUpdate");
    });

    it("parses CRLF delimiters split across chunks", async () => {
      const sseData = JSON.stringify({
        status_update: {
          task_id: "t1",
          context_id: "ctx-1",
          status: { state: "TASK_STATE_WORKING" },
        },
      });

      fetchMock.mockResolvedValue(
        mockSSETextResponse([`data: ${sseData}\r`, "\n\r", "\n"]),
      );

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      expect(events).toHaveLength(1);
      expect(events[0]!.type).toBe("statusUpdate");
    });

    it("parses CR-delimited events split across chunks", async () => {
      const sseData = JSON.stringify({
        status_update: {
          task_id: "t1",
          context_id: "ctx-1",
          status: { state: "TASK_STATE_WORKING" },
        },
      });

      fetchMock.mockResolvedValue(
        mockSSETextResponse([`data: ${sseData}\r`, "\r"]),
      );

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      expect(events).toHaveLength(1);
      expect(events[0]!.type).toBe("statusUpdate");
    });

    it("does not dispatch unterminated SSE events", async () => {
      const sseData = JSON.stringify({
        status_update: {
          task_id: "t1",
          context_id: "ctx-1",
          status: { state: "TASK_STATE_WORKING" },
        },
      });

      fetchMock.mockResolvedValue(mockSSETextResponse(`data: ${sseData}`));

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      expect(events).toHaveLength(0);
    });

    it("parses SSE artifact update events", async () => {
      const sseData = JSON.stringify({
        artifact_update: {
          task_id: "t1",
          context_id: "ctx-1",
          artifact: {
            artifact_id: "a1",
            name: "Code",
            parts: [{ text: "print('hello')" }],
          },
          last_chunk: true,
        },
      });

      fetchMock.mockResolvedValue(
        mockSSEResponse([`data: ${sseData}`, "", ""]),
      );

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      expect(events).toHaveLength(1);
      expect(events[0]!.type).toBe("artifactUpdate");
      const evt = events[0] as Extract<
        A2AStreamEvent,
        { type: "artifactUpdate" }
      >;
      expect(evt.event.artifact.artifactId).toBe("a1");
      expect(evt.event.lastChunk).toBe(true);
    });

    it("unwraps JSON-RPC envelope in SSE", async () => {
      const inner = {
        status_update: {
          task_id: "t1",
          context_id: "ctx-1",
          status: { state: "TASK_STATE_COMPLETED" },
        },
      };
      const sseData = JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        result: inner,
      });

      fetchMock.mockResolvedValue(
        mockSSEResponse([`data: ${sseData}`, "", ""]),
      );

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      expect(events).toHaveLength(1);
      expect(events[0]!.type).toBe("statusUpdate");
    });

    it("parses multiple SSE events", async () => {
      const ev1 = JSON.stringify({
        status_update: {
          task_id: "t1",
          context_id: "ctx-1",
          status: { state: "TASK_STATE_WORKING" },
        },
      });
      const ev2 = JSON.stringify({
        status_update: {
          task_id: "t1",
          context_id: "ctx-1",
          status: { state: "TASK_STATE_COMPLETED" },
        },
      });

      fetchMock.mockResolvedValue(
        mockSSEResponse([`data: ${ev1}`, "", `data: ${ev2}`, "", ""]),
      );

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      expect(events).toHaveLength(2);
    });

    it("accepts parameterized event-stream content types", async () => {
      const sseData = JSON.stringify({
        status_update: {
          task_id: "t1",
          context_id: "ctx-1",
          status: { state: "TASK_STATE_COMPLETED" },
        },
      });

      fetchMock.mockResolvedValue(
        mockSSEResponse(
          [`data: ${sseData}`, "", ""],
          "text/event-stream; charset=utf-8",
        ),
      );

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      expect(events).toHaveLength(1);
    });

    it("rejects and cancels successful responses that are not event streams", async () => {
      const cancel = vi.fn();
      const body = new ReadableStream<Uint8Array>({ cancel });
      fetchMock.mockResolvedValue(
        new Response(body, {
          headers: { "Content-Type": "text/html; charset=utf-8" },
        }),
      );

      const consumeStream = async () => {
        for await (const event of client.streamMessage(userMessage)) {
          void event;
        }
      };

      await expect(consumeStream()).rejects.toThrow(
        'Expected A2A stream response Content-Type "text/event-stream", received "text/html; charset=utf-8"',
      );
      expect(cancel).toHaveBeenCalledOnce();
    });

    it("rejects task subscriptions without a content type", async () => {
      fetchMock.mockResolvedValue(
        new Response(new ReadableStream<Uint8Array>()),
      );

      const consumeStream = async () => {
        for await (const event of client.subscribeToTask("t1")) {
          void event;
        }
      };

      await expect(consumeStream()).rejects.toThrow(
        'Expected A2A stream response Content-Type "text/event-stream", received no Content-Type header',
      );
    });

    it("normalizes 'content' array from v0.3 server response to 'parts' in SSE artifact update events", async () => {
      const sseData = JSON.stringify({
        artifact_update: {
          task_id: "t1",
          context_id: "ctx-1",
          artifact: {
            artifact_id: "a1",
            name: "Code",
            content: [{ text: "print('hello')" }],
          },
          last_chunk: true,
        },
      });

      fetchMock.mockResolvedValue(
        mockSSEResponse([`data: ${sseData}`, "", ""]),
      );

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      expect(events).toHaveLength(1);
      const evt = events[0] as Extract<
        A2AStreamEvent,
        { type: "artifactUpdate" }
      >;
      expect(evt.event.artifact.parts).toEqual([{ text: "print('hello')" }]);
      expect((evt.event.artifact as any).content).toBeUndefined();
    });

    it("normalizes 'content' array from v0.3 server response to 'parts' in SSE status update messages", async () => {
      const sseData = JSON.stringify({
        status_update: {
          task_id: "t1",
          context_id: "ctx-1",
          status: {
            state: "TASK_STATE_WORKING",
            message: {
              message_id: "s1",
              role: "ROLE_AGENT",
              content: [{ text: "Thinking..." }],
            },
          },
        },
      });

      fetchMock.mockResolvedValue(
        mockSSEResponse([`data: ${sseData}`, "", ""]),
      );

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      expect(events).toHaveLength(1);
      const evt = events[0] as Extract<
        A2AStreamEvent,
        { type: "statusUpdate" }
      >;
      expect(evt.event.status.message?.parts).toEqual([
        { text: "Thinking..." },
      ]);
      expect((evt.event.status.message as any)?.content).toBeUndefined();
    });

    it("skips malformed and unrecognized SSE events", async () => {
      const first = JSON.stringify({
        status_update: {
          task_id: "t1",
          context_id: "ctx-1",
          status: { state: "TASK_STATE_WORKING" },
        },
      });
      const second = JSON.stringify({
        status_update: {
          task_id: "t1",
          context_id: "ctx-1",
          status: { state: "TASK_STATE_COMPLETED" },
        },
      });

      fetchMock.mockResolvedValue(
        mockSSEResponse([
          `data: ${first}`,
          "",
          "data: {invalid json}",
          "",
          "data: {}",
          "",
          'data: {"task":{}}',
          "",
          'data: {"message":{}}',
          "",
          'data: {"status_update":{}}',
          "",
          'data: {"artifact_update":{}}',
          "",
          'data: {"message":{"message_id":"m1","role":"ROLE_AGENT","content":"bad"}}',
          "",
          'data: {"artifact_update":{"artifact":{"artifact_id":"a1","content":"bad"}}}',
          "",
          'data: {"status_update":{"task_id":"t1","status":{"state":"working","message":{"role":42}}}}',
          "",
          'data: {"kind":"status-update","taskId":"t1","status":{"state":"working","message":{"parts":"bad"}}}',
          "",
          `data: ${second}`,
          "",
          "",
        ]),
      );

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      expect(events).toHaveLength(2);
      expect(events).toMatchObject([
        { type: "statusUpdate", event: { status: { state: "working" } } },
        { type: "statusUpdate", event: { status: { state: "completed" } } },
      ]);
    });

    it("returns the first skip reason when a frame fails to parse", async () => {
      fetchMock.mockResolvedValue(
        mockSSEResponse(["data: {invalid json}", "", "data: {}", "", ""]),
      );

      const stream = client.streamMessage(userMessage);
      const events: A2AStreamEvent[] = [];
      let result = await stream.next();
      while (!result.done) {
        events.push(result.value);
        result = await stream.next();
      }

      let parseMessage = "";
      try {
        JSON.parse("{invalid json}");
      } catch (error) {
        parseMessage = (error as Error).message;
      }

      expect(events).toEqual([]);
      expect(result.value).toBe(`${parseMessage} (frame: {invalid json})`);
    });

    it("returns an unrecognized-shape skip reason with the frame on one line", async () => {
      fetchMock.mockResolvedValue(
        mockSSEResponse(["data: {", "data: }", "", ""]),
      );

      const stream = client.streamMessage(userMessage);
      const result = await stream.next();

      expect(result).toEqual({
        done: true,
        value: "unrecognized event shape (frame: { })",
      });
    });

    it("truncates an oversized skipped frame", async () => {
      const frame = `{"nonsense":"${"x".repeat(400)}"}`;
      fetchMock.mockResolvedValue(mockSSEResponse([`data: ${frame}`, "", ""]));

      const stream = client.streamMessage(userMessage);
      const result = await stream.next();

      expect(result.value).toBe(
        `unrecognized event shape (frame: ${frame.slice(0, 120)}…)`,
      );
    });
  });

  // --- Push notification configs ---

  describe("push notification configs", () => {
    it("createTaskPushNotificationConfig sends POST", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          id: "pnc-1",
          taskId: "t1",
          url: "https://hook.test/notify",
        }),
      );

      await client.createTaskPushNotificationConfig({
        taskId: "t1",
        url: "https://hook.test/notify",
      });

      const [url, init] = fetchMock.mock.calls[0]!;
      expect(url).toBe("https://agent.test/tasks/t1/pushNotificationConfigs");
      expect(init.method).toBe("POST");
    });

    it("getTaskPushNotificationConfig sends GET", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          id: "pnc-1",
          taskId: "t1",
          url: "https://hook.test",
        }),
      );

      await client.getTaskPushNotificationConfig("t1", "pnc-1");

      const [url] = fetchMock.mock.calls[0]!;
      expect(url).toBe(
        "https://agent.test/tasks/t1/pushNotificationConfigs/pnc-1",
      );
    });

    it("listTaskPushNotificationConfigs with pagination", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          configs: [],
          nextPageToken: "tok2",
        }),
      );

      await client.listTaskPushNotificationConfigs("t1", {
        pageSize: 5,
        pageToken: "tok1",
      });

      const [url] = fetchMock.mock.calls[0]!;
      expect(url).toContain("/tasks/t1/pushNotificationConfigs?");
      expect(url).toContain("page_size=5");
      expect(url).toContain("page_token=tok1");
    });

    it("listTaskPushNotificationConfigs without pagination", async () => {
      fetchMock.mockResolvedValue(mockFetchResponse({ configs: [] }));

      await client.listTaskPushNotificationConfigs("t1");

      const [url] = fetchMock.mock.calls[0]!;
      expect(url).toBe("https://agent.test/tasks/t1/pushNotificationConfigs");
    });

    it.each([
      [
        "pushNotificationConfigs:create",
        () =>
          client.createTaskPushNotificationConfig({
            taskId: "t1",
            url: "https://hook.test",
          }),
      ],
      [
        "pushNotificationConfigs:get",
        () => client.getTaskPushNotificationConfig("t1", "pnc-1"),
      ],
    ])("rejects malformed %s responses", async (operation, request) => {
      fetchMock.mockResolvedValue(mockFetchResponse({}));

      await expect(request()).rejects.toThrow(
        `Invalid A2A ${operation} response`,
      );
    });

    it.each([
      { configs: {} },
      { configs: [{}] },
      { configs: [], nextPageToken: 42 },
    ])("rejects malformed list responses", async (response) => {
      fetchMock.mockResolvedValue(mockFetchResponse(response));

      await expect(
        client.listTaskPushNotificationConfigs("t1"),
      ).rejects.toThrow("Invalid A2A pushNotificationConfigs:list response");
    });

    it.each([{}, { configs: null, nextPageToken: null }])(
      "normalizes omitted ProtoJSON list defaults",
      async (response) => {
        fetchMock.mockResolvedValue(mockFetchResponse(response));

        await expect(
          client.listTaskPushNotificationConfigs("t1"),
        ).resolves.toEqual({
          configs: [],
        });
      },
    );

    it("normalizes an omitted authentication scheme", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          url: "https://hook.test",
          authentication: { credentials: "secret" },
        }),
      );

      await expect(
        client.getTaskPushNotificationConfig("t1", "pnc-1"),
      ).resolves.toEqual({
        url: "https://hook.test",
        authentication: { scheme: "", credentials: "secret" },
      });
    });

    it("rejects malformed nested authentication responses", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          url: "https://hook.test",
          authentication: { scheme: 42 },
        }),
      );

      await expect(
        client.getTaskPushNotificationConfig("t1", "pnc-1"),
      ).rejects.toThrow("Invalid A2A pushNotificationConfigs:get response");
    });

    it("accepts valid nested authentication responses", async () => {
      const config = {
        url: "https://hook.test",
        authentication: { scheme: "Bearer", credentials: "secret" },
      };
      fetchMock.mockResolvedValue(mockFetchResponse(config));

      await expect(
        client.getTaskPushNotificationConfig("t1", "pnc-1"),
      ).resolves.toEqual(config);
    });

    it("normalizes nullable optional config fields", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          tenant: null,
          id: null,
          taskId: null,
          url: "https://hook.test",
          token: null,
          authentication: null,
        }),
      );

      await expect(
        client.getTaskPushNotificationConfig("t1", "pnc-1"),
      ).resolves.toEqual({
        url: "https://hook.test",
      });
    });

    it("deleteTaskPushNotificationConfig sends DELETE", async () => {
      fetchMock.mockResolvedValue({
        ok: true,
        status: 204,
        statusText: "No Content",
        headers: new Headers(),
      });

      await client.deleteTaskPushNotificationConfig("t1", "pnc-1");

      const [url, init] = fetchMock.mock.calls[0]!;
      expect(url).toBe(
        "https://agent.test/tasks/t1/pushNotificationConfigs/pnc-1",
      );
      expect(init.method).toBe("DELETE");
    });
  });

  // --- getExtendedAgentCard ---

  describe("getExtendedAgentCard", () => {
    it("fetches from /extendedAgentCard", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({
          name: "Extended",
          description: "desc",
          version: "1.0",
          supportedInterfaces: [],
          capabilities: {},
          defaultInputModes: [],
          defaultOutputModes: [],
          skills: [],
        }),
      );

      await client.getExtendedAgentCard();

      const [url] = fetchMock.mock.calls[0]!;
      expect(url).toBe("https://agent.test/extendedAgentCard");
    });

    it.each([
      ["an empty payload", {}],
      ["a payload without a name", { version: "1.0" }],
    ])("rejects %s", async (_name, body) => {
      fetchMock.mockResolvedValue(mockFetchResponse(body));

      await expect(client.getExtendedAgentCard()).rejects.toThrow(
        "Invalid A2A agent card response: expected a valid agent card payload.",
      );
    });

    it("fills defaults for omitted fields", async () => {
      fetchMock.mockResolvedValue(
        mockFetchResponse({ name: "Extended Agent", skills: [{ id: "s" }] }),
      );

      const card = await client.getExtendedAgentCard();

      expect(card.name).toBe("Extended Agent");
      expect(card.supportedInterfaces).toEqual([]);
      expect(card.skills[0]).toMatchObject({ id: "s", tags: [] });
    });
  });

  describe("streamMessage - JSON-RPC kind-discriminated results", () => {
    const rpc = (result: unknown) =>
      `data: ${JSON.stringify({ jsonrpc: "2.0", id: 1, result })}`;

    it("parses a flat status-update result", async () => {
      fetchMock.mockResolvedValue(
        mockSSEResponse([
          rpc({
            kind: "status-update",
            taskId: "t1",
            contextId: "ctx-1",
            status: { state: "working" },
            final: false,
          }),
          "",
          "",
        ]),
      );

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      expect(events).toHaveLength(1);
      expect(events[0]!.type).toBe("statusUpdate");
      const evt = events[0] as Extract<
        A2AStreamEvent,
        { type: "statusUpdate" }
      >;
      expect(evt.event.taskId).toBe("t1");
      expect(evt.event.status.state).toBe("working");
    });

    it("parses a flat task result and maps hyphenated states", async () => {
      fetchMock.mockResolvedValue(
        mockSSEResponse([
          rpc({
            kind: "task",
            id: "t1",
            contextId: "ctx-1",
            status: { state: "input-required" },
          }),
          "",
          "",
        ]),
      );

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      expect(events).toHaveLength(1);
      expect(events[0]!.type).toBe("task");
      const evt = events[0] as Extract<A2AStreamEvent, { type: "task" }>;
      expect(evt.task.status.state).toBe("input_required");
    });

    it("maps the unknown wire state to unspecified", async () => {
      fetchMock.mockResolvedValue(
        mockSSEResponse([
          rpc({
            kind: "task",
            id: "t1",
            contextId: "ctx-1",
            status: { state: "unknown" },
          }),
          "",
          "",
        ]),
      );

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      const evt = events[0] as Extract<A2AStreamEvent, { type: "task" }>;
      expect(evt.task.status.state).toBe("unspecified");
    });

    it("strips the wire discriminators from emitted events", async () => {
      fetchMock.mockResolvedValue(
        mockSSEResponse([
          rpc({
            kind: "status-update",
            taskId: "t1",
            contextId: "ctx-1",
            status: { state: "working" },
            final: true,
          }),
          "",
          "",
        ]),
      );

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      const evt = events[0] as Extract<
        A2AStreamEvent,
        { type: "statusUpdate" }
      >;
      expect(evt.event).not.toHaveProperty("kind");
      expect(evt.event).not.toHaveProperty("final");
    });

    it("strips the kind discriminator from text and data parts", async () => {
      fetchMock.mockResolvedValue(
        mockSSEResponse([
          rpc({
            kind: "message",
            messageId: "m1",
            role: "agent",
            parts: [
              { kind: "text", text: "hello" },
              { kind: "data", data: { answer: 42 } },
            ],
          }),
          "",
          "",
        ]),
      );

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      const evt = events[0] as Extract<A2AStreamEvent, { type: "message" }>;
      expect(evt.message.parts).toEqual([
        { text: "hello" },
        { data: { answer: 42 } },
      ]);
    });

    it("flattens nested file parts onto the internal part shape", async () => {
      fetchMock.mockResolvedValue(
        mockSSEResponse([
          rpc({
            kind: "message",
            messageId: "m1",
            role: "agent",
            parts: [
              {
                kind: "file",
                file: {
                  uri: "https://files.test/y.png",
                  mimeType: "image/png",
                  name: "y.png",
                },
              },
            ],
          }),
          "",
          "",
        ]),
      );

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      const evt = events[0] as Extract<A2AStreamEvent, { type: "message" }>;
      expect(evt.message.parts[0]).toEqual({
        url: "https://files.test/y.png",
        mediaType: "image/png",
        filename: "y.png",
      });
    });

    it("surfaces JSON-RPC error frames instead of an empty stream", async () => {
      fetchMock.mockResolvedValue(
        mockSSEResponse([
          `data: ${JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            error: { code: -32001, message: "Task not found" },
          })}`,
          "",
          "",
        ]),
      );

      const read = async () => {
        for await (const _event of client.streamMessage(userMessage)) {
          // consume
        }
      };

      await expect(read()).rejects.toThrow("Task not found");
    });

    it("unwraps JSON-RPC envelopes on non-streaming responses", async () => {
      fetchMock.mockResolvedValue({
        ok: true,
        json: async () => ({
          jsonrpc: "2.0",
          id: 1,
          result: {
            kind: "task",
            id: "t1",
            contextId: "ctx-1",
            status: { state: "working" },
          },
        }),
      });

      const task = await client.getTask("t1");
      expect(task.id).toBe("t1");
      expect(task.status.state).toBe("working");
      expect(task).not.toHaveProperty("kind");
    });

    it("surfaces JSON-RPC error responses on non-streaming requests", async () => {
      fetchMock.mockResolvedValue({
        ok: true,
        json: async () => ({
          jsonrpc: "2.0",
          id: 1,
          error: {
            code: -32001,
            message: "Task not found",
            data: { taskId: "t1" },
          },
        }),
      });

      const error = await client.getTask("t1").catch((e: unknown) => e);
      expect(error).toBeInstanceOf(A2AError);
      const a2aError = error as A2AError;
      expect(a2aError.message).toBe("Task not found");
      expect(a2aError.code).toBe(-32001);
      expect(a2aError.status).toBe("JSONRPC_ERROR");
      expect(a2aError.details).toEqual([{ taskId: "t1" }]);
    });

    it("skips malformed kind-discriminated frames instead of emitting empty events", async () => {
      fetchMock.mockResolvedValue(
        mockSSEResponse([
          rpc({ kind: "message" }),
          "",
          rpc({ kind: "status-update", status: { state: "working" } }),
          "",
          rpc({ kind: "artifact-update", taskId: "t1", artifact: {} }),
          "",
          rpc({
            kind: "status-update",
            taskId: "t1",
            contextId: "ctx-1",
            status: { state: "working" },
          }),
          "",
          "",
        ]),
      );

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      expect(events).toHaveLength(1);
      expect(events[0]!.type).toBe("statusUpdate");
    });

    it("skips kind-discriminated frames whose ids are not strings", async () => {
      fetchMock.mockResolvedValue(
        mockSSEResponse([
          rpc({
            kind: "status-update",
            taskId: "t1",
            contextId: 999,
            status: { state: "working" },
          }),
          "",
          rpc({
            kind: "artifact-update",
            taskId: "t1",
            contextId: 999,
            artifact: {
              artifactId: "a1",
              parts: [{ kind: "text", text: "x" }],
            },
          }),
          "",
          rpc({
            kind: "task",
            id: "t1",
            contextId: 999,
            status: { state: "working" },
          }),
          "",
          rpc({
            kind: "message",
            messageId: "m1",
            contextId: 999,
            role: "agent",
            parts: [{ kind: "text", text: "x" }],
          }),
          "",
          rpc({
            kind: "message",
            messageId: "m2",
            taskId: 999,
            role: "agent",
            parts: [{ kind: "text", text: "x" }],
          }),
          "",
          rpc({
            kind: "artifact-update",
            taskId: 999,
            artifact: {
              artifactId: "a1",
              parts: [{ kind: "text", text: "x" }],
            },
          }),
          "",
          rpc({
            kind: "status-update",
            taskId: "t1",
            contextId: "ctx-1",
            status: { state: "working" },
          }),
          "",
          "",
        ]),
      );

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      expect(events).toHaveLength(1);
      expect(events[0]!.type).toBe("statusUpdate");
    });

    it("accepts kind-discriminated frames that omit contextId", async () => {
      fetchMock.mockResolvedValue(
        mockSSEResponse([
          rpc({
            kind: "status-update",
            taskId: "t1",
            status: { state: "working" },
          }),
          "",
          rpc({
            kind: "artifact-update",
            taskId: "t1",
            artifact: {
              artifactId: "a1",
              parts: [{ kind: "text", text: "x" }],
            },
          }),
          "",
          rpc({ kind: "task", id: "t1", status: { state: "working" } }),
          "",
          rpc({
            kind: "message",
            messageId: "m1",
            role: "agent",
            parts: [{ kind: "text", text: "x" }],
          }),
          "",
          "",
        ]),
      );

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      expect(events.map((event) => event.type)).toEqual([
        "statusUpdate",
        "artifactUpdate",
        "task",
        "message",
      ]);
    });

    it("parses flat message and artifact-update results", async () => {
      fetchMock.mockResolvedValue(
        mockSSEResponse([
          rpc({
            kind: "message",
            messageId: "m1",
            role: "agent",
            parts: [{ kind: "text", text: "hello" }],
          }),
          "",
          rpc({
            kind: "artifact-update",
            taskId: "t1",
            contextId: "ctx-1",
            artifact: {
              artifactId: "a1",
              parts: [{ kind: "text", text: "x" }],
            },
          }),
          "",
          "",
        ]),
      );

      const events: A2AStreamEvent[] = [];
      for await (const event of client.streamMessage(userMessage)) {
        events.push(event);
      }

      expect(events.map((e) => e.type)).toEqual(["message", "artifactUpdate"]);
    });
  });
});
