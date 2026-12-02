import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAdkSessionAdapter } from "./AdkSessionAdapter";
import { projectAdkToolApprovals } from "./adkToolApproval";
import type { AdkMessage } from "./types";

// ── Helpers ──

const mockFetch =
  vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>();

beforeEach(() => {
  vi.stubGlobal("fetch", mockFetch);
  mockFetch.mockReset();
});

const baseOptions = {
  apiUrl: "http://localhost:8000",
  appName: "my-app",
  userId: "user-1",
};

const expectedBaseUrl =
  "http://localhost:8000/apps/my-app/users/user-1/sessions";

describe("createAdkSessionAdapter - load cancellation", () => {
  it("aborts while dynamic headers are pending", async () => {
    const controller = new AbortController();
    const reason = new Error("cancelled");
    const { load } = createAdkSessionAdapter({
      ...baseOptions,
      headers: () => new Promise<Record<string, string>>(() => {}),
    });

    const result = load("session-1", { signal: controller.signal });
    controller.abort(reason);

    await expect(result).rejects.toBe(reason);
    expect(mockFetch).not.toHaveBeenCalled();
  });
});

// ── adapter.list() ──

describe("createAdkSessionAdapter - list", () => {
  it("fetches sessions and maps them to RemoteThreadMetadata", async () => {
    const sessions = [
      { id: "s1", app_name: "my-app", user_id: "user-1" },
      { id: "s2", app_name: "my-app", user_id: "user-1" },
    ];
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify(sessions), { status: 200 }),
    );

    const { adapter } = createAdkSessionAdapter(baseOptions);
    const result = await adapter.list();

    expect(mockFetch).toHaveBeenCalledOnce();
    expect(mockFetch.mock.calls[0]![0]).toBe(expectedBaseUrl);
    expect(result.threads).toHaveLength(2);
    expect(result.threads[0]).toMatchObject({
      status: "regular",
      remoteId: "s1",
      externalId: "s1",
      title: undefined,
    });
    expect(result.threads[1]).toMatchObject({
      status: "regular",
      remoteId: "s2",
      externalId: "s2",
    });
  });

  it("returns empty array when no sessions exist", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify([]), { status: 200 }),
    );

    const { adapter } = createAdkSessionAdapter(baseOptions);
    const result = await adapter.list();

    expect(result.threads).toHaveLength(0);
  });

  it("rejects a successful response that is not a session array", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({}), { status: 200 }),
    );

    const { adapter } = createAdkSessionAdapter(baseOptions);

    await expect(adapter.list()).rejects.toThrow(
      "Invalid ADK session list response: expected an array of sessions.",
    );
  });

  it("rejects session list entries without a valid id", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify([{ id: "s1" }, {}]), { status: 200 }),
    );

    const { adapter } = createAdkSessionAdapter(baseOptions);

    await expect(adapter.list()).rejects.toThrow(
      'Invalid ADK session list response: session at index 1 must have a non-empty string "id".',
    );
  });

  it("throws when response is not ok", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response("Server error", { status: 500 }),
    );

    const { adapter } = createAdkSessionAdapter(baseOptions);
    await expect(adapter.list()).rejects.toThrow(
      "Failed to list sessions: 500",
    );
  });

  it("passes custom headers", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify([]), { status: 200 }),
    );

    const { adapter } = createAdkSessionAdapter({
      ...baseOptions,
      headers: { Authorization: "Bearer tok" },
    });
    await adapter.list();

    const init = mockFetch.mock.calls[0]![1]!;
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer tok",
    );
  });

  it("resolves dynamic headers from a function", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify([]), { status: 200 }),
    );

    const { adapter } = createAdkSessionAdapter({
      ...baseOptions,
      headers: async () => ({ "X-Dynamic": "val" }),
    });
    await adapter.list();

    const init = mockFetch.mock.calls[0]![1]!;
    expect((init.headers as Record<string, string>)["X-Dynamic"]).toBe("val");
  });
});

// ── adapter.initialize() ──

describe("createAdkSessionAdapter - initialize", () => {
  it("creates a new session via POST and returns remoteId/externalId", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ id: "new-session-1" }), { status: 200 }),
    );

    const { adapter } = createAdkSessionAdapter(baseOptions);
    const result = await adapter.initialize("thread-1");

    expect(mockFetch).toHaveBeenCalledOnce();
    const [url, init] = mockFetch.mock.calls[0]!;
    expect(url).toBe(expectedBaseUrl);
    expect(init?.method).toBe("POST");
    expect(init?.headers).toMatchObject({
      "Content-Type": "application/json",
    });
    expect(JSON.parse(init?.body as string)).toEqual({});
    expect(result).toMatchObject({
      remoteId: "new-session-1",
      externalId: "new-session-1",
    });
  });

  it("throws when POST fails", async () => {
    mockFetch.mockResolvedValueOnce(new Response("Forbidden", { status: 403 }));

    const { adapter } = createAdkSessionAdapter(baseOptions);
    await expect(adapter.initialize("thread-1")).rejects.toThrow(
      "Failed to create session: 403",
    );
  });

  it("rejects a successful response without a session id", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({}), { status: 200 }),
    );

    const { adapter } = createAdkSessionAdapter(baseOptions);

    await expect(adapter.initialize("thread-1")).rejects.toThrow(
      'Invalid ADK session create response: expected an object with a non-empty string "id".',
    );
  });
});

// ── adapter.delete() ──

describe("createAdkSessionAdapter - delete", () => {
  it("sends DELETE to the session URL", async () => {
    mockFetch.mockResolvedValueOnce(new Response("", { status: 200 }));

    const { adapter } = createAdkSessionAdapter(baseOptions);
    await adapter.delete("session-1");

    expect(mockFetch).toHaveBeenCalledOnce();
    const [url, init] = mockFetch.mock.calls[0]!;
    expect(url).toBe(`${expectedBaseUrl}/session-1`);
    expect(init?.method).toBe("DELETE");
  });

  it("ignores 404 responses", async () => {
    mockFetch.mockResolvedValueOnce(new Response("Not found", { status: 404 }));

    const { adapter } = createAdkSessionAdapter(baseOptions);
    await expect(adapter.delete("missing-session")).resolves.toBeUndefined();
  });

  it("throws on other error responses", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response("Server error", { status: 500 }),
    );

    const { adapter } = createAdkSessionAdapter(baseOptions);
    await expect(adapter.delete("session-1")).rejects.toThrow(
      "Failed to delete session: 500",
    );
  });

  it("URL-encodes the remoteId", async () => {
    mockFetch.mockResolvedValueOnce(new Response("", { status: 200 }));

    const { adapter } = createAdkSessionAdapter(baseOptions);
    await adapter.delete("session/with spaces");

    const url = mockFetch.mock.calls[0]![0] as string;
    expect(url).toBe(`${expectedBaseUrl}/session%2Fwith%20spaces`);
  });
});

// ── adapter.rename / archive / unarchive ──

describe("createAdkSessionAdapter - no-op methods", () => {
  it("rename/archive/unarchive resolve without hitting the network", async () => {
    const { adapter } = createAdkSessionAdapter(baseOptions);
    await expect(adapter.rename("s1", "New Title")).resolves.toBeUndefined();
    await expect(adapter.archive("s1")).resolves.toBeUndefined();
    await expect(adapter.unarchive("s1")).resolves.toBeUndefined();
    expect(mockFetch).not.toHaveBeenCalled();
  });
});

// ── adapter.generateTitle ──

describe("createAdkSessionAdapter - generateTitle", () => {
  it("closes its title stream when title generation is unsupported", async () => {
    const { adapter } = createAdkSessionAdapter(baseOptions);
    const stream = await adapter.generateTitle("s1", []);

    await expect(stream.getReader().read()).resolves.toEqual({
      done: true,
      value: undefined,
    });
  });
});

// ── adapter.fetch() ──

describe("createAdkSessionAdapter - fetch", () => {
  it("fetches a session and returns metadata", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ id: "s1" }), { status: 200 }),
    );

    const { adapter } = createAdkSessionAdapter(baseOptions);
    const result = await adapter.fetch("s1");

    expect(mockFetch).toHaveBeenCalledOnce();
    expect(mockFetch.mock.calls[0]![0]).toBe(`${expectedBaseUrl}/s1`);
    expect(result).toMatchObject({
      status: "regular",
      remoteId: "s1",
      externalId: "s1",
      title: undefined,
    });
  });

  it("throws when session is not found", async () => {
    mockFetch.mockResolvedValueOnce(new Response("Not found", { status: 404 }));

    const { adapter } = createAdkSessionAdapter(baseOptions);
    await expect(adapter.fetch("missing")).rejects.toThrow(
      "Session not found: 404",
    );
  });

  it("rejects a successful response without a session id", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({}), { status: 200 }),
    );

    const { adapter } = createAdkSessionAdapter(baseOptions);

    await expect(adapter.fetch("s1")).rejects.toThrow(
      'Invalid ADK session fetch response: expected an object with a non-empty string "id".',
    );
  });
});

// ── load() ──

describe("createAdkSessionAdapter - load", () => {
  it("restores tool failures from stored function responses", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: "s1",
          events: [
            {
              id: "failed",
              author: "user",
              content: {
                parts: [
                  {
                    functionResponse: {
                      id: "tc-1",
                      name: "search",
                      response: { error: "denied" },
                    },
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );
    const { load } = createAdkSessionAdapter(baseOptions);
    const result = await load("s1");
    expect(result.messages).toMatchObject([
      {
        type: "tool",
        tool_call_id: "tc-1",
        status: "error",
        content: JSON.stringify({ error: "denied" }),
      },
    ]);
  });

  it("restores snake_case image and file parts from session history", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: "s1",
          events: [
            {
              id: "media",
              author: "user",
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
            },
          ],
        }),
        { status: 200 },
      ),
    );
    const { load } = createAdkSessionAdapter(baseOptions);
    const result = await load("s1");
    expect(result.messages).toMatchObject([
      {
        type: "human",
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

  it("loads valid events when history contains malformed media", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: "s1",
          events: [
            {
              id: "user-1",
              author: "user",
              content: { parts: [{ text: "before" }] },
            },
            {
              id: "bad-media",
              author: "agent",
              content: {
                parts: [
                  { inlineData: { data: "aGVsbG8=" } },
                  { fileData: { mimeType: "image/png" } },
                ],
              },
            },
            {
              id: "agent-1",
              author: "agent",
              content: { parts: [{ text: "after" }] },
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const { load } = createAdkSessionAdapter(baseOptions);
    const result = await load("s1");

    expect(result.messages).toMatchObject([
      { type: "human", content: "before" },
      { type: "ai", content: [{ type: "text", text: "after" }] },
    ]);
  });

  it("loads valid events when history contains request calls without args", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: "s1",
          events: [
            {
              id: "user-1",
              author: "user",
              content: { parts: [{ text: "before" }] },
            },
            {
              id: "bad-requests",
              author: "agent",
              content: {
                parts: [
                  {
                    functionCall: {
                      name: "adk_request_confirmation",
                      id: "rc-1",
                    },
                  },
                  {
                    functionCall: {
                      name: "adk_request_credential",
                      id: "rc-2",
                    },
                  },
                ],
              },
            },
            {
              id: "agent-1",
              author: "agent",
              content: { parts: [{ text: "after" }] },
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const { load } = createAdkSessionAdapter(baseOptions);
    const result = await load("s1");

    expect(result.messages).toMatchObject([
      { type: "human", content: "before" },
      { type: "ai" },
      { type: "ai", content: [{ type: "text", text: "after" }] },
    ]);
    expect(
      (result.messages[1] as AdkMessage & { type: "ai" }).tool_calls,
    ).toEqual([
      {
        id: "rc-1",
        name: "adk_request_confirmation",
        args: {},
        argsText: "{}",
      },
      {
        id: "rc-2",
        name: "adk_request_credential",
        args: {},
        argsText: "{}",
      },
    ]);
    expect(result.toolConfirmations).toMatchObject([{ toolCallId: "rc-1" }]);
    expect(result.authRequests).toMatchObject([{ toolCallId: "rc-2" }]);
  });

  it("returns the per-turn state the events imply, not just the messages", async () => {
    const session = {
      id: "s1",
      events: [
        {
          id: "e1",
          author: "agent",
          longRunningToolIds: ["tc-1"],
          actions: { stateDelta: { step: 2 }, escalate: true },
          content: {
            role: "model",
            parts: [{ functionCall: { name: "search", id: "tc-1", args: {} } }],
          },
        },
      ],
    };
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify(session), { status: 200 }),
    );

    const { load } = createAdkSessionAdapter(baseOptions);
    const result = await load("s1");

    expect(result.longRunningToolIds).toEqual(["tc-1"]);
    expect(result.stateDelta).toEqual({ step: 2 });
    expect(result.messageMetadata).toBeInstanceOf(Map);
    expect(result.toolConfirmations).toEqual([]);
    expect(result.authRequests).toEqual([]);
  });

  it("reports only the requests the stored replies leave unanswered", async () => {
    const session = {
      id: "s1",
      events: [
        {
          id: "e1",
          author: "agent",
          content: {
            role: "model",
            parts: [
              { functionCall: { name: "transfer", id: "gated-1", args: {} } },
              { functionCall: { name: "calendar", id: "gated-2", args: {} } },
            ],
          },
        },
        {
          id: "e2",
          author: "agent",
          longRunningToolIds: ["conf-1", "cred-1"],
          actions: {
            requestedToolConfirmations: { "gated-1": { hint: "Transfer?" } },
          },
          content: {
            role: "user",
            parts: [
              {
                functionCall: {
                  name: "adk_request_confirmation",
                  id: "conf-1",
                  args: {
                    originalFunctionCall: { id: "gated-1", name: "transfer" },
                    toolConfirmation: { hint: "Transfer?" },
                  },
                },
              },
              {
                functionCall: {
                  name: "adk_request_credential",
                  id: "cred-1",
                  args: {
                    functionCallId: "gated-2",
                    authConfig: { credentialKey: "k" },
                  },
                },
              },
            ],
          },
        },
        {
          id: "e3",
          author: "user",
          content: {
            role: "user",
            parts: [
              {
                functionResponse: {
                  name: "adk_request_confirmation",
                  id: "conf-1",
                  response: { confirmed: true },
                },
              },
            ],
          },
        },
      ],
    };
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify(session), { status: 200 }),
    );

    const { load } = createAdkSessionAdapter(baseOptions);
    const result = await load("s1");

    expect(result.toolConfirmations).toEqual([]);
    expect(result.authRequests).toEqual([
      { toolCallId: "cred-1", authConfig: { credentialKey: "k" } },
    ]);
  });

  it("passes an abort signal through to the request", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ id: "s1", events: [] }), { status: 200 }),
    );
    const controller = new AbortController();

    const { load } = createAdkSessionAdapter(baseOptions);
    await load("s1", { signal: controller.signal });

    const init = mockFetch.mock.calls[0]![1] as RequestInit;
    expect(init.signal).toBe(controller.signal);
  });

  it("reconstructs messages from session events", async () => {
    const session = {
      id: "s1",
      events: [
        {
          id: "e1",
          author: "user",
          content: { role: "user", parts: [{ text: "Hello" }] },
        },
        {
          id: "e2",
          author: "agent",
          content: { role: "model", parts: [{ text: "Hi there!" }] },
        },
      ],
    };
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify(session), { status: 200 }),
    );

    const { load } = createAdkSessionAdapter(baseOptions);
    const result = await load("s1");

    expect(mockFetch).toHaveBeenCalledOnce();
    expect(mockFetch.mock.calls[0]![0]).toBe(`${expectedBaseUrl}/s1`);
    expect(result.messages.length).toBeGreaterThanOrEqual(1);
  });

  it("loads only the messages and tool state that survive a rewind", async () => {
    const user = (id: string, invocationId: string) => ({
      id,
      invocationId,
      author: "user",
      content: { parts: [{ text: id }] },
    });
    mockFetch.mockResolvedValueOnce(
      Response.json({
        id: "s1",
        events: [
          user("first", "i1"),
          user("second", "i2"),
          {
            invocationId: "i2",
            author: "agent",
            longRunningToolIds: ["discarded"],
            actions: {
              escalate: true,
              stateDelta: { "user:theme": "dark", pending: true },
              artifactDelta: { report: 1 },
            },
          },
          user("third", "i3"),
          {
            actions: {
              rewindBeforeInvocationId: "i2",
              stateDelta: { pending: null },
              artifactDelta: { report: 2 },
            },
          },
          user("replacement", "i4"),
        ],
      }),
    );
    const { load } = createAdkSessionAdapter(baseOptions);
    const snapshot = await load("s1");
    expect(snapshot.messages.map((message) => message.id)).toEqual([
      "first",
      "replacement",
    ]);
    expect(snapshot.longRunningToolIds).toEqual([]);
    expect(snapshot.escalated).toBe(false);
    expect(snapshot.stateDelta).toEqual({
      "user:theme": "dark",
      pending: null,
    });
    expect(snapshot.artifactDelta).toEqual({ report: 2 });
  });

  it("returns empty messages when session has no events", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ id: "s1", events: [] }), { status: 200 }),
    );

    const { load } = createAdkSessionAdapter(baseOptions);
    const result = await load("s1");

    expect(result.messages).toEqual([]);
  });

  it("returns empty messages when events field is missing", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ id: "s1" }), { status: 200 }),
    );

    const { load } = createAdkSessionAdapter(baseOptions);
    const result = await load("s1");

    expect(result.messages).toEqual([]);
  });

  it("rejects a successful response without a session id", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({}), { status: 200 }),
    );

    const { load } = createAdkSessionAdapter(baseOptions);

    await expect(load("s1")).rejects.toThrow(
      'Invalid ADK session load response: expected an object with a non-empty string "id".',
    );
  });

  it("rejects a session with a malformed events field", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ id: "s1", events: {} }), { status: 200 }),
    );

    const { load } = createAdkSessionAdapter(baseOptions);

    await expect(load("s1")).rejects.toThrow(
      'Invalid ADK session load response: expected "events" to be an array when present.',
    );
  });

  it("rejects malformed events inside a session history", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ id: "s1", events: [{}] }), {
        status: 200,
      }),
    );

    const { load } = createAdkSessionAdapter(baseOptions);

    await expect(load("s1")).rejects.toThrow(
      "Invalid ADK session event at index 0: expected a non-empty object.",
    );
  });

  it("rejects partial replay when a history event is malformed", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          id: "s1",
          events: [
            {
              id: "e1",
              author: "user",
              content: { role: "user", parts: [{ text: "Hello" }] },
            },
            {},
          ],
        }),
        { status: 200 },
      ),
    );

    const { load } = createAdkSessionAdapter(baseOptions);

    await expect(load("s1")).rejects.toThrow(
      "Invalid ADK session event at index 1: expected a non-empty object.",
    );
  });

  it("throws when session fetch fails", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response("Server error", { status: 500 }),
    );

    const { load } = createAdkSessionAdapter(baseOptions);
    await expect(load("s1")).rejects.toThrow("Failed to load session: 500");
  });

  it("URL-encodes the sessionId", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ id: "s/1", events: [] }), { status: 200 }),
    );

    const { load } = createAdkSessionAdapter(baseOptions);
    await load("s/1");

    expect(mockFetch.mock.calls[0]![0]).toBe(`${expectedBaseUrl}/s%2F1`);
  });

  it("passes custom headers to the load request", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ id: "s1", events: [] }), { status: 200 }),
    );

    const { load } = createAdkSessionAdapter({
      ...baseOptions,
      headers: { Authorization: "Bearer tok" },
    });
    await load("s1");

    const init = mockFetch.mock.calls[0]![1]!;
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer tok",
    );
  });
});

describe("createAdkSessionAdapter - load replays tool confirmations", () => {
  const CONFIRMATION_CALL = "conf-1";

  const confirmationSession = (response: unknown) => ({
    id: "s1",
    events: [
      {
        id: "e1",
        author: "agent",
        longRunningToolIds: [CONFIRMATION_CALL],
        content: {
          role: "model",
          parts: [
            {
              functionCall: {
                id: CONFIRMATION_CALL,
                name: "adk_request_confirmation",
                args: {
                  originalFunctionCall: { id: "tc-1", name: "delete_file" },
                  toolConfirmation: { hint: "Delete /tmp/a?" },
                },
              },
            },
          ],
        },
      },
      {
        id: "e2",
        author: "user",
        content: {
          role: "user",
          parts: [
            {
              functionResponse: {
                id: CONFIRMATION_CALL,
                name: "adk_request_confirmation",
                response,
              },
            },
          ],
        },
      },
    ],
  });

  const loadApprovals = async (response: unknown) => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify(confirmationSession(response)), {
        status: 200,
      }),
    );
    const { load } = createAdkSessionAdapter(baseOptions);
    const result = await load("s1");
    return {
      messages: result.messages,
      longRunningToolIds: result.longRunningToolIds,
      approvals: projectAdkToolApprovals(result.messages).approvals,
    };
  };

  it("settles an answered long-running tool on replay", async () => {
    const { longRunningToolIds } = await loadApprovals({ confirmed: true });

    expect(longRunningToolIds).toEqual([]);
  });

  it("keeps a user-authored confirmation reply as a tool message", async () => {
    const { messages } = await loadApprovals({ confirmed: true });

    expect(messages.map((m) => m.type)).toEqual(["ai", "tool"]);
    expect(messages[1]).toMatchObject({
      type: "tool",
      tool_call_id: CONFIRMATION_CALL,
      name: "adk_request_confirmation",
    });
  });

  it.each([
    ["direct", { confirmed: true }, { approved: true }],
    ["direct denial", { confirmed: false }, { approved: false }],
    [
      "wrapped",
      { response: JSON.stringify({ confirmed: true }) },
      { approved: true },
    ],
    [
      "wrapped denial",
      { response: JSON.stringify({ confirmed: false }) },
      { approved: false },
    ],
  ])(
    "projects a settled gate from a replayed %s reply",
    async (_name, response, expected) => {
      const { approvals } = await loadApprovals(response);

      expect(approvals.get(CONFIRMATION_CALL)).toEqual({
        id: CONFIRMATION_CALL,
        ...expected,
      });
    },
  );

  it("leaves the gate pending when the replayed reply is unreadable", async () => {
    const { approvals } = await loadApprovals({ response: "not json" });

    expect(approvals.get(CONFIRMATION_CALL)).toEqual({
      id: CONFIRMATION_CALL,
    });
  });
});

describe("createAdkSessionAdapter - artifacts", () => {
  it("lists names from current and legacy artifact responses", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify(["report.pdf", { filename: "chart.png" }]), {
        status: 200,
      }),
    );

    const { artifacts } = createAdkSessionAdapter(baseOptions);

    await expect(artifacts.list("s1")).resolves.toEqual([
      "report.pdf",
      "chart.png",
    ]);
    expect(mockFetch.mock.calls[0]![0]).toBe(`${expectedBaseUrl}/s1/artifacts`);
  });

  it("rejects an artifact list that is not an array", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({}), { status: 200 }),
    );

    const { artifacts } = createAdkSessionAdapter(baseOptions);

    await expect(artifacts.list("s1")).rejects.toThrow(
      "Invalid ADK artifact list response: expected an array of artifact names.",
    );
  });

  it("rejects malformed artifact list entries", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify(["report.pdf", {}]), { status: 200 }),
    );

    const { artifacts } = createAdkSessionAdapter(baseOptions);

    await expect(artifacts.list("s1")).rejects.toThrow(
      'Invalid ADK artifact list response: artifact at index 1 must be a non-empty string or an object with a non-empty string "filename".',
    );
  });

  it.each([
    ["text", { text: "artifact contents" }],
    [
      "inline data",
      { inlineData: { mimeType: "image/png", data: "aGVsbG8=" } },
    ],
    ["file data", { fileData: { fileUri: "https://example.test/report.pdf" } }],
  ])("loads valid %s artifacts", async (_label, artifact) => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify(artifact), { status: 200 }),
    );

    const { artifacts } = createAdkSessionAdapter(baseOptions);

    await expect(artifacts.load("s1", "report.pdf")).resolves.toEqual(artifact);
  });

  it.each([
    [
      "inline data",
      { inline_data: { mime_type: "application/pdf", data: "aGVsbG8=" } },
      { inlineData: { mimeType: "application/pdf", data: "aGVsbG8=" } },
    ],
    [
      "file data",
      {
        file_data: {
          mime_type: "application/pdf",
          file_uri: "https://example.test/report.pdf",
        },
      },
      {
        fileData: {
          mimeType: "application/pdf",
          fileUri: "https://example.test/report.pdf",
        },
      },
    ],
  ])(
    "normalizes snake_case %s artifact responses",
    async (_label, value, expected) => {
      mockFetch.mockResolvedValueOnce(
        new Response(JSON.stringify(value), { status: 200 }),
      );

      const { artifacts } = createAdkSessionAdapter(baseOptions);

      await expect(artifacts.load("s1", "report.pdf")).resolves.toMatchObject(
        expected,
      );
    },
  );

  it("prefers camelCase artifact fields when both aliases are present", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          inlineData: {
            mimeType: "image/png",
            mime_type: "application/pdf",
            data: "right",
          },
          inline_data: { mime_type: "text/plain", data: "wrong" },
          fileData: {
            mimeType: "application/pdf",
            mime_type: "image/png",
            fileUri: "https://example.test/right.pdf",
            file_uri: "https://example.test/wrong.png",
          },
          file_data: { file_uri: "https://example.test/other.png" },
        }),
        { status: 200 },
      ),
    );

    const { artifacts } = createAdkSessionAdapter(baseOptions);

    await expect(artifacts.load("s1", "report.pdf")).resolves.toMatchObject({
      inlineData: { mimeType: "image/png", data: "right" },
      fileData: {
        mimeType: "application/pdf",
        fileUri: "https://example.test/right.pdf",
      },
    });
  });

  it("rejects an artifact without supported content", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({}), { status: 200 }),
    );

    const { artifacts } = createAdkSessionAdapter(baseOptions);

    await expect(artifacts.load("s1", "report.pdf")).rejects.toThrow(
      'Invalid ADK artifact load response: expected an object containing "text", "inlineData", or "fileData".',
    );
  });

  it.each([
    [
      "text",
      { text: 42 },
      'Invalid ADK artifact load response: "text" must be a string when present.',
    ],
    [
      "inline data",
      { inlineData: { mimeType: "image/png" } },
      'Invalid ADK artifact load response: "inlineData" must contain string "mimeType" and "data" fields.',
    ],
    [
      "file data",
      { fileData: { mimeType: "application/pdf" } },
      'Invalid ADK artifact load response: "fileData" must contain a string "fileUri" and an optional string "mimeType" field.',
    ],
  ])("rejects malformed %s artifact content", async (_label, value, error) => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify(value), { status: 200 }),
    );

    const { artifacts } = createAdkSessionAdapter(baseOptions);

    await expect(artifacts.load("s1", "report.pdf")).rejects.toThrow(error);
  });

  it("lists artifact versions", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify([0, 1, 2]), { status: 200 }),
    );

    const { artifacts } = createAdkSessionAdapter(baseOptions);

    await expect(artifacts.listVersions("s1", "report.pdf")).resolves.toEqual([
      0, 1, 2,
    ]);
  });

  it("rejects an artifact version list that is not an array", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify({}), { status: 200 }),
    );

    const { artifacts } = createAdkSessionAdapter(baseOptions);

    await expect(artifacts.listVersions("s1", "report.pdf")).rejects.toThrow(
      "Invalid ADK artifact versions response: expected an array of version numbers.",
    );
  });

  it("rejects malformed artifact version entries", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify([0, "1"]), { status: 200 }),
    );

    const { artifacts } = createAdkSessionAdapter(baseOptions);

    await expect(artifacts.listVersions("s1", "report.pdf")).rejects.toThrow(
      "Invalid ADK artifact versions response: version at index 1 must be a non-negative integer.",
    );
  });
});

// ── URL construction ──

describe("createAdkSessionAdapter - URL construction", () => {
  it.each(["http://localhost:8000/", "http://localhost:8000//"])(
    "normalizes trailing slashes in apiUrl: %s",
    async (apiUrl) => {
      mockFetch.mockResolvedValueOnce(
        new Response(JSON.stringify([]), { status: 200 }),
      );

      const { adapter } = createAdkSessionAdapter({
        ...baseOptions,
        apiUrl,
      });
      await adapter.list();

      expect(mockFetch.mock.calls[0]![0]).toBe(expectedBaseUrl);
    },
  );

  it("encodes special characters in appName and userId", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(JSON.stringify([]), { status: 200 }),
    );

    const { adapter } = createAdkSessionAdapter({
      apiUrl: "http://localhost:8000",
      appName: "my app/special",
      userId: "user@1",
    });
    await adapter.list();

    const url = mockFetch.mock.calls[0]![0] as string;
    expect(url).toBe(
      "http://localhost:8000/apps/my%20app%2Fspecial/users/user%401/sessions",
    );
  });
});
