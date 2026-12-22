import { describe, expect, it, vi } from "vitest";
import { createAdkApiRoute } from "./createAdkApiRoute";

describe("createAdkApiRoute", () => {
  it.each([undefined, "sent-user"])(
    "forwards user message metadata to runAsync when messageId is %j",
    async (messageId) => {
      const runAsync = vi.fn(async function* () {});
      const handler = createAdkApiRoute({
        runner: { runAsync },
        userId: "user-1",
        sessionId: "session-1",
      });
      const response = await handler(
        new Request("https://example.test/api/adk", {
          method: "POST",
          body: JSON.stringify({ message: "Hello", messageId }),
        }),
      );
      await response.text();
      expect(runAsync).toHaveBeenCalledExactlyOnceWith({
        userId: "user-1",
        sessionId: "session-1",
        newMessage: { role: "user", parts: [{ text: "Hello" }] },
        ...(messageId !== undefined && {
          customMetadata: { assistant_ui_message_id: messageId },
        }),
      });
    },
  );

  it("creates the client thread session before the first run", async () => {
    const sessions = new Set<string>();
    const getSession = vi.fn(async ({ sessionId }: { sessionId: string }) =>
      sessions.has(sessionId) ? { id: sessionId } : undefined,
    );
    const createSession = vi.fn(
      async ({ sessionId }: { sessionId: string }) => {
        sessions.add(sessionId);
        return { id: sessionId };
      },
    );
    const runAsync = vi.fn((options: Record<string, unknown>) => {
      expect(sessions.has(options.sessionId as string)).toBe(true);
      return (async function* () {})();
    });
    const sessionId = vi.fn(
      (_request: Request, clientSessionId: string | undefined) => {
        if (!clientSessionId) throw new Error("Missing session ID");
        return `scoped-${clientSessionId}`;
      },
    );
    const handler = createAdkApiRoute({
      runner: {
        appName: "test-app",
        sessionService: { getSession, createSession },
        runAsync,
      },
      userId: "user-1",
      sessionId,
    });

    await handler(
      new Request("https://example.test/api/adk", {
        method: "POST",
        body: JSON.stringify({ message: "Hello", sessionId: "thread-1" }),
      }),
    );

    expect(sessionId).toHaveBeenCalledWith(expect.any(Request), "thread-1");
    expect(createSession).toHaveBeenCalledWith({
      appName: "test-app",
      userId: "user-1",
      sessionId: "scoped-thread-1",
    });
    expect(runAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user-1",
        sessionId: "scoped-thread-1",
      }),
    );
  });

  it("uses a separate session for each thread of the same user", async () => {
    const getSession = vi.fn(async () => undefined);
    const createSession = vi.fn(
      async ({ sessionId }: { sessionId: string }) => ({
        id: sessionId,
      }),
    );
    const runAsync = vi.fn(async function* (
      _options: Record<string, unknown>,
    ) {});
    const handler = createAdkApiRoute({
      runner: {
        appName: "test-app",
        sessionService: { getSession, createSession },
        runAsync,
      },
      userId: "user-1",
      sessionId: (_request, clientSessionId) => {
        if (!clientSessionId) throw new Error("Missing session ID");
        return clientSessionId;
      },
    });

    for (const threadId of ["thread-1", "thread-2"]) {
      await handler(
        new Request("https://example.test/api/adk", {
          method: "POST",
          body: JSON.stringify({ message: "Hello", sessionId: threadId }),
        }),
      );
    }

    expect(getSession).toHaveBeenCalledTimes(2);
    expect(getSession).toHaveBeenNthCalledWith(1, {
      appName: "test-app",
      userId: "user-1",
      sessionId: "thread-1",
    });
    expect(getSession).toHaveBeenNthCalledWith(2, {
      appName: "test-app",
      userId: "user-1",
      sessionId: "thread-2",
    });
    expect(createSession).toHaveBeenCalledTimes(2);
    expect(createSession).toHaveBeenNthCalledWith(1, {
      appName: "test-app",
      userId: "user-1",
      sessionId: "thread-1",
    });
    expect(createSession).toHaveBeenNthCalledWith(2, {
      appName: "test-app",
      userId: "user-1",
      sessionId: "thread-2",
    });
    expect(runAsync).toHaveBeenCalledTimes(2);
    expect(runAsync.mock.calls[0]?.[0]).toMatchObject({
      userId: "user-1",
      sessionId: "thread-1",
    });
    expect(runAsync.mock.calls[1]?.[0]).toMatchObject({
      userId: "user-1",
      sessionId: "thread-2",
    });
  });

  it("resolves a supplied session ID only within the authenticated user", async () => {
    const getSession = vi.fn(async ({ userId }: { userId: string }) =>
      userId === "user-a" ? { id: "user-a-session" } : undefined,
    );
    const createSession = vi.fn(
      async ({ sessionId }: { sessionId: string }) => ({
        id: sessionId,
      }),
    );
    const runAsync = vi.fn(async function* () {});
    const authenticatedUsers = new WeakMap<Request, string>();
    const handler = createAdkApiRoute({
      runner: {
        appName: "test-app",
        sessionService: { getSession, createSession },
        runAsync,
      },
      userId: (request) => {
        const userId = authenticatedUsers.get(request);
        if (!userId) throw new Error("Unauthenticated");
        return userId;
      },
      sessionId: (_request, clientSessionId) => {
        if (!clientSessionId) throw new Error("Missing session ID");
        return clientSessionId;
      },
    });
    const request = new Request("https://example.test/api/adk", {
      method: "POST",
      body: JSON.stringify({ message: "Hello", sessionId: "user-a-session" }),
    });
    authenticatedUsers.set(request, "user-b");

    await handler(request);

    expect(getSession).toHaveBeenCalledExactlyOnceWith({
      appName: "test-app",
      userId: "user-b",
      sessionId: "user-a-session",
    });
    expect(createSession).toHaveBeenCalledExactlyOnceWith({
      appName: "test-app",
      userId: "user-b",
      sessionId: "user-a-session",
    });
    expect(runAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user-b",
        sessionId: "user-a-session",
      }),
    );
  });

  it("shares session creation across concurrent first requests", async () => {
    let created = false;
    const getSession = vi.fn(async () =>
      created ? { id: "thread-1" } : undefined,
    );
    let releaseCreation!: () => void;
    let markCreationStarted!: () => void;
    const creationStarted = new Promise<void>((resolve) => {
      markCreationStarted = resolve;
    });
    const createSession = vi.fn(async () => {
      markCreationStarted();
      await new Promise<void>((resolve) => {
        releaseCreation = resolve;
      });
      created = true;
      return { id: "thread-1" };
    });
    const runAsync = vi.fn(async function* () {});
    const sessionId = vi.fn(
      (_request: Request, clientSessionId: string | undefined) =>
        clientSessionId ?? "missing",
    );
    const handler = createAdkApiRoute({
      runner: {
        appName: "test-app",
        sessionService: { getSession, createSession },
        runAsync,
      },
      userId: "user-1",
      sessionId,
    });
    const makeRequest = () =>
      new Request("https://example.test/api/adk", {
        method: "POST",
        body: JSON.stringify({ message: "Hello", sessionId: "thread-1" }),
      });

    const firstRequest = handler(makeRequest());
    await creationStarted;
    const secondRequest = handler(makeRequest());
    await vi.waitFor(() => expect(sessionId).toHaveBeenCalledTimes(2));
    await Promise.resolve();
    releaseCreation();
    const firstResponse = await firstRequest;
    const firstBody = firstResponse.text();
    const secondResponse = await secondRequest;
    await Promise.all([firstBody, secondResponse.text()]);

    expect(getSession).toHaveBeenCalledTimes(2);
    expect(createSession).toHaveBeenCalledTimes(1);
    expect(runAsync).toHaveBeenCalledTimes(2);
  });

  it("continues when another process creates the session first", async () => {
    let exists = false;
    const getSession = vi.fn(async () =>
      exists ? { id: "thread-1" } : undefined,
    );
    const createSession = vi.fn(async () => {
      exists = true;
      throw new Error("Session already exists");
    });
    const runAsync = vi.fn(async function* () {});
    const handler = createAdkApiRoute({
      runner: {
        appName: "test-app",
        sessionService: { getSession, createSession },
        runAsync,
      },
      userId: "user-1",
      sessionId: "thread-1",
    });

    await handler(
      new Request("https://example.test/api/adk", {
        method: "POST",
        body: JSON.stringify({ message: "Hello" }),
      }),
    );

    expect(getSession).toHaveBeenCalledTimes(2);
    expect(createSession).toHaveBeenCalledOnce();
    expect(runAsync).toHaveBeenCalledOnce();
  });

  it("preserves create failures when the session still does not exist", async () => {
    const failure = new Error("database unavailable");
    const getSession = vi.fn(async () => undefined);
    const createSession = vi.fn(async () => {
      throw failure;
    });
    const runAsync = vi.fn(async function* () {});
    const handler = createAdkApiRoute({
      runner: {
        appName: "test-app",
        sessionService: { getSession, createSession },
        runAsync,
      },
      userId: "user-1",
      sessionId: "thread-1",
    });

    await expect(
      handler(
        new Request("https://example.test/api/adk", {
          method: "POST",
          body: JSON.stringify({ message: "Hello" }),
        }),
      ),
    ).rejects.toBe(failure);
    expect(getSession).toHaveBeenCalledTimes(2);
    expect(runAsync).not.toHaveBeenCalled();
  });

  describe("checkpoint rewind", () => {
    const functionResponsePart = {
      functionResponse: {
        name: "search",
        id: "call-1",
        response: { ok: true },
      },
    };
    const sessionEvents = (): Array<
      Record<string, unknown> & { id: string }
    > => [
      {
        id: "event-1",
        invocationId: "inv-1",
        author: "user",
        content: { role: "user", parts: [{ text: "first" }] },
        customMetadata: { assistant_ui_message_id: "message-1" },
      },
      {
        id: "event-2",
        invocationId: "inv-1",
        author: "agent",
        content: { role: "model", parts: [{ text: "first answer" }] },
      },
      {
        id: "event-3",
        invocationId: "inv-2",
        author: "user",
        content: {
          role: "user",
          parts: [functionResponsePart, { text: "second" }],
        },
        customMetadata: { assistant_ui_message_id: "message-2" },
      },
      {
        id: "event-4",
        invocationId: "inv-2",
        author: "agent",
        content: { role: "model", parts: [{ text: "second answer" }] },
      },
    ];

    const request = (body: Record<string, unknown>) =>
      new Request("https://example.test/api/adk", {
        method: "POST",
        body: JSON.stringify(body),
      });

    it("rewinds before an edit and prepends the original function responses", async () => {
      const events = sessionEvents();
      const getSession = vi.fn(async () => ({ id: "thread-1", events }));
      const createSession = vi.fn(async () => ({ id: "thread-1", events: [] }));
      const rewindAsync = vi.fn(async () => {});
      const runAsync = vi.fn(async function* () {});
      const handler = createAdkApiRoute({
        runner: {
          appName: "test-app",
          sessionService: { getSession, createSession },
          rewindAsync,
          runAsync,
        },
        userId: "user-1",
        sessionId: "thread-1",
      });

      const response = await handler(
        request({
          message: "second edited",
          messageId: "message-2",
          checkpointId: "inv-2",
        }),
      );
      await response.text();

      expect(rewindAsync).toHaveBeenCalledExactlyOnceWith({
        userId: "user-1",
        sessionId: "thread-1",
        rewindBeforeInvocationId: "inv-2",
      });
      expect(runAsync).toHaveBeenCalledExactlyOnceWith({
        userId: "user-1",
        sessionId: "thread-1",
        newMessage: {
          role: "user",
          parts: [functionResponsePart, { text: "second edited" }],
        },
        customMetadata: { assistant_ui_message_id: "message-2" },
      });
      expect(rewindAsync.mock.invocationCallOrder[0]!).toBeLessThan(
        runAsync.mock.invocationCallOrder[0]!,
      );
    });

    it("resubmits the original invocation input on reload", async () => {
      const events = sessionEvents();
      const getSession = vi.fn(async () => ({ id: "thread-1", events }));
      const createSession = vi.fn(async () => ({ id: "thread-1", events: [] }));
      const rewindAsync = vi.fn(async () => {});
      const runAsync = vi.fn(async function* () {});
      const handler = createAdkApiRoute({
        runner: {
          appName: "test-app",
          sessionService: { getSession, createSession },
          rewindAsync,
          runAsync,
        },
        userId: "user-1",
        sessionId: "thread-1",
      });

      const response = await handler(
        request({ parts: [{ text: "" }], checkpointId: "inv-2" }),
      );
      await response.text();

      expect(runAsync).toHaveBeenCalledExactlyOnceWith({
        userId: "user-1",
        sessionId: "thread-1",
        newMessage: {
          role: "user",
          parts: [functionResponsePart, { text: "second" }],
        },
        customMetadata: { assistant_ui_message_id: "message-2" },
      });
    });

    it("truncates the session when the runner has no rewindAsync", async () => {
      const events = sessionEvents();
      events[1] = {
        ...events[1]!,
        actions: { stateDelta: { pinned: "first", "user:team": "old" } },
      };
      events[3] = {
        ...events[3]!,
        actions: { stateDelta: { pinned: "second" } },
      };
      const calls: string[] = [];
      const rewoundSession = { id: "thread-1", events: [] };
      const getSession = vi.fn(async () => ({
        id: "thread-1",
        events,
        state: { initial: "keep", pinned: "second" },
      }));
      const createSession = vi.fn(async () => {
        calls.push("create");
        return rewoundSession;
      });
      const deleteSession = vi.fn(async () => {
        calls.push("delete");
      });
      const appendEvent = vi.fn(
        async ({ event }: { session: unknown; event: unknown }) => {
          calls.push(`append:${(event as { id: string }).id}`);
          return event;
        },
      );
      const runAsync = vi.fn(async function* () {
        calls.push("run");
      });
      const handler = createAdkApiRoute({
        runner: {
          appName: "test-app",
          sessionService: {
            getSession,
            createSession,
            deleteSession,
            appendEvent,
          },
          runAsync,
        },
        userId: "user-1",
        sessionId: "thread-1",
        allowDestructiveRewindFallback: true,
      });

      const response = await handler(
        request({
          message: "second edited",
          messageId: "message-2",
          checkpointId: "inv-2",
        }),
      );
      await response.text();

      expect(deleteSession).toHaveBeenCalledExactlyOnceWith({
        appName: "test-app",
        userId: "user-1",
        sessionId: "thread-1",
      });
      expect(createSession).toHaveBeenCalledExactlyOnceWith({
        appName: "test-app",
        userId: "user-1",
        sessionId: "thread-1",
        state: { initial: "keep" },
      });
      expect(appendEvent.mock.calls).toEqual([
        [{ session: rewoundSession, event: events[0] }],
        [
          {
            session: rewoundSession,
            event: {
              ...events[1],
              actions: { stateDelta: { pinned: "first" } },
            },
          },
        ],
      ]);
      expect(events[1]).toMatchObject({
        actions: { stateDelta: { pinned: "first", "user:team": "old" } },
      });
      expect(calls).toEqual([
        "delete",
        "create",
        "append:event-1",
        "append:event-2",
        "run",
      ]);
    });

    it("restores the original session when fallback replay fails", async () => {
      const events = sessionEvents();
      const failure = new Error("append failed");
      const getSession = vi.fn(async () => ({ id: "thread-1", events }));
      const createSession = vi.fn(async () => ({ id: "thread-1", events: [] }));
      const deleteSession = vi.fn(async () => {});
      let appendAttempts = 0;
      const appendEvent = vi.fn(
        async ({ event }: { session: unknown; event: unknown }) => {
          appendAttempts += 1;
          if (appendAttempts === 2) throw failure;
          return event;
        },
      );
      const runAsync = vi.fn(async function* () {});
      const handler = createAdkApiRoute({
        runner: {
          appName: "test-app",
          sessionService: {
            getSession,
            createSession,
            deleteSession,
            appendEvent,
          },
          runAsync,
        },
        userId: "user-1",
        sessionId: "thread-1",
        allowDestructiveRewindFallback: true,
      });

      await expect(
        handler(
          request({
            message: "second edited",
            messageId: "message-2",
            checkpointId: "inv-2",
          }),
        ),
      ).rejects.toBe(failure);

      expect(deleteSession).toHaveBeenCalledTimes(2);
      expect(createSession).toHaveBeenCalledTimes(2);
      expect(
        appendEvent.mock.calls.map(
          ([{ event }]) => (event as { id: string }).id,
        ),
      ).toEqual([
        "event-1",
        "event-2",
        "event-1",
        "event-2",
        "event-3",
        "event-4",
      ]);
      expect(runAsync).not.toHaveBeenCalled();
    });

    it("refuses the fallback when a discarded invocation changed artifacts", async () => {
      const events = sessionEvents();
      events[3] = {
        ...events[3]!,
        actions: { artifactDelta: { "notes.md": 2 } },
      };
      const getSession = vi.fn(async () => ({ id: "thread-1", events }));
      const createSession = vi.fn(async () => ({ id: "thread-1", events: [] }));
      const deleteSession = vi.fn(async () => {});
      const appendEvent = vi.fn(async () => {});
      const runAsync = vi.fn(async function* () {});
      const handler = createAdkApiRoute({
        runner: {
          appName: "test-app",
          sessionService: {
            getSession,
            createSession,
            deleteSession,
            appendEvent,
          },
          runAsync,
        },
        userId: "user-1",
        sessionId: "thread-1",
        allowDestructiveRewindFallback: true,
      });

      await expect(
        handler(
          request({
            message: "second edited",
            messageId: "message-2",
            checkpointId: "inv-2",
          }),
        ),
      ).rejects.toThrow(/rewindAsync/);
      expect(deleteSession).not.toHaveBeenCalled();
      expect(appendEvent).not.toHaveBeenCalled();
      expect(runAsync).not.toHaveBeenCalled();
    });

    it("keeps app and user state changes from discarded invocations, like native rewind", async () => {
      const events = sessionEvents();
      events[3] = {
        ...events[3]!,
        actions: { stateDelta: { "user:team": "payments" } },
      };
      const getSession = vi.fn(async () => ({ id: "thread-1", events }));
      const createSession = vi.fn(async () => ({ id: "thread-1", events: [] }));
      const deleteSession = vi.fn(async () => {});
      const appendEvent = vi.fn(async () => {});
      const runAsync = vi.fn(async function* () {});
      const handler = createAdkApiRoute({
        runner: {
          appName: "test-app",
          sessionService: {
            getSession,
            createSession,
            deleteSession,
            appendEvent,
          },
          runAsync,
        },
        userId: "user-1",
        sessionId: "thread-1",
        allowDestructiveRewindFallback: true,
      });

      const response = await handler(
        request({
          message: "second edited",
          messageId: "message-2",
          checkpointId: "inv-2",
        }),
      );
      await response.text();

      expect(deleteSession).toHaveBeenCalledOnce();
      expect(appendEvent).toHaveBeenCalledTimes(2);
      expect(runAsync).toHaveBeenCalledOnce();
    });

    it("fails the replacement when the checkpoint has no user input", async () => {
      const events = sessionEvents().filter((event) => event.id !== "event-3");
      const getSession = vi.fn(async () => ({ id: "thread-1", events }));
      const createSession = vi.fn(async () => ({ id: "thread-1", events: [] }));
      const rewindAsync = vi.fn(async () => {});
      const runAsync = vi.fn(async function* () {});
      const handler = createAdkApiRoute({
        runner: {
          appName: "test-app",
          sessionService: { getSession, createSession },
          rewindAsync,
          runAsync,
        },
        userId: "user-1",
        sessionId: "thread-1",
      });

      await expect(
        handler(
          request({
            message: "second edited",
            messageId: "message-2",
            checkpointId: "inv-2",
          }),
        ),
      ).rejects.toThrow(/missing the invocation's user input/);
      expect(rewindAsync).not.toHaveBeenCalled();
      expect(runAsync).not.toHaveBeenCalled();
    });

    it("serializes a rewind behind an in-flight run on the same session", async () => {
      const events = sessionEvents();
      const getSession = vi.fn(async () => ({ id: "thread-1", events }));
      const createSession = vi.fn(async () => ({ id: "thread-1", events: [] }));
      const rewindAsync = vi.fn(async () => {});
      let releaseFirstRun!: () => void;
      let markFirstRunStarted!: () => void;
      const firstRunStarted = new Promise<void>((resolve) => {
        markFirstRunStarted = resolve;
      });
      let runCount = 0;
      const runAsync = vi.fn(async function* () {
        runCount += 1;
        if (runCount === 1) {
          markFirstRunStarted();
          await new Promise<void>((resolve) => {
            releaseFirstRun = resolve;
          });
        }
        yield { id: `run-${runCount}` };
      });
      const handler = createAdkApiRoute({
        runner: {
          appName: "test-app",
          sessionService: { getSession, createSession },
          rewindAsync,
          runAsync,
        },
        userId: "user-1",
        sessionId: "thread-1",
      });

      const firstResponse = await handler(request({ message: "first" }));
      const firstBody = firstResponse.text();
      await firstRunStarted;
      const secondResponse = handler(
        request({
          message: "second edited",
          messageId: "message-2",
          checkpointId: "inv-2",
        }),
      );
      await Promise.resolve();
      expect(rewindAsync).not.toHaveBeenCalled();
      releaseFirstRun();
      await firstBody;
      const second = await secondResponse;
      await second.text();
      expect(rewindAsync).toHaveBeenCalledOnce();
      expect(runAsync).toHaveBeenCalledTimes(2);
    });

    it("acquires the session lock before ensuring the session", async () => {
      const getSession = vi.fn(async () => ({ id: "thread-1", events: [] }));
      const createSession = vi.fn(async () => ({ id: "thread-1", events: [] }));
      let releaseFirstRun!: () => void;
      let markFirstRunStarted!: () => void;
      const firstRunStarted = new Promise<void>((resolve) => {
        markFirstRunStarted = resolve;
      });
      let runCount = 0;
      const runAsync = vi.fn(async function* () {
        runCount += 1;
        if (runCount === 1) {
          markFirstRunStarted();
          await new Promise<void>((resolve) => {
            releaseFirstRun = resolve;
          });
        }
        yield { id: `run-${runCount}` };
      });
      const handler = createAdkApiRoute({
        runner: {
          appName: "test-app",
          sessionService: { getSession, createSession },
          runAsync,
        },
        userId: "user-1",
        sessionId: "thread-1",
      });

      const firstResponse = await handler(request({ message: "first" }));
      const firstBody = firstResponse.text();
      await firstRunStarted;
      const secondResponse = handler(request({ message: "second" }));
      await Promise.resolve();
      expect(getSession).toHaveBeenCalledTimes(1);
      releaseFirstRun();
      await firstBody;
      const second = await secondResponse;
      await second.text();
      expect(getSession).toHaveBeenCalledTimes(2);
      expect(createSession).not.toHaveBeenCalled();
      expect(runAsync).toHaveBeenCalledTimes(2);
    });

    it("aborts the fallback when the session changed after the snapshot", async () => {
      const events = sessionEvents();
      let getCount = 0;
      const getSession = vi.fn(async () => {
        getCount += 1;
        return {
          id: "thread-1",
          events:
            getCount >= 3
              ? [
                  ...events,
                  {
                    id: "event-5",
                    invocationId: "inv-3",
                    author: "user",
                    content: { role: "user", parts: [{ text: "third" }] },
                  },
                ]
              : events,
        };
      });
      const createSession = vi.fn(async () => ({ id: "thread-1", events: [] }));
      const deleteSession = vi.fn(async () => {});
      const appendEvent = vi.fn(async () => {});
      const runAsync = vi.fn(async function* () {});
      const handler = createAdkApiRoute({
        runner: {
          appName: "test-app",
          sessionService: {
            getSession,
            createSession,
            deleteSession,
            appendEvent,
          },
          runAsync,
        },
        userId: "user-1",
        sessionId: "thread-1",
        allowDestructiveRewindFallback: true,
      });

      await expect(
        handler(
          request({
            message: "second edited",
            messageId: "message-2",
            checkpointId: "inv-2",
          }),
        ),
      ).rejects.toThrow(/changed after it was read/);
      expect(deleteSession).not.toHaveBeenCalled();
      expect(appendEvent).not.toHaveBeenCalled();
      expect(runAsync).not.toHaveBeenCalled();
    });

    it("refuses the destructive fallback by default, without deleting the session", async () => {
      const events = sessionEvents();
      const getSession = vi.fn(async () => ({ id: "thread-1", events }));
      const createSession = vi.fn(async () => ({ id: "thread-1", events: [] }));
      const deleteSession = vi.fn(async () => {});
      const appendEvent = vi.fn(async () => {});
      const runAsync = vi.fn(async function* () {});
      const handler = createAdkApiRoute({
        runner: {
          appName: "test-app",
          sessionService: {
            getSession,
            createSession,
            deleteSession,
            appendEvent,
          },
          runAsync,
        },
        userId: "user-1",
        sessionId: "thread-1",
      });

      await expect(
        handler(
          request({
            message: "second edited",
            messageId: "message-2",
            checkpointId: "inv-2",
          }),
        ),
      ).rejects.toThrow(/allowDestructiveRewindFallback/);
      expect(deleteSession).not.toHaveBeenCalled();
      expect(appendEvent).not.toHaveBeenCalled();
      expect(runAsync).not.toHaveBeenCalled();
    });

    it("refuses the fallback when discarded state may hide a session-seeded value", async () => {
      const events = sessionEvents();
      events[3] = {
        ...events[3]!,
        actions: { stateDelta: { seeded: "overwritten", cleared: null } },
      };
      const getSession = vi.fn(async () => ({
        id: "thread-1",
        events,
        state: { seeded: "overwritten" },
      }));
      const createSession = vi.fn(async () => ({ id: "thread-1", events: [] }));
      const deleteSession = vi.fn(async () => {});
      const appendEvent = vi.fn(async () => {});
      const runAsync = vi.fn(async function* () {});
      const handler = createAdkApiRoute({
        runner: {
          appName: "test-app",
          sessionService: {
            getSession,
            createSession,
            deleteSession,
            appendEvent,
          },
          runAsync,
        },
        userId: "user-1",
        sessionId: "thread-1",
        allowDestructiveRewindFallback: true,
      });

      await expect(
        handler(
          request({
            message: "second edited",
            messageId: "message-2",
            checkpointId: "inv-2",
          }),
        ),
      ).rejects.toThrow(/seeded/);
      expect(deleteSession).not.toHaveBeenCalled();
      expect(appendEvent).not.toHaveBeenCalled();
      expect(runAsync).not.toHaveBeenCalled();
    });

    it("releases the session lock when the response is cancelled before the first pull", async () => {
      const getSession = vi.fn(async () => ({ id: "thread-1", events: [] }));
      const createSession = vi.fn(async () => ({ id: "thread-1", events: [] }));
      const runAsync = vi.fn(async function* () {
        yield { id: "run-event" };
      });
      const handler = createAdkApiRoute({
        runner: {
          appName: "test-app",
          sessionService: { getSession, createSession },
          runAsync,
        },
        userId: "user-1",
        sessionId: "thread-1",
      });

      const first = await handler(request({ message: "first" }));
      await first.body!.cancel();

      const second = await Promise.race([
        handler(request({ message: "second" })),
        new Promise<never>((_, reject) =>
          setTimeout(
            () => reject(new Error("second request still locked")),
            1000,
          ),
        ),
      ]);
      await second.text();
      expect(runAsync).toHaveBeenCalledTimes(2);
    });

    it("fails the replacement when the checkpoint invocation is missing", async () => {
      const getSession = vi.fn(async () => ({
        id: "thread-1",
        events: sessionEvents(),
      }));
      const createSession = vi.fn(async () => ({ id: "thread-1", events: [] }));
      const rewindAsync = vi.fn(async () => {});
      const runAsync = vi.fn(async function* () {});
      const handler = createAdkApiRoute({
        runner: {
          appName: "test-app",
          sessionService: { getSession, createSession },
          rewindAsync,
          runAsync,
        },
        userId: "user-1",
        sessionId: "thread-1",
      });

      await expect(
        handler(
          request({
            message: "edited",
            messageId: "message-9",
            checkpointId: "inv-9",
          }),
        ),
      ).rejects.toThrow(/inv-9/);
      expect(rewindAsync).not.toHaveBeenCalled();
      expect(runAsync).not.toHaveBeenCalled();
    });

    it("fails the replacement when the runner cannot rewind", async () => {
      const getSession = vi.fn(async () => ({
        id: "thread-1",
        events: sessionEvents(),
      }));
      const createSession = vi.fn(async () => ({ id: "thread-1", events: [] }));
      const runAsync = vi.fn(async function* () {});
      const handler = createAdkApiRoute({
        runner: {
          appName: "test-app",
          sessionService: { getSession, createSession },
          runAsync,
        },
        userId: "user-1",
        sessionId: "thread-1",
      });

      await expect(
        handler(
          request({
            message: "second edited",
            messageId: "message-2",
            checkpointId: "inv-2",
          }),
        ),
      ).rejects.toThrow(/rewind/i);
      expect(runAsync).not.toHaveBeenCalled();
    });
  });
});
