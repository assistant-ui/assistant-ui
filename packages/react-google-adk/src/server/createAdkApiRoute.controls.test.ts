import { describe, expect, it, vi } from "vitest";
import {
  createAdkApiRoute,
  type CreateAdkApiRouteOptions,
} from "./createAdkApiRoute";

const makeRequest = (body: unknown) =>
  new Request("https://example.test/api/adk", {
    method: "POST",
    body: JSON.stringify(body),
  });

describe("createAdkApiRoute request controls", () => {
  it("does not trust client run configuration or state by default", async () => {
    const runAsync = vi.fn(async function* () {});
    const handler = createAdkApiRoute({
      runner: { runAsync },
      userId: "user-1",
      sessionId: "session-1",
    });

    await handler(
      makeRequest({
        message: "Hello",
        runConfig: { maxLlmCalls: 1_000_000 },
        stateDelta: { "app:role": "admin" },
      }),
    );

    expect(runAsync).toHaveBeenCalledWith({
      userId: "user-1",
      sessionId: "session-1",
      newMessage: { role: "user", parts: [{ text: "Hello" }] },
      abortSignal: expect.any(AbortSignal),
    });
  });

  it("forwards only values returned by server resolvers", async () => {
    const runAsync = vi.fn(async function* () {});
    const resolveRunConfig = vi.fn(() => ({ maxLlmCalls: 10 }));
    const resolveStateDelta = vi.fn(() => ({ taskId: "server-task" }));
    const handler = createAdkApiRoute({
      runner: { runAsync },
      userId: "user-1",
      sessionId: "session-1",
      resolveRunConfig,
      resolveStateDelta,
    });
    const request = makeRequest({
      message: "Hello",
      runConfig: { maxLlmCalls: 1_000_000 },
      stateDelta: { "app:role": "admin" },
    });

    await handler(request);

    expect(resolveRunConfig).toHaveBeenCalledWith(request, {
      maxLlmCalls: 1_000_000,
    });
    expect(resolveStateDelta).toHaveBeenCalledWith(request, {
      "app:role": "admin",
    });
    expect(runAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        runConfig: { maxLlmCalls: 10 },
        stateDelta: { taskId: "server-task" },
      }),
    );
  });
});

describe("checkpoint replacements", () => {
  const checkpoint = {
    sessionId: "thread",
    checkpointId: "turn",
    message: "edit",
    messageId: "edited",
  };
  const original = {
    id: "event",
    invocationId: "turn",
    author: "user",
    customMetadata: { assistant_ui_message_id: "original" },
    content: {
      parts: [
        {
          functionResponse: {
            id: "call",
            name: "lookup",
            response: { ok: true },
          },
        },
        { text: "before" },
      ],
    },
  };
  const setup = () => {
    const session = { events: [original] };
    const runAsync = vi.fn(async function* (
      _input: Record<string, unknown>,
    ) {});
    const commit = vi.fn();
    const runner = {
      appName: "app",
      sessionService: {
        getSession: vi.fn(async () => session),
        createSession: vi.fn(),
      },
      runAsync,
      runFromCheckpoint: vi.fn<
        NonNullable<CreateAdkApiRouteOptions["runner"]["runFromCheckpoint"]>
      >(async ({ prepare }) => {
        const args = prepare(session);
        commit();
        return runAsync(args);
      }),
    };
    const options = { runner, userId: "owner", sessionId: () => "scoped" };
    return { runner, commit, options, route: createAdkApiRoute(options) };
  };

  it("refuses unsupported rewinds before creating or running a session", async () => {
    const { runner, options } = setup();
    const route = createAdkApiRoute({
      ...options,
      runner: {
        appName: runner.appName,
        sessionService: runner.sessionService,
        runAsync: runner.runAsync,
      },
    });
    const response = await route(makeRequest(checkpoint));
    expect(response.status).toBe(409);
    expect(runner.sessionService.createSession).not.toHaveBeenCalled();
    expect(runner.runAsync).not.toHaveBeenCalled();
  });

  it("validates the stored invocation before changing the session", async () => {
    const { runner, route, commit } = setup();
    await expect(
      route(makeRequest({ ...checkpoint, checkpointId: "gone" })),
    ).rejects.toThrow(/user input/);
    expect(commit).not.toHaveBeenCalled();
    expect(runner.runAsync).not.toHaveBeenCalled();
  });

  it("does not run the replacement if the host cannot commit the rewind", async () => {
    const { runner, route } = setup();
    runner.runFromCheckpoint.mockRejectedValueOnce(new Error("conflict"));
    await expect(route(makeRequest(checkpoint))).rejects.toThrow("conflict");
    expect(runner.sessionService.createSession).not.toHaveBeenCalled();
    expect(runner.runAsync).not.toHaveBeenCalled();
  });

  it.each([
    { replacement: "edit" },
    { replacement: "other", checkpointId: "turn" },
    { checkpointId: " " },
    { type: "tool-result", checkpointId: "turn" },
  ])(
    "refuses invalid replacement fields before touching the session: %j",
    async (fields) => {
      const { runner, route } = setup();
      await expect(
        route(makeRequest({ message: "edited", ...fields })),
      ).rejects.toThrow(/Invalid Google ADK/);
      expect(runner.sessionService.getSession).not.toHaveBeenCalled();
      expect(runner.runFromCheckpoint).not.toHaveBeenCalled();
    },
  );

  it("acknowledges a committed replacement even when its event stream fails", async () => {
    const { runner, route } = setup();
    runner.runAsync.mockImplementationOnce(async function* () {
      throw new Error("run failed");
    });
    const response = await route(
      makeRequest({ ...checkpoint, replacement: "edit" }),
    );
    expect(response.headers.get("x-assistant-ui-adk-rewound")).toBe("1");
    expect(await response.text()).toContain("STREAM_ERROR");
  });

  it("restores the original input for a legacy reload without a discriminator", async () => {
    const { runner, route } = setup();
    const response = await route(
      makeRequest({ parts: [{ text: "" }], checkpointId: "turn" }),
    );
    await response.text();
    expect(runner.runAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        newMessage: { role: "user", parts: original.content.parts },
        customMetadata: original.customMetadata,
      }),
    );
  });

  it.each(["edit", "reload"])(
    "rewinds a scoped session before %s and preserves tool responses",
    async (replacement) => {
      const { runner, route } = setup();
      const request = makeRequest({ ...checkpoint, replacement });
      const response = await route(request);
      expect(runner.sessionService.getSession).not.toHaveBeenCalled();
      expect(runner.runFromCheckpoint).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          userId: "owner",
          sessionId: "scoped",
          checkpointId: "turn",
          replacement,
        }),
      );
      await response.text();
      expect(runner.runFromCheckpoint).toHaveBeenCalledBefore(runner.runAsync);
      expect(runner.runAsync).toHaveBeenCalledExactlyOnceWith({
        userId: "owner",
        sessionId: "scoped",
        newMessage: {
          role: "user",
          parts: [
            original.content.parts[0],
            { text: replacement === "reload" ? "before" : "edit" },
          ],
        },
        abortSignal: request.signal,
        customMetadata: {
          assistant_ui_message_id:
            replacement === "reload" ? "original" : "edited",
        },
      });
      expect(response.headers.get("x-assistant-ui-adk-rewound")).toBe("1");
    },
  );
});
