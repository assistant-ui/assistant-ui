/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Tool } from "assistant-stream";
import { AssistantFrameProvider } from "./provider";
import { FRAME_MESSAGE_CHANNEL } from "./types";

const createTool = <TResult>(
  execute: NonNullable<
    Extract<
      Tool<Record<string, unknown>, TResult>,
      { type: "frontend" }
    >["execute"]
  >,
) =>
  ({
    type: "frontend",
    parameters: { type: "object", properties: {} },
    execute,
  }) satisfies Tool<Record<string, unknown>, TResult>;

describe("AssistantFrameProvider", () => {
  let messageHandler: ((event: MessageEvent) => void) | undefined;
  let parentWindow: Window;

  const dispatchToolCall = (
    origin: string,
    source: Window = parentWindow,
    id = "tool-call-1",
    toolName = "sensitiveTool",
    documentId?: string,
  ) => {
    messageHandler?.(
      new MessageEvent("message", {
        data: {
          channel: FRAME_MESSAGE_CHANNEL,
          message: {
            type: "tool-call",
            id,
            toolName,
            args: {},
            ...(documentId !== undefined && { documentId }),
          },
        },
        origin,
        source,
      }),
    );
  };

  const dispatchToolCancel = (
    origin: string,
    source: Window = parentWindow,
    id = "tool-call-1",
  ) => {
    messageHandler?.(
      new MessageEvent("message", {
        data: {
          channel: FRAME_MESSAGE_CHANNEL,
          message: { type: "tool-cancel", id },
        },
        origin,
        source,
      }),
    );
  };

  const dispatchContextRequest = (origin: string, requestId?: string) => {
    messageHandler?.(
      new MessageEvent("message", {
        data: {
          channel: FRAME_MESSAGE_CHANNEL,
          message: {
            type: "model-context-request",
            ...(requestId !== undefined && { requestId }),
          },
        },
        origin,
        source: parentWindow,
      }),
    );
  };

  const sentTo = (origin: string) =>
    (vi.mocked(parentWindow.postMessage).mock.calls as unknown[][])
      .filter(([, target]) => target === origin)
      .map(([data]) => data);

  const expectAcceptedOrigins = (accepted: string, rejected: string) => {
    vi.mocked(parentWindow.postMessage).mockClear();
    dispatchContextRequest(rejected);
    expect(parentWindow.postMessage).not.toHaveBeenCalled();
    dispatchContextRequest(accepted);
    expect(parentWindow.postMessage).toHaveBeenCalledWith(expect.anything(), {
      targetOrigin: accepted,
    });
  };

  beforeEach(() => {
    parentWindow = {
      postMessage: vi.fn(),
    } as unknown as Window;

    Object.defineProperty(window, "parent", {
      value: parentWindow,
      configurable: true,
    });

    vi.spyOn(window, "addEventListener").mockImplementation(
      (event, listener) => {
        if (event === "message" && typeof listener === "function") {
          messageHandler = listener as (event: MessageEvent) => void;
        }
      },
    );
    vi.spyOn(window, "removeEventListener").mockImplementation(() => {});
  });

  it.each([
    null,
    {},
    { type: "tool-call", id: null, toolName: "sensitiveTool", args: {} },
    { type: "tool-call", id: "tool-call-1", toolName: null, args: {} },
    { type: "tool-call", id: "tool-call-1", toolName: "sensitiveTool" },
    { type: "tool-cancel", id: null },
  ])("ignores malformed frame messages", async (message) => {
    const execute = vi.fn(async () => "result");
    AssistantFrameProvider.addModelContextProvider(
      {
        getModelContext: () => ({
          tools: { sensitiveTool: createTool(execute) },
        }),
      },
      "https://parent.example",
    );

    expect(() =>
      messageHandler?.(
        new MessageEvent("message", {
          data: { channel: FRAME_MESSAGE_CHANNEL, message },
          origin: "https://parent.example",
          source: parentWindow,
        }),
      ),
    ).not.toThrow();

    await Promise.resolve();

    expect(execute).not.toHaveBeenCalled();
    expect(parentWindow.postMessage).not.toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.objectContaining({ type: "tool-result" }),
      }),
      expect.anything(),
    );
  });

  afterEach(() => {
    AssistantFrameProvider.dispose();
    vi.restoreAllMocks();
  });

  it("only accepts tool calls from the parent window", async () => {
    const execute = vi.fn(async () => "result");
    AssistantFrameProvider.addModelContextProvider(
      {
        getModelContext: () => ({
          tools: {
            sensitiveTool: createTool(execute),
          },
        }),
      },
      "https://parent.example",
    );

    const otherWindow = {
      postMessage: vi.fn(),
    } as unknown as Window;

    dispatchToolCall("https://parent.example", otherWindow);

    expect(execute).not.toHaveBeenCalled();

    dispatchToolCall("https://parent.example");

    await vi.waitFor(() => expect(execute).toHaveBeenCalledOnce());
  });

  it("defaults to the current origin", async () => {
    const execute = vi.fn(async () => "result");
    AssistantFrameProvider.addModelContextProvider({
      getModelContext: () => ({
        tools: { sensitiveTool: createTool(execute) },
      }),
    });

    expect(parentWindow.postMessage).toHaveBeenLastCalledWith(
      expect.anything(),
      window.location.origin,
    );

    dispatchToolCall("https://untrusted.example");
    expect(execute).not.toHaveBeenCalled();

    dispatchToolCall(window.location.origin);
    await vi.waitFor(() => expect(execute).toHaveBeenCalledOnce());
  });

  it.each(["load-request", ""])(
    "echoes request id %j only on the direct context reply",
    (requestId) => {
      let broadcast: () => void = () => {};
      AssistantFrameProvider.addModelContextProvider({
        getModelContext: () => ({ system: "current page" }),
        subscribe: (listener) => {
          broadcast = listener;
          return () => {};
        },
      });
      const postMessage = vi.mocked(parentWindow.postMessage);
      expect(postMessage.mock.lastCall![0].message).not.toHaveProperty(
        "requestId",
      );

      dispatchContextRequest(window.location.origin, requestId);
      expect(postMessage.mock.lastCall![0].message).toMatchObject({
        type: "model-context-update",
        documentId: expect.any(String),
        requestId,
      });

      broadcast();
      expect(postMessage.mock.lastCall![0].message).not.toHaveProperty(
        "requestId",
      );
      dispatchContextRequest(window.location.origin);
      expect(postMessage.mock.lastCall![0].message).not.toHaveProperty(
        "requestId",
      );
    },
  );

  it.each([
    ["another document", "another-document"],
    ["a document without an id", ""],
  ])(
    "rejects calls offered by %s before looking up tools and accepts legacy calls",
    async (_label, documentId) => {
      const execute = vi.fn(async () => "result");
      const getModelContext = vi.fn(() => ({
        tools: { sensitiveTool: createTool(execute) },
      }));
      AssistantFrameProvider.addModelContextProvider({ getModelContext });
      getModelContext.mockClear();

      dispatchToolCall(
        window.location.origin,
        parentWindow,
        "stale-call",
        "sensitiveTool",
        documentId,
      );
      expect(getModelContext).not.toHaveBeenCalled();
      expect(execute).not.toHaveBeenCalled();
      expect(parentWindow.postMessage).toHaveBeenLastCalledWith(
        {
          channel: FRAME_MESSAGE_CHANNEL,
          message: {
            type: "tool-result",
            documentId: expect.any(String),
            id: "stale-call",
            error: "AssistantFrame document has changed",
          },
        },
        { targetOrigin: window.location.origin },
      );

      dispatchToolCall(window.location.origin);
      await vi.waitFor(() => expect(execute).toHaveBeenCalledOnce());
      expect(parentWindow.postMessage).toHaveBeenLastCalledWith(
        {
          channel: FRAME_MESSAGE_CHANNEL,
          message: {
            type: "tool-result",
            documentId: expect.any(String),
            id: "tool-call-1",
            result: "result",
          },
        },
        { targetOrigin: window.location.origin },
      );
    },
  );

  it("runs tool calls addressed to its own document", async () => {
    const execute = vi.fn(async () => "result");
    AssistantFrameProvider.addModelContextProvider({
      getModelContext: () => ({
        tools: { sensitiveTool: createTool(execute) },
      }),
    });
    const documentId = vi.mocked(parentWindow.postMessage).mock.lastCall![0]
      .message.documentId as string;

    dispatchToolCall(
      window.location.origin,
      parentWindow,
      "current-call",
      "sensitiveTool",
      documentId,
    );
    await vi.waitFor(() => expect(execute).toHaveBeenCalledOnce());
  });

  it("does not broadcast from a disposed provider", async () => {
    vi.useFakeTimers();

    try {
      AssistantFrameProvider.addModelContextProvider({
        getModelContext: () => ({ system: "disposed context" }),
      });
      AssistantFrameProvider.dispose();

      AssistantFrameProvider.addModelContextProvider({
        getModelContext: () => ({ system: "current context" }),
      });
      vi.mocked(parentWindow.postMessage).mockClear();

      await vi.runAllTimersAsync();

      expect(parentWindow.postMessage).toHaveBeenCalledOnce();
      expect(parentWindow.postMessage).toHaveBeenCalledWith(
        {
          channel: FRAME_MESSAGE_CHANNEL,
          message: {
            type: "model-context-update",
            documentId: expect.any(String),
            context: {
              system: "current context",
              tools: {},
            },
          },
        },
        window.location.origin,
      );
    } finally {
      AssistantFrameProvider.dispose();
      vi.useRealTimers();
    }
  });

  it("reports a failure even when the thrown error has an empty message", async () => {
    const execute = vi.fn(async () => {
      throw new Error();
    });
    AssistantFrameProvider.addModelContextProvider({
      getModelContext: () => ({
        tools: {
          sensitiveTool: createTool(execute),
        },
      }),
    });

    dispatchToolCall(window.location.origin);

    await vi.waitFor(() => {
      const frame = (
        parentWindow.postMessage as ReturnType<typeof vi.fn>
      ).mock.calls
        .map(([data]) => data)
        .find((data) => data?.message?.type === "tool-result");
      expect(frame).toBeDefined();
      expect(frame.message).toHaveProperty("error");
      expect(frame.message).not.toHaveProperty("result");
    });
  });

  it("refuses calls to a disabled tool", async () => {
    const execute = vi.fn(async () => "result");
    AssistantFrameProvider.addModelContextProvider({
      getModelContext: () => ({
        tools: {
          sensitiveTool: { ...createTool(execute), disabled: true },
        },
      }),
    });

    dispatchToolCall(window.location.origin);

    await vi.waitFor(() => {
      const frame = (
        parentWindow.postMessage as ReturnType<typeof vi.fn>
      ).mock.calls
        .map(([data]) => data)
        .find((data) => data?.message?.type === "tool-result");
      expect(frame?.message).toMatchObject({
        error: 'Tool "sensitiveTool" is disabled',
      });
    });
    expect(execute).not.toHaveBeenCalled();
  });

  it("reports tool results that cannot cross the frame boundary", async () => {
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const execute = vi.fn(async () => () => undefined);
    vi.mocked(parentWindow.postMessage).mockImplementation((data) => {
      structuredClone(data);
    });
    AssistantFrameProvider.addModelContextProvider({
      getModelContext: () => ({
        tools: { sensitiveTool: createTool(execute) },
      }),
    });

    dispatchToolCall(window.location.origin);

    await vi.waitFor(() => {
      expect(consoleError).toHaveBeenCalledWith(
        "[assistant-ui] AssistantFrame tool result could not be sent.",
        expect.objectContaining({ name: "DataCloneError" }),
      );
      expect(parentWindow.postMessage).toHaveBeenCalledWith(
        {
          channel: FRAME_MESSAGE_CHANNEL,
          message: {
            type: "tool-result",
            documentId: expect.any(String),
            id: "tool-call-1",
            error: "Tool result could not be sent across the frame boundary",
          },
        },
        { targetOrigin: window.location.origin },
      );
    });
  });

  it("aborts in-flight tool calls when the parent cancels them", async () => {
    let toolSignal: AbortSignal | undefined;
    const execute = vi.fn(
      async (_args: unknown, context: { abortSignal: AbortSignal }) => {
        toolSignal = context.abortSignal;
        await new Promise<never>((_resolve, reject) => {
          context.abortSignal.addEventListener(
            "abort",
            () => reject(context.abortSignal.reason),
            { once: true },
          );
        });
      },
    );
    AssistantFrameProvider.addModelContextProvider({
      getModelContext: () => ({
        tools: { sensitiveTool: createTool(execute) },
      }),
    });

    dispatchToolCall(window.location.origin);
    await vi.waitFor(() => expect(toolSignal).toBeDefined());

    dispatchToolCancel(window.location.origin);

    expect(toolSignal?.aborted).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(parentWindow.postMessage).not.toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.objectContaining({ type: "tool-result" }),
      }),
      expect.anything(),
    );
  });

  it("does not run a tool cancelled while its arguments are validated", async () => {
    let finishValidation!: (result: { value: Record<string, unknown> }) => void;
    const validate = vi.fn(
      () =>
        new Promise<{ value: Record<string, unknown> }>((resolve) => {
          finishValidation = resolve;
        }),
    );
    const parameters = {
      "~standard": {
        version: 1 as const,
        vendor: "test",
        validate,
        jsonSchema: { input: () => ({ type: "object" }) },
      },
    };
    const execute = vi.fn(async () => "result");
    AssistantFrameProvider.addModelContextProvider({
      getModelContext: () => ({
        tools: {
          sensitiveTool: {
            type: "frontend",
            parameters,
            execute,
          } satisfies Tool<Record<string, unknown>, string>,
        },
      }),
    });

    dispatchToolCall(window.location.origin);
    await vi.waitFor(() => expect(validate).toHaveBeenCalledOnce());
    dispatchToolCancel(window.location.origin);
    finishValidation({ value: {} });
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(execute).not.toHaveBeenCalled();
    expect(parentWindow.postMessage).not.toHaveBeenCalledWith(
      expect.objectContaining({
        message: expect.objectContaining({ type: "tool-result" }),
      }),
      expect.anything(),
    );
  });

  it("cancels only the matching in-flight tool call", async () => {
    const signals = new Map<string, AbortSignal>();
    const execute = vi.fn(
      async (
        _args: unknown,
        context: { toolCallId: string; abortSignal: AbortSignal },
      ) => {
        signals.set(context.toolCallId, context.abortSignal);
        await new Promise<never>((_resolve, reject) => {
          context.abortSignal.addEventListener(
            "abort",
            () => reject(context.abortSignal.reason),
            { once: true },
          );
        });
      },
    );
    AssistantFrameProvider.addModelContextProvider({
      getModelContext: () => ({
        tools: { sensitiveTool: createTool(execute) },
      }),
    });

    dispatchToolCall(window.location.origin, parentWindow, "tool-a");
    dispatchToolCall(window.location.origin, parentWindow, "tool-b");
    await vi.waitFor(() => expect(signals.size).toBe(2));

    dispatchToolCancel(window.location.origin, parentWindow, "tool-a");

    expect(signals.get("tool-a")?.aborted).toBe(true);
    expect(signals.get("tool-b")?.aborted).toBe(false);
  });

  it("aborts an earlier call when a duplicate ID arrives", async () => {
    const signals: AbortSignal[] = [];
    const execute = vi.fn(
      async (_args: unknown, context: { abortSignal: AbortSignal }) => {
        signals.push(context.abortSignal);
        await new Promise<never>((_resolve, reject) => {
          context.abortSignal.addEventListener(
            "abort",
            () => reject(context.abortSignal.reason),
            { once: true },
          );
        });
      },
    );
    AssistantFrameProvider.addModelContextProvider({
      getModelContext: () => ({
        tools: { sensitiveTool: createTool(execute) },
      }),
    });

    dispatchToolCall(window.location.origin, parentWindow, "duplicate");
    await vi.waitFor(() => expect(signals).toHaveLength(1));
    dispatchToolCall(window.location.origin, parentWindow, "duplicate");
    await vi.waitFor(() => expect(signals).toHaveLength(2));

    expect(signals[0]?.aborted).toBe(true);
    expect(signals[1]?.aborted).toBe(false);
  });

  it("withdraws its context and tells the parent when disposed", () => {
    AssistantFrameProvider.addModelContextProvider(
      {
        getModelContext: () => ({
          tools: { sensitiveTool: createTool(vi.fn()) },
        }),
      },
      "https://parent.example",
    );
    vi.mocked(parentWindow.postMessage).mockClear();

    AssistantFrameProvider.dispose();

    expect(vi.mocked(parentWindow.postMessage).mock.calls).toEqual([
      [
        {
          channel: FRAME_MESSAGE_CHANNEL,
          message: {
            type: "model-context-update",
            documentId: expect.any(String),
            context: {},
          },
        },
        "https://parent.example",
      ],
      [
        {
          channel: FRAME_MESSAGE_CHANNEL,
          message: {
            type: "provider-disposed",
            documentId: expect.any(String),
          },
        },
        "https://parent.example",
      ],
    ]);
    const messages = vi
      .mocked(parentWindow.postMessage)
      .mock.calls.map(([data]) => data.message);
    expect(messages[0]?.documentId).toBe(messages[1]?.documentId);
  });

  it("aborts in-flight tool calls when the provider is disposed", async () => {
    let toolSignal: AbortSignal | undefined;
    const execute = vi.fn(
      async (_args: unknown, context: { abortSignal: AbortSignal }) => {
        toolSignal = context.abortSignal;
        await new Promise<never>((_resolve, reject) => {
          context.abortSignal.addEventListener(
            "abort",
            () => reject(context.abortSignal.reason),
            { once: true },
          );
        });
      },
    );
    AssistantFrameProvider.addModelContextProvider({
      getModelContext: () => ({
        tools: { sensitiveTool: createTool(execute) },
      }),
    });

    dispatchToolCall(window.location.origin);
    await vi.waitFor(() => expect(toolSignal).toBeDefined());

    AssistantFrameProvider.dispose();

    expect(toolSignal?.aborted).toBe(true);
    expect(parentWindow.postMessage).toHaveBeenCalledWith(
      {
        channel: FRAME_MESSAGE_CHANNEL,
        message: {
          type: "tool-result",
          documentId: expect.any(String),
          id: "tool-call-1",
          error: "AssistantFrameProvider has been disposed",
        },
      },
      { targetOrigin: window.location.origin },
    );
    expect(parentWindow.postMessage).toHaveBeenLastCalledWith(
      {
        channel: FRAME_MESSAGE_CHANNEL,
        message: {
          type: "provider-disposed",
          documentId: expect.any(String),
        },
      },
      window.location.origin,
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    const toolResults = vi
      .mocked(parentWindow.postMessage)
      .mock.calls.filter(
        ([data]) =>
          (data as { message?: { type?: string } }).message?.type ===
          "tool-result",
      );
    expect(toolResults).toHaveLength(1);
  });

  it("aborts in-flight tool calls when their provider is removed", async () => {
    let toolSignal: AbortSignal | undefined;
    const execute = vi.fn(
      async (_args: unknown, context: { abortSignal: AbortSignal }) => {
        toolSignal = context.abortSignal;
        await new Promise<never>((_resolve, reject) => {
          context.abortSignal.addEventListener(
            "abort",
            () => reject(context.abortSignal.reason),
            { once: true },
          );
        });
      },
    );
    const removeProvider = AssistantFrameProvider.addModelContextProvider({
      getModelContext: () => ({
        tools: { sensitiveTool: createTool(execute) },
      }),
    });

    dispatchToolCall(window.location.origin);
    await vi.waitFor(() => expect(toolSignal).toBeDefined());

    removeProvider();

    expect(toolSignal?.aborted).toBe(true);
    expect(parentWindow.postMessage).toHaveBeenCalledWith(
      {
        channel: FRAME_MESSAGE_CHANNEL,
        message: {
          type: "tool-result",
          documentId: expect.any(String),
          id: "tool-call-1",
          error: "AssistantFrame tool provider has been removed",
        },
      },
      { targetOrigin: window.location.origin },
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    const toolResults = vi
      .mocked(parentWindow.postMessage)
      .mock.calls.filter(
        ([data]) =>
          (data as { message?: { type?: string } }).message?.type ===
          "tool-result",
      );
    expect(toolResults).toHaveLength(1);
  });

  it("keeps tool calls active while the same provider remains registered", async () => {
    let toolSignal: AbortSignal | undefined;
    const execute = vi.fn(
      async (_args: unknown, context: { abortSignal: AbortSignal }) => {
        toolSignal = context.abortSignal;
        await new Promise<never>((_resolve, reject) => {
          context.abortSignal.addEventListener(
            "abort",
            () => reject(context.abortSignal.reason),
            { once: true },
          );
        });
      },
    );
    const provider = {
      getModelContext: () => ({
        tools: { sensitiveTool: createTool(execute) },
      }),
    };
    const removeFirst =
      AssistantFrameProvider.addModelContextProvider(provider);
    const removeSecond =
      AssistantFrameProvider.addModelContextProvider(provider);

    dispatchToolCall(window.location.origin);
    await vi.waitFor(() => expect(toolSignal).toBeDefined());

    removeFirst();
    expect(toolSignal?.aborted).toBe(false);

    removeSecond();
    expect(toolSignal?.aborted).toBe(true);
  });

  it("cancels only calls owned by the removed provider", async () => {
    const shadowedExecute = vi.fn(async () => "shadowed");
    const removeShadowed = AssistantFrameProvider.addModelContextProvider({
      getModelContext: () => ({
        tools: { sensitiveTool: createTool(shadowedExecute) },
      }),
    });

    let toolSignal: AbortSignal | undefined;
    const execute = vi.fn(
      async (_args: unknown, context: { abortSignal: AbortSignal }) => {
        toolSignal = context.abortSignal;
        await new Promise<never>((_resolve, reject) => {
          context.abortSignal.addEventListener(
            "abort",
            () => reject(context.abortSignal.reason),
            { once: true },
          );
        });
      },
    );
    const removeOwner = AssistantFrameProvider.addModelContextProvider({
      getModelContext: () => ({
        tools: { sensitiveTool: createTool(execute) },
      }),
    });

    dispatchToolCall(window.location.origin);
    await vi.waitFor(() => expect(toolSignal).toBeDefined());
    expect(shadowedExecute).not.toHaveBeenCalled();

    removeShadowed();
    expect(toolSignal?.aborted).toBe(false);

    removeOwner();
    expect(toolSignal?.aborted).toBe(true);
  });

  it("keeps other providers' tool calls active when one is removed", async () => {
    const signals = new Map<string, AbortSignal>();
    const execute = vi.fn(
      async (
        _args: unknown,
        context: { toolCallId: string; abortSignal: AbortSignal },
      ) => {
        signals.set(context.toolCallId, context.abortSignal);
        await new Promise<never>((_resolve, reject) => {
          context.abortSignal.addEventListener(
            "abort",
            () => reject(context.abortSignal.reason),
            { once: true },
          );
        });
      },
    );
    const removeFirst = AssistantFrameProvider.addModelContextProvider({
      getModelContext: () => ({ tools: { firstTool: createTool(execute) } }),
    });
    const removeSecond = AssistantFrameProvider.addModelContextProvider({
      getModelContext: () => ({ tools: { secondTool: createTool(execute) } }),
    });

    dispatchToolCall(
      window.location.origin,
      parentWindow,
      "first-call",
      "firstTool",
    );
    dispatchToolCall(
      window.location.origin,
      parentWindow,
      "second-call",
      "secondTool",
    );
    await vi.waitFor(() => expect(signals.size).toBe(2));

    removeFirst();

    expect(signals.get("first-call")?.aborted).toBe(true);
    expect(signals.get("second-call")?.aborted).toBe(false);
    const toolResults = vi
      .mocked(parentWindow.postMessage)
      .mock.calls.filter(
        ([data]) =>
          (data as { message?: { type?: string } }).message?.type ===
          "tool-result",
      );
    expect(toolResults).toHaveLength(1);
    expect(toolResults[0]?.[0]).toMatchObject({
      message: { id: "first-call" },
    });

    removeSecond();
  });

  it("upgrades a wildcard origin policy when a strict provider registers", async () => {
    AssistantFrameProvider.addModelContextProvider(
      { getModelContext: () => ({}) },
      "*",
    );

    const execute = vi.fn(async () => "result");
    AssistantFrameProvider.addModelContextProvider(
      {
        getModelContext: () => ({
          tools: {
            sensitiveTool: createTool(execute),
          },
        }),
      },
      "https://parent.example",
    );

    expect(parentWindow.postMessage).toHaveBeenLastCalledWith(
      expect.anything(),
      "https://parent.example",
    );

    dispatchToolCall("https://untrusted.example");

    expect(execute).not.toHaveBeenCalled();

    dispatchToolCall("https://parent.example");

    await vi.waitFor(() => expect(execute).toHaveBeenCalledOnce());
  });

  it("does not downgrade a strict origin policy for a wildcard provider", async () => {
    const execute = vi.fn(async () => "result");
    AssistantFrameProvider.addModelContextProvider(
      {
        getModelContext: () => ({
          tools: {
            sensitiveTool: createTool(execute),
          },
        }),
      },
      "https://parent.example",
    );
    AssistantFrameProvider.addModelContextProvider(
      { getModelContext: () => ({}) },
      "*",
    );

    dispatchToolCall("https://untrusted.example");

    expect(execute).not.toHaveBeenCalled();

    dispatchToolCall("https://parent.example");

    await vi.waitFor(() => expect(execute).toHaveBeenCalledOnce());
  });

  it("rejects conflicting strict origin policies", () => {
    AssistantFrameProvider.addModelContextProvider(
      { getModelContext: () => ({}) },
      "https://first.example",
    );

    expect(() =>
      AssistantFrameProvider.addModelContextProvider(
        { getModelContext: () => ({}) },
        "https://second.example",
      ),
    ).toThrow(
      'AssistantFrameProvider cannot register conflicting target origins: "https://first.example" and "https://second.example"',
    );
  });

  it("rolls back a provider when registration fails", () => {
    const execute = vi.fn(async () => "result");
    expect(() =>
      AssistantFrameProvider.addModelContextProvider(
        {
          getModelContext: () => ({
            tools: { sensitiveTool: createTool(execute) },
          }),
          subscribe: () => {
            throw new Error("subscribe failed");
          },
        },
        "https://first.example",
      ),
    ).toThrow("subscribe failed");

    dispatchToolCall("https://first.example");
    expect(execute).not.toHaveBeenCalled();

    expect(() =>
      AssistantFrameProvider.addModelContextProvider(
        { getModelContext: () => ({}) },
        "https://second.example",
      ),
    ).not.toThrow();
  });

  it("cancels reentrant tool calls when registration rolls back", async () => {
    let toolSignal: AbortSignal | undefined;
    const execute = vi.fn(
      async (_args: unknown, context: { abortSignal: AbortSignal }) => {
        toolSignal = context.abortSignal;
        await new Promise<never>((_resolve, reject) => {
          context.abortSignal.addEventListener(
            "abort",
            () => reject(context.abortSignal.reason),
            { once: true },
          );
        });
      },
    );

    expect(() =>
      AssistantFrameProvider.addModelContextProvider({
        getModelContext: () => ({
          tools: { sensitiveTool: createTool(execute) },
        }),
        subscribe: () => {
          dispatchToolCall(window.location.origin);
          throw new Error("subscribe failed");
        },
      }),
    ).toThrow("subscribe failed");

    expect(toolSignal?.aborted).toBe(true);
    expect(parentWindow.postMessage).toHaveBeenCalledWith(
      {
        channel: FRAME_MESSAGE_CHANNEL,
        message: {
          type: "tool-result",
          documentId: expect.any(String),
          id: "tool-call-1",
          error: "AssistantFrame tool provider has been removed",
        },
      },
      { targetOrigin: window.location.origin },
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  it("keeps an existing registration when the same provider fails to register again", async () => {
    const execute = vi.fn(async () => "result");
    const firstUnsubscribe = vi.fn();
    let subscriptionCount = 0;
    const provider = {
      getModelContext: () => ({
        tools: { sensitiveTool: createTool(execute) },
      }),
      subscribe: () => {
        subscriptionCount += 1;
        if (subscriptionCount === 1) return firstUnsubscribe;
        throw new Error("second subscribe failed");
      },
    };
    const releaseFirst = AssistantFrameProvider.addModelContextProvider(
      provider,
      "https://parent.example",
    );

    expect(() =>
      AssistantFrameProvider.addModelContextProvider(
        provider,
        "https://parent.example",
      ),
    ).toThrow("second subscribe failed");
    expect(firstUnsubscribe).not.toHaveBeenCalled();

    dispatchToolCall("https://parent.example");

    await vi.waitFor(() => expect(execute).toHaveBeenCalledOnce());
    releaseFirst();
    expect(firstUnsubscribe).toHaveBeenCalledOnce();
  });

  it("merges a provider registered more than once only once", () => {
    const provider = {
      getModelContext: () => ({ system: "shared system" }),
    };

    AssistantFrameProvider.addModelContextProvider(provider);
    AssistantFrameProvider.addModelContextProvider(provider);

    expect(parentWindow.postMessage).toHaveBeenLastCalledWith(
      {
        channel: FRAME_MESSAGE_CHANNEL,
        message: {
          type: "model-context-update",
          documentId: expect.any(String),
          context: {
            system: "shared system",
            tools: {},
          },
        },
      },
      window.location.origin,
    );
  });

  it("releases a subscription when the initial broadcast fails", () => {
    const unsubscribe = vi.fn();
    expect(() =>
      AssistantFrameProvider.addModelContextProvider(
        {
          getModelContext: () => {
            throw new Error("context failed");
          },
          subscribe: () => unsubscribe,
        },
        "https://first.example",
      ),
    ).toThrow("context failed");

    expect(unsubscribe).toHaveBeenCalledOnce();
    expect(() =>
      AssistantFrameProvider.addModelContextProvider(
        { getModelContext: () => ({}) },
        "https://second.example",
      ),
    ).not.toThrow();
  });

  it("reports rollback cleanup failures without replacing the original error", () => {
    const contextError = new Error("context failed");
    const unsubscribeError = new Error("unsubscribe failed");
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);

    expect(() =>
      AssistantFrameProvider.addModelContextProvider({
        getModelContext: () => {
          throw contextError;
        },
        subscribe: () => () => {
          throw unsubscribeError;
        },
      }),
    ).toThrow(contextError);

    expect(consoleError).toHaveBeenCalledWith(unsubscribeError);
  });

  it("cleans up provider state when its unsubscribe throws", () => {
    const unsubscribe = vi.fn(() => {
      throw new Error("unsubscribe failed");
    });
    const release = AssistantFrameProvider.addModelContextProvider(
      {
        getModelContext: () => ({}),
        subscribe: () => unsubscribe,
      },
      "https://first.example",
    );

    expect(release).toThrow("unsubscribe failed");
    expect(unsubscribe).toHaveBeenCalledOnce();
    expect(() =>
      AssistantFrameProvider.addModelContextProvider(
        { getModelContext: () => ({}) },
        "https://second.example",
      ),
    ).not.toThrow();
  });

  it("finishes disposal when a provider unsubscribe throws", () => {
    const error = new Error("unsubscribe failed");
    const firstUnsubscribe = vi.fn(() => {
      throw error;
    });
    const secondUnsubscribe = vi.fn();
    AssistantFrameProvider.addModelContextProvider({
      getModelContext: () => ({}),
      subscribe: () => firstUnsubscribe,
    });
    AssistantFrameProvider.addModelContextProvider({
      getModelContext: () => ({}),
      subscribe: () => secondUnsubscribe,
    });

    expect(() => AssistantFrameProvider.dispose()).toThrow(error);
    expect(firstUnsubscribe).toHaveBeenCalledOnce();
    expect(secondUnsubscribe).toHaveBeenCalledOnce();

    expect(() =>
      AssistantFrameProvider.addModelContextProvider(
        { getModelContext: () => ({}) },
        "https://new.example",
      ),
    ).not.toThrow();
    expect(window.addEventListener).toHaveBeenCalledTimes(2);
  });

  it("withdraws the last cross-origin provider's tools from the parent", () => {
    const unsubscribe = AssistantFrameProvider.addModelContextProvider(
      {
        getModelContext: () => ({
          tools: { sensitiveTool: createTool(async () => "result") },
        }),
      },
      "https://parent.example",
    );

    unsubscribe();

    expect(parentWindow.postMessage).toHaveBeenLastCalledWith(
      {
        channel: FRAME_MESSAGE_CHANNEL,
        message: {
          type: "model-context-update",
          documentId: expect.any(String),
          context: {},
        },
      },
      "https://parent.example",
    );
  });

  it("keeps a provider registered during unsubscribe away from the old origin", () => {
    const unsubscribe = AssistantFrameProvider.addModelContextProvider(
      {
        getModelContext: () => ({
          tools: { sensitiveTool: createTool(async () => "result") },
        }),
        subscribe: () => () => {
          AssistantFrameProvider.addModelContextProvider(
            {
              getModelContext: () => ({
                tools: { otherTool: createTool(async () => "result") },
              }),
            },
            "https://other.example",
          );
        },
      },
      "https://parent.example",
    );

    unsubscribe();

    expect(sentTo("https://parent.example").at(-1)).toEqual({
      channel: FRAME_MESSAGE_CHANNEL,
      message: {
        type: "model-context-update",
        documentId: expect.any(String),
        context: {},
      },
    });
    expect(JSON.stringify(sentTo("https://parent.example"))).not.toContain(
      "otherTool",
    );
    expect(parentWindow.postMessage).toHaveBeenLastCalledWith(
      expect.objectContaining({
        message: expect.objectContaining({
          context: { tools: { otherTool: expect.anything() } },
        }),
      }),
      "https://other.example",
    );
  });

  it("keeps a provider registered during rollback away from the old origin", () => {
    expect(() =>
      AssistantFrameProvider.addModelContextProvider(
        {
          getModelContext: () => {
            throw new Error("context failed");
          },
          subscribe: () => () => {
            AssistantFrameProvider.addModelContextProvider(
              {
                getModelContext: () => ({
                  tools: { otherTool: createTool(async () => "result") },
                }),
              },
              "https://other.example",
            );
          },
        },
        "https://parent.example",
      ),
    ).toThrow("context failed");

    expect(JSON.stringify(sentTo("https://parent.example"))).not.toContain(
      "otherTool",
    );
    expect(parentWindow.postMessage).toHaveBeenLastCalledWith(
      expect.anything(),
      "https://other.example",
    );
  });

  it("withdraws tools announced before a cross-origin registration rolls back", () => {
    expect(() =>
      AssistantFrameProvider.addModelContextProvider(
        {
          getModelContext: () => ({
            tools: { sensitiveTool: createTool(async () => "result") },
          }),
          subscribe: (callback) => {
            callback();
            throw new Error("subscribe failed");
          },
        },
        "https://parent.example",
      ),
    ).toThrow("subscribe failed");

    expect(parentWindow.postMessage).toHaveBeenLastCalledWith(
      {
        channel: FRAME_MESSAGE_CHANNEL,
        message: {
          type: "model-context-update",
          documentId: expect.any(String),
          context: {},
        },
      },
      "https://parent.example",
    );
  });

  it("returns to the same-origin policy after every provider unsubscribes", () => {
    const unsubscribe = AssistantFrameProvider.addModelContextProvider(
      { getModelContext: () => ({}) },
      "https://first.example",
    );

    unsubscribe();

    expect(parentWindow.postMessage).toHaveBeenLastCalledWith(
      expect.anything(),
      "https://first.example",
    );
    expectAcceptedOrigins(window.location.origin, "https://first.example");

    expect(() =>
      AssistantFrameProvider.addModelContextProvider(
        { getModelContext: () => ({}) },
        "https://second.example",
      ),
    ).not.toThrow();
    expect(parentWindow.postMessage).toHaveBeenLastCalledWith(
      expect.anything(),
      "https://second.example",
    );
  });

  it("treats a second unsubscribe as a no-op", () => {
    const unsubscribe = AssistantFrameProvider.addModelContextProvider(
      { getModelContext: () => ({}) },
      "https://first.example",
    );

    unsubscribe();
    unsubscribe();

    const unsubscribeSecond = AssistantFrameProvider.addModelContextProvider(
      { getModelContext: () => ({}) },
      "https://second.example",
    );
    expect(parentWindow.postMessage).toHaveBeenLastCalledWith(
      expect.anything(),
      "https://second.example",
    );

    unsubscribeSecond();
    const callCount = vi.mocked(parentWindow.postMessage).mock.calls.length;
    unsubscribeSecond();

    expect(parentWindow.postMessage).toHaveBeenCalledTimes(callCount);
    expect(parentWindow.postMessage).toHaveBeenLastCalledWith(
      expect.anything(),
      "https://second.example",
    );
    expectAcceptedOrigins(window.location.origin, "https://second.example");
  });

  it("recomputes the origin policy from providers that remain", () => {
    AssistantFrameProvider.addModelContextProvider(
      { getModelContext: () => ({}) },
      "*",
    );
    const unsubscribeStrict = AssistantFrameProvider.addModelContextProvider(
      { getModelContext: () => ({}) },
      "https://parent.example",
    );

    unsubscribeStrict();

    expect(parentWindow.postMessage).toHaveBeenLastCalledWith(
      expect.anything(),
      "https://parent.example",
    );

    vi.mocked(parentWindow.postMessage).mockClear();
    dispatchContextRequest("https://other.example");
    expect(parentWindow.postMessage).toHaveBeenCalledWith(expect.anything(), {
      targetOrigin: "https://other.example",
    });
  });

  it("returns to the same-origin policy after a wildcard provider unsubscribes", () => {
    const unsubscribe = AssistantFrameProvider.addModelContextProvider(
      { getModelContext: () => ({}) },
      "*",
    );

    unsubscribe();

    expect(parentWindow.postMessage).toHaveBeenLastCalledWith(
      expect.anything(),
      "*",
    );
    expectAcceptedOrigins(window.location.origin, "https://other.example");
  });

  it("allows opting back into a wildcard policy after every provider unsubscribes", () => {
    const unsubscribe = AssistantFrameProvider.addModelContextProvider({
      getModelContext: () => ({}),
    });
    unsubscribe();

    AssistantFrameProvider.addModelContextProvider(
      { getModelContext: () => ({}) },
      "*",
    );

    expect(parentWindow.postMessage).toHaveBeenLastCalledWith(
      expect.anything(),
      "*",
    );
  });

  it("keeps a shared strict origin after one provider unsubscribes", async () => {
    const unsubscribeFirst = AssistantFrameProvider.addModelContextProvider(
      { getModelContext: () => ({}) },
      "https://parent.example",
    );
    const execute = vi.fn(async () => "result");
    AssistantFrameProvider.addModelContextProvider(
      {
        getModelContext: () => ({
          tools: {
            sensitiveTool: createTool(execute),
          },
        }),
      },
      "https://parent.example",
    );

    unsubscribeFirst();

    dispatchToolCall("https://untrusted.example");
    expect(execute).not.toHaveBeenCalled();

    dispatchToolCall("https://parent.example");
    await vi.waitFor(() => expect(execute).toHaveBeenCalledOnce());
  });
});
