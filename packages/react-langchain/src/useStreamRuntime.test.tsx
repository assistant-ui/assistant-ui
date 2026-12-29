// @vitest-environment jsdom

import { act, render, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AssistantRuntimeProvider } from "@assistant-ui/core/react";
import type {
  AssistantRuntime,
  AppendMessage,
  RemoteThreadListAdapter,
} from "@assistant-ui/core";
import { useAui } from "@assistant-ui/store";
import type {
  LangChainBaseMessage,
  LangChainToolCall,
  UIMessage,
} from "./types";
import {
  startTransition,
  Suspense,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  useLangChainRespond,
  useLangChainRespondAll,
  useLangChainSend,
  useLangChainSendCommand,
  useLangChainSubmit,
} from "./hooks";

const { conversionSpy, mockUseChannel, mockUseMessages, mockUseStream } =
  vi.hoisted(() => ({
    conversionSpy: vi.fn(),
    mockUseChannel:
      vi.fn<
        (
          stream: unknown,
          channels: unknown,
          target?: { namespace: readonly string[] },
        ) => unknown[]
      >(),
    mockUseMessages:
      vi.fn<
        (
          stream: unknown,
          target?: { namespace: readonly string[] },
        ) => unknown[]
      >(),
    mockUseStream: vi.fn(),
  }));

vi.mock("@langchain/react", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@langchain/react")>()),
  useChannel: mockUseChannel,
  useMessages: mockUseMessages,
  useStream: mockUseStream,
}));

vi.mock("./convertMessages", async (importOriginal) => {
  const original = await importOriginal<typeof import("./convertMessages")>();
  return {
    ...original,
    convertLangChainBaseMessage: (
      ...args: Parameters<typeof original.convertLangChainBaseMessage>
    ) => {
      conversionSpy(args[0].id);
      return original.convertLangChainBaseMessage(...args);
    },
  };
});

import { useStreamRuntime } from "./useStreamRuntime";
import { settleOutsideAct } from "./tests/settleOutsideAct";

beforeEach(() => {
  mockUseChannel.mockReset().mockReturnValue([]);
  mockUseMessages.mockReset().mockReturnValue([]);
});

type MockStream = {
  threadId: string | null;
  messages: LangChainBaseMessage[];
  isLoading: boolean;
  isThreadLoading: boolean;
  values: Record<string, unknown>;
  interrupts: unknown[];
  toolCalls: unknown[];
  subagents: ReadonlyMap<string, unknown>;
  subgraphs: unknown[];
  error: unknown;
  submit: ReturnType<typeof vi.fn>;
  respond: ReturnType<typeof vi.fn>;
  respondAll: ReturnType<typeof vi.fn>;
  interrupt: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  client: Record<string, unknown>;
};

const message = (
  id: string,
  type: "human" | "ai",
  content: string,
): LangChainBaseMessage & { id: string } => ({
  id,
  _getType: () => type,
  content,
});

const createMockStream = (
  messages: LangChainBaseMessage[] = [],
): MockStream => ({
  threadId: null,
  messages,
  isLoading: false,
  isThreadLoading: false,
  values: {},
  interrupts: [],
  toolCalls: [],
  subagents: new Map(),
  subgraphs: [],
  error: undefined,
  submit: vi.fn(async () => {}),
  respond: vi.fn(),
  respondAll: vi.fn(),
  interrupt: vi.fn(),
  stop: vi.fn(),
  client: {},
});

const renderRuntime = (stream: MockStream) => {
  mockUseStream.mockReturnValue(stream);
  return renderHook(() => useStreamRuntime({ apiUrl: "/api" } as never));
};

const renderAui = (stream: MockStream) => {
  const runtimeHook = renderRuntime(stream);
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <AssistantRuntimeProvider runtime={runtimeHook.result.current}>
      {children}
    </AssistantRuntimeProvider>
  );
  Wrapper.displayName = "TestWrapper";
  const auiHook = renderHook(() => useAui(), { wrapper: Wrapper });
  return {
    auiResult: auiHook.result,
    rerender: () => {
      runtimeHook.rerender();
      auiHook.rerender();
    },
  };
};

const getText = (aui: ReturnType<typeof useAui>) =>
  aui.thread.getState().messages.map((m) =>
    m.content
      .filter((part) => part.type === "text")
      .map((part) => part.text)
      .join(""),
  );

describe("useStreamRuntime metadata cache", () => {
  it("re-converts only the parent when a UI event changes", () => {
    const messageCount = 1_000;
    const messages = Array.from({ length: messageCount }, (_, index) =>
      message(
        `message-${index}`,
        index % 2 === 0 ? "human" : "ai",
        `Message ${index}`,
      ),
    );
    const parentId = `message-${messageCount - 1}`;
    const parentUI: UIMessage = {
      type: "ui",
      id: "ui-1",
      name: "chart",
      props: { value: 1 },
      metadata: { message_id: parentId },
    };
    const stream = createMockStream(messages);
    const { auiResult, rerender } = renderAui(stream);

    expect(conversionSpy).toHaveBeenCalledTimes(messageCount);
    conversionSpy.mockClear();

    mockUseChannel.mockReturnValue([
      { params: { data: { payload: parentUI } } },
    ] as never);
    rerender();

    expect(conversionSpy).toHaveBeenCalledOnce();
    expect(conversionSpy).toHaveBeenCalledWith(parentId);
    expect(
      auiResult.current.thread.getState().messages.at(-1)?.content.at(-1),
    ).toMatchObject({
      type: "data",
      name: "chart",
      data: { value: 1 },
    });
  });
});

const makeThreadListAdapter = (): RemoteThreadListAdapter => ({
  list: vi.fn(async () => ({
    threads: [
      {
        status: "regular" as const,
        remoteId: "thread-a",
        externalId: "thread-a",
        title: "Thread A",
      },
      {
        status: "regular" as const,
        remoteId: "thread-b",
        externalId: "thread-b",
        title: "Thread B",
      },
    ],
  })),
  initialize: vi.fn(async () => ({
    remoteId: "thread-new",
    externalId: "thread-new",
  })),
  rename: vi.fn(async () => {}),
  archive: vi.fn(async () => {}),
  unarchive: vi.fn(async () => {}),
  delete: vi.fn(async () => {}),
  generateTitle: vi.fn(async () => new ReadableStream()),
  fetch: vi.fn(async (threadId) => ({
    status: "regular" as const,
    remoteId: threadId,
    externalId: threadId,
  })),
});

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe("useStreamRuntime thread options", () => {
  it("keeps stream options isolated between mounted threads", async () => {
    mockUseStream.mockReturnValue(createMockStream());
    const capture: { runtime: AssistantRuntime | null } = { runtime: null };
    const threadListAdapter = makeThreadListAdapter();

    const TestRuntime = () => {
      const runtime = useStreamRuntime({
        apiUrl: "/api",
        unstable_threadListAdapter: threadListAdapter,
      } as never);
      capture.runtime = runtime;
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          {null}
        </AssistantRuntimeProvider>
      );
    };

    const view = render(<TestRuntime />);

    await settleOutsideAct(() =>
      capture.runtime!.threads.switchToThread("thread-a"),
    );

    const threadAOptions = mockUseStream.mock.calls
      .map(([options]) => options as { threadId?: string | null })
      .findLast((options) => options.threadId === "thread-a");
    expect(threadAOptions).toBeDefined();

    await settleOutsideAct(() =>
      capture.runtime!.threads.switchToThread("thread-b"),
    );

    const threadBOptions = mockUseStream.mock.calls
      .map(([options]) => options as { threadId?: string | null })
      .findLast((options) => options.threadId === "thread-b");
    expect(threadBOptions).toBeDefined();
    expect(threadAOptions).not.toBe(threadBOptions);
    expect(threadAOptions?.threadId).toBe("thread-a");

    view.unmount();
  });

  it("renders before initialization and submits with the initialized thread id", async () => {
    const stream = createMockStream();
    mockUseStream.mockReturnValue(stream);
    const initialization = deferred<{
      remoteId: string;
      externalId: string;
    }>();
    const threadListAdapter = makeThreadListAdapter();
    threadListAdapter.list = vi.fn(async () => ({ threads: [] }));
    threadListAdapter.initialize = vi.fn(() => initialization.promise);

    const capture: {
      runtime: AssistantRuntime | null;
      aui?: ReturnType<typeof useAui>;
    } = { runtime: null };
    const Capture = () => {
      capture.aui = useAui();
      return null;
    };
    const TestRuntime = () => {
      const runtime = useStreamRuntime({
        apiUrl: "/api",
        unstable_threadListAdapter: threadListAdapter,
      } as never);
      capture.runtime = runtime;
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          <Capture />
        </AssistantRuntimeProvider>
      );
    };

    const view = render(<TestRuntime />);
    await waitFor(() => expect(capture.aui).toBeDefined());

    await act(async () => {
      capture.runtime!.thread.append({
        role: "user",
        content: [{ type: "text", text: "hello" }],
      });
      await Promise.resolve();
    });

    expect(stream.submit).not.toHaveBeenCalled();
    expect(getText(capture.aui!)).toEqual(["hello"]);

    await act(async () => {
      initialization.resolve({ remoteId: "thread-b", externalId: "thread-b" });
    });

    await waitFor(() =>
      expect(stream.submit).toHaveBeenCalledWith(
        {
          messages: [
            expect.objectContaining({
              id: expect.any(String),
              type: "human",
              content: "hello",
            }),
          ],
        },
        { threadId: "thread-b" },
      ),
    );

    stream.messages = [message("echo-hello", "human", "hello")];
    view.rerender(<TestRuntime />);
    await waitFor(() => {
      expect(getText(capture.aui!)).toEqual(["hello"]);
      expect(capture.aui!.thread.getState().messages).toHaveLength(1);
    });
    view.unmount();
  });

  it("omits the threadId override when initialization yields no external id", async () => {
    const stream = createMockStream();
    mockUseStream.mockReturnValue(stream);
    const capture: { runtime: AssistantRuntime | null } = { runtime: null };
    const TestRuntime = () => {
      const runtime = useStreamRuntime({ apiUrl: "/api" } as never);
      capture.runtime = runtime;
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          {null}
        </AssistantRuntimeProvider>
      );
    };
    const view = render(<TestRuntime />);
    await waitFor(() => expect(capture.runtime).not.toBeNull());

    await act(async () => {
      await capture.runtime!.thread.append({
        role: "user",
        content: [{ type: "text", text: "one" }],
      });
    });
    await act(async () => {
      await capture.runtime!.thread.append({
        role: "user",
        content: [{ type: "text", text: "two" }],
      });
    });

    expect(stream.submit).toHaveBeenCalledTimes(2);
    for (const call of stream.submit.mock.calls) {
      expect(call[1]).not.toHaveProperty("threadId");
    }
    view.unmount();
  });

  it.each(["initialization", "submit"] as const)(
    "removes the staged message when %s fails",
    async (failurePoint) => {
      const stream = createMockStream();
      mockUseStream.mockReturnValue(stream);
      const initialization = deferred<{
        remoteId: string;
        externalId: string;
      }>();
      const threadListAdapter = makeThreadListAdapter();
      threadListAdapter.list = vi.fn(async () => ({ threads: [] }));
      threadListAdapter.initialize = vi.fn(() => initialization.promise);

      const capture: {
        runtime: AssistantRuntime | null;
        aui?: ReturnType<typeof useAui>;
      } = { runtime: null };
      const Capture = () => {
        capture.aui = useAui();
        return null;
      };
      const TestRuntime = () => {
        const runtime = useStreamRuntime({
          apiUrl: "/api",
          unstable_threadListAdapter: threadListAdapter,
        } as never);
        capture.runtime = runtime;
        return (
          <AssistantRuntimeProvider runtime={runtime}>
            <Capture />
          </AssistantRuntimeProvider>
        );
      };

      const view = render(<TestRuntime />);
      await waitFor(() => expect(capture.aui).toBeDefined());

      if (failurePoint === "submit") {
        stream.submit.mockRejectedValueOnce(new Error("submit failed"));
      }

      const core = (
        capture.runtime!.thread as unknown as {
          __internal_threadBinding: {
            getState(): { append(message: AppendMessage): Promise<void> };
          };
        }
      ).__internal_threadBinding.getState();
      let appendPromise!: Promise<void>;
      await act(async () => {
        appendPromise = core.append({
          role: "user",
          content: [{ type: "text", text: "failed" }],
          parentId: null,
          sourceId: null,
          runConfig: undefined,
          attachments: [],
          metadata: { custom: {} },
          createdAt: new Date(0),
        });
        await Promise.resolve();
      });
      const appendResult = appendPromise.then(
        () => undefined,
        (error: unknown) => error,
      );
      expect(getText(capture.aui!)).toEqual(["failed"]);

      await act(async () => {
        if (failurePoint === "initialization") {
          initialization.reject(new Error("initialize failed"));
        } else {
          initialization.resolve({
            remoteId: "thread-failed",
            externalId: "thread-failed",
          });
        }
      });
      await expect(appendResult).resolves.toMatchObject({
        message:
          failurePoint === "initialization"
            ? "initialize failed"
            : "submit failed",
      });
      await waitFor(() => expect(getText(capture.aui!)).toEqual([]));
      expect(stream.submit).toHaveBeenCalledTimes(
        failurePoint === "initialization" ? 0 : 1,
      );
      view.unmount();
    },
  );
});

describe("useStreamRuntime run configuration", () => {
  it("preserves custom configuration for automatic tool-result resumes", async () => {
    const stream = createMockStream();
    const { auiResult, rerender } = renderAui(stream);

    await act(async () => {
      await auiResult.current.thread.append({
        role: "user",
        content: [{ type: "text", text: "hello" }],
        runConfig: { custom: { model_name: "gpt-5.4-nano" } },
      });
    });

    stream.messages = [
      {
        id: "assistant-1",
        _getType: () => "ai",
        content: "",
        tool_calls: [{ id: "tool-1", name: "lookup", args: {} }],
      },
    ];
    rerender();

    await waitFor(() => {
      expect(auiResult.current.thread.getState().messages).toContainEqual(
        expect.objectContaining({
          id: "assistant-1",
          content: expect.arrayContaining([
            expect.objectContaining({
              type: "tool-call",
              toolCallId: "tool-1",
            }),
          ]),
        }),
      );
    });

    act(() => {
      auiResult.current.thread
        .message({ id: "assistant-1" })
        .part({ toolCallId: "tool-1" })
        .addToolResult({ answer: 42 });
    });
    await waitFor(() => expect(stream.submit).toHaveBeenCalledTimes(2));

    const config = { config: { configurable: { model_name: "gpt-5.4-nano" } } };
    expect(stream.submit).toHaveBeenNthCalledWith(
      1,
      {
        messages: [
          expect.objectContaining({ type: "human", content: "hello" }),
        ],
      },
      config,
    );
    expect(stream.submit).toHaveBeenNthCalledWith(
      2,
      {
        messages: [
          {
            id: expect.any(String),
            type: "tool",
            name: "lookup",
            tool_call_id: "tool-1",
            content: JSON.stringify({ answer: 42 }),
            status: "success",
          },
        ],
      },
      { ...config, onError: expect.any(Function) },
    );
  });

  it("inherits custom configuration through exposed resume helpers", async () => {
    const stream = createMockStream();
    mockUseStream.mockReturnValue(stream);
    const capture: {
      runtime: AssistantRuntime | null;
      respond?: ReturnType<typeof useLangChainRespond>;
      respondAll?: ReturnType<typeof useLangChainRespondAll>;
      sendCommand?: ReturnType<typeof useLangChainSendCommand>;
    } = { runtime: null };

    const Capture = () => {
      capture.respond = useLangChainRespond();
      capture.respondAll = useLangChainRespondAll();
      capture.sendCommand = useLangChainSendCommand();
      return null;
    };
    Capture.displayName = "Capture";

    const TestRuntime = () => {
      const runtime = useStreamRuntime({ apiUrl: "/api" } as never);
      capture.runtime = runtime;
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          <Capture />
        </AssistantRuntimeProvider>
      );
    };
    TestRuntime.displayName = "TestRuntime";

    const view = render(<TestRuntime />);
    await waitFor(() => expect(capture.respond).toBeDefined());

    await act(async () => {
      await capture.runtime!.thread.append({
        role: "user",
        content: [{ type: "text", text: "hello" }],
        runConfig: { custom: { model_name: "gpt-5.4-nano" } },
      });
    });

    const config = { config: { configurable: { model_name: "gpt-5.4-nano" } } };
    await act(async () => {
      await capture.respond!({ approved: true });
      await capture.respondAll!({ "interrupt-1": { approved: true } });
      await capture.sendCommand!({ resume: "continue" });
    });

    expect(stream.respond).toHaveBeenCalledWith({ approved: true }, config);
    expect(stream.respondAll).toHaveBeenCalledWith(
      { "interrupt-1": { approved: true } },
      config,
    );
    expect(stream.submit).toHaveBeenLastCalledWith(null, {
      command: { resume: "continue" },
      ...config,
    });
    view.unmount();
  });

  it("keeps a delayed tool result on the run that produced it", async () => {
    const stream = createMockStream();
    const { auiResult, rerender } = renderAui(stream);

    await act(async () => {
      await auiResult.current.thread.append({
        role: "user",
        content: [{ type: "text", text: "first" }],
        runConfig: { custom: { model_name: "model-a" } },
      });
    });

    stream.messages = [
      {
        id: "assistant-1",
        _getType: () => "ai",
        content: "",
        tool_calls: [{ id: "tool-1", name: "lookup", args: {} }],
      },
    ];
    rerender();
    await waitFor(() => {
      expect(auiResult.current.thread.getState().messages).toContainEqual(
        expect.objectContaining({ id: "assistant-1" }),
      );
    });

    await act(async () => {
      await auiResult.current.thread.append({
        role: "user",
        content: [{ type: "text", text: "second" }],
        runConfig: { custom: { model_name: "model-b" } },
      });
    });

    act(() => {
      auiResult.current.thread
        .message({ id: "assistant-1" })
        .part({ toolCallId: "tool-1" })
        .addToolResult({ answer: 42 });
    });
    await waitFor(() => expect(stream.submit).toHaveBeenCalledTimes(3));

    expect(stream.submit).toHaveBeenLastCalledWith(
      {
        messages: [
          {
            id: expect.any(String),
            type: "tool",
            name: "lookup",
            tool_call_id: "tool-1",
            content: JSON.stringify({ answer: 42 }),
            status: "success",
          },
        ],
      },
      {
        config: { configurable: { model_name: "model-a" } },
        onError: expect.any(Function),
      },
    );
  });

  it("does not let a caller-supplied resume config replace the recorded configurable", async () => {
    const stream = createMockStream();
    mockUseStream.mockReturnValue(stream);
    const capture: {
      runtime: AssistantRuntime | null;
      aui?: ReturnType<typeof useAui>;
      submit?: ReturnType<typeof useLangChainSubmit>;
    } = { runtime: null };

    const Capture = () => {
      capture.aui = useAui();
      capture.submit = useLangChainSubmit();
      return null;
    };
    Capture.displayName = "Capture";

    const TestRuntime = () => {
      const runtime = useStreamRuntime({ apiUrl: "/api" } as never);
      capture.runtime = runtime;
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          <Capture />
        </AssistantRuntimeProvider>
      );
    };
    TestRuntime.displayName = "TestRuntime";

    const view = render(<TestRuntime />);
    await waitFor(() => expect(capture.submit).toBeDefined());

    await act(async () => {
      await capture.runtime!.thread.append({
        role: "user",
        content: [{ type: "text", text: "hello" }],
        runConfig: { custom: { model_name: "gpt-5.4-nano" } },
      });
    });

    await act(async () => {
      await capture.submit!(null, { command: { resume: "continue" } });
      await capture.submit!(null, {
        command: { resume: "continue" },
        config: { recursion_limit: 5 },
      });
    });

    stream.messages = [
      {
        id: "assistant-1",
        _getType: () => "ai",
        content: "",
        tool_calls: [{ id: "tool-1", name: "lookup", args: {} }],
      },
    ];
    view.rerender(<TestRuntime />);
    await waitFor(() => {
      expect(capture.aui!.thread.getState().messages).toContainEqual(
        expect.objectContaining({ id: "assistant-1" }),
      );
    });

    act(() => {
      capture
        .aui!.thread.message({ id: "assistant-1" })
        .part({ toolCallId: "tool-1" })
        .addToolResult({ answer: 42 });
    });
    await waitFor(() => expect(stream.submit).toHaveBeenCalledTimes(4));

    expect(stream.submit).toHaveBeenNthCalledWith(2, null, {
      command: { resume: "continue" },
      config: { configurable: { model_name: "gpt-5.4-nano" } },
    });
    expect(stream.submit).toHaveBeenNthCalledWith(3, null, {
      command: { resume: "continue" },
      config: { recursion_limit: 5 },
    });
    expect(stream.submit).toHaveBeenLastCalledWith(
      expect.objectContaining({
        messages: expect.arrayContaining([
          expect.objectContaining({ tool_call_id: "tool-1" }),
        ]),
      }),
      {
        config: { configurable: { model_name: "gpt-5.4-nano" } },
        onError: expect.any(Function),
      },
    );
    view.unmount();
  });

  it("does not inject the recorded config into a raw new-run submit", async () => {
    const stream = createMockStream();
    mockUseStream.mockReturnValue(stream);
    const capture: {
      runtime: AssistantRuntime | null;
      send?: ReturnType<typeof useLangChainSend>;
    } = { runtime: null };

    const Capture = () => {
      capture.send = useLangChainSend();
      return null;
    };
    Capture.displayName = "Capture";

    const TestRuntime = () => {
      const runtime = useStreamRuntime({ apiUrl: "/api" } as never);
      capture.runtime = runtime;
      return (
        <AssistantRuntimeProvider runtime={runtime}>
          <Capture />
        </AssistantRuntimeProvider>
      );
    };
    TestRuntime.displayName = "TestRuntime";

    const view = render(<TestRuntime />);
    await waitFor(() => expect(capture.send).toBeDefined());

    await act(async () => {
      await capture.runtime!.thread.append({
        role: "user",
        content: [{ type: "text", text: "hello" }],
        runConfig: { custom: { model_name: "gpt-5.4-nano" } },
      });
    });

    await act(async () => {
      await capture.send!([
        { type: "human", content: "next" } as unknown as LangChainBaseMessage,
      ]);
    });

    expect(stream.submit).toHaveBeenLastCalledWith(
      { messages: [{ type: "human", content: "next" }] },
      undefined,
    );
    view.unmount();
  });
});

describe("useStreamRuntime staged messages", () => {
  it("stages a new user message without submitting when startRun is false", async () => {
    const stream = createMockStream([message("u1", "human", "earlier")]);
    const { auiResult } = renderAui(stream);

    await act(async () => {
      auiResult.current.thread.append({
        role: "user",
        content: [{ type: "text", text: "draft" }],
        startRun: false,
      });
    });

    await waitFor(() => {
      expect(getText(auiResult.current)).toEqual(["earlier", "draft"]);
    });
    expect(stream.submit).not.toHaveBeenCalled();
  });

  it.each([
    {
      name: "keeps a staged edit across refresh",
      drafts: [],
      beforeEdit: ["first", "first answer", "second"],
    },
    {
      name: "keeps an edited draft truncated",
      drafts: ["draft"],
      beforeEdit: ["first", "first answer", "second", "draft"],
    },
  ])("$name", async ({ drafts, beforeEdit }) => {
    const stream = createMockStream([
      message("u1", "human", "first"),
      message("a1", "ai", "first answer"),
      message("u2", "human", "second"),
    ]);
    const { auiResult, rerender } = renderAui(stream);

    await act(async () => {
      for (const text of drafts) {
        auiResult.current.thread.append({
          role: "user",
          content: [{ type: "text", text }],
          startRun: false,
        });
      }
    });
    await waitFor(() => {
      expect(getText(auiResult.current)).toEqual(beforeEdit);
    });

    await act(async () => {
      auiResult.current.thread.append({
        role: "user",
        parentId: "u1",
        content: [{ type: "text", text: "edited" }],
        startRun: false,
      });
    });
    await waitFor(() => {
      expect(getText(auiResult.current)).toEqual(["first", "edited"]);
    });

    stream.messages = [
      message("u1", "human", "first"),
      message("a1", "ai", "first answer from refresh"),
      message("u2", "human", "second from refresh"),
    ];
    rerender();
    await act(async () => {});

    expect(getText(auiResult.current)).toEqual(["first", "edited"]);
    expect(stream.submit).not.toHaveBeenCalled();
  });

  it("keeps later staged messages visible after promoting one staged parent", async () => {
    const stream = createMockStream([message("u1", "human", "earlier")]);
    const { auiResult, rerender } = renderAui(stream);

    await act(async () => {
      auiResult.current.thread.append({
        role: "user",
        content: [{ type: "text", text: "first staged" }],
        startRun: false,
      });
      auiResult.current.thread.append({
        role: "user",
        content: [{ type: "text", text: "second staged" }],
        startRun: false,
      });
    });

    await waitFor(() => {
      expect(getText(auiResult.current)).toEqual([
        "earlier",
        "first staged",
        "second staged",
      ]);
    });

    const firstStagedId = auiResult.current.thread.getState().messages[1]!.id;
    await act(async () => {
      await auiResult.current.thread.startRun({
        parentId: firstStagedId,
        sourceId: null,
        runConfig: {},
      });
    });

    expect(stream.submit).toHaveBeenCalledWith(
      {
        messages: [
          expect.objectContaining({
            id: firstStagedId,
            type: "human",
            content: "first staged",
          }),
        ],
      },
      undefined,
    );

    stream.messages = [
      message("u1", "human", "earlier"),
      message(firstStagedId, "human", "first staged"),
      message("a1", "ai", "answer"),
    ];
    rerender();

    await waitFor(() => {
      expect(getText(auiResult.current)).toEqual([
        "earlier",
        "first staged",
        "answer",
        "second staged",
      ]);
    });
  });
});

describe("useStreamRuntime fork ownership", () => {
  type ForkHistory = {
    values: { messages: LangChainBaseMessage[] };
    checkpoint: { checkpoint_id: string };
  }[];

  const renderFork = async (stream: MockStream) => {
    mockUseStream.mockReturnValue(stream);
    const runtime = renderHook(() =>
      useStreamRuntime({
        apiUrl: "/api",
        unstable_threadListAdapter: makeThreadListAdapter(),
      } as never),
    );
    const view = render(
      <AssistantRuntimeProvider runtime={runtime.result.current}>
        {null}
      </AssistantRuntimeProvider>,
    );
    await settleOutsideAct(() =>
      runtime.result.current.threads.switchToThread("thread-a"),
    );
    return { runtime, view };
  };

  it("stops the streaming reply before an edit looks up its checkpoint and submits once", async () => {
    const events: string[] = [];
    const lookup = deferred<ForkHistory>();
    const stream = createMockStream([
      message("u1", "human", "original"),
      message("a1", "ai", "partial reply"),
    ]);
    stream.isLoading = true;
    stream.stop.mockImplementation(() => events.push("stop"));
    stream.client = {
      threads: {
        getHistory: vi.fn(() => {
          events.push("lookup");
          return lookup.promise;
        }),
      },
    };
    stream.submit.mockImplementation(async () => {
      events.push("submit");
    });
    const { runtime, view } = await renderFork(stream);

    await act(async () => {
      runtime.result.current.thread.append({
        role: "user",
        parentId: null,
        sourceId: "u1",
        content: [{ type: "text", text: "edited" }],
      });
      await Promise.resolve();
    });
    expect(events).toEqual(["stop", "lookup"]);
    expect(stream.submit).not.toHaveBeenCalled();

    await act(async () => {
      lookup.resolve([
        { values: { messages: [] }, checkpoint: { checkpoint_id: "cp-1" } },
      ]);
      await Promise.resolve();
    });
    expect(events).toEqual(["stop", "lookup", "submit"]);
    expect(stream.submit).toHaveBeenCalledExactlyOnceWith(
      { messages: [{ type: "human", content: "edited" }] },
      { forkFrom: "cp-1" },
    );
    view.unmount();
    runtime.unmount();
  });

  it("edits after a joined tool turn from the checkpoint before the edited message", async () => {
    const aiToolCall = (
      id: string,
      name: string,
    ): LangChainBaseMessage & { id: string } => ({
      ...message(id, "ai", ""),
      tool_calls: [{ id: `call-${name}`, name, args: {} }],
    });
    const toolResult = (
      id: string,
      name: string,
    ): LangChainBaseMessage & { id: string } => ({
      id,
      _getType: () => "tool",
      content: `${name} done`,
      name,
      tool_call_id: `call-${name}`,
    });
    const messages = [
      message("h-hi", "human", "hi"),
      message("a-hi", "ai", "echo: hi"),
      message("h-copy", "human", "copy everything"),
      aiToolCall("ai-a", "a"),
      toolResult("tool-a", "a"),
      aiToolCall("ai-b", "b"),
      toolResult("tool-b", "b"),
      aiToolCall("ai-c", "c"),
      toolResult("tool-c", "c"),
      message("ai-summary", "ai", "summary"),
      message("h-followup", "human", "follow up"),
      message("a-followup", "ai", "answer"),
    ];
    const stream = createMockStream(messages);
    stream.client = {
      threads: {
        getHistory: vi.fn(async () => [
          {
            values: { messages },
            checkpoint: { checkpoint_id: "cp-after-followup" },
          },
          {
            values: { messages: messages.slice(0, 10) },
            checkpoint: { checkpoint_id: "cp-before-followup" },
          },
          {
            values: { messages: messages.slice(0, 4) },
            checkpoint: { checkpoint_id: "cp-after-first-ai" },
          },
        ]),
      },
    };
    const { runtime, view } = await renderFork(stream);

    await act(async () => {
      runtime.result.current.thread.append({
        role: "user",
        parentId: "ai-a",
        sourceId: "h-followup",
        content: [{ type: "text", text: "follow up edited" }],
      });
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(stream.submit).toHaveBeenCalledExactlyOnceWith(
        { messages: [{ type: "human", content: "follow up edited" }] },
        { forkFrom: "cp-before-followup" },
      );
    });
    view.unmount();
    runtime.unmount();
  });

  it("edits the head after a cancelled tool call and voice transcript from before the cancellation, sending it again", async () => {
    const ai = {
      ...message("ai1", "ai", ""),
      tool_calls: [{ id: "call-1", name: "lookup", args: {} }],
    };
    const stream = createMockStream([
      ai,
      {
        id: "cancel-c",
        _getType: () => "tool",
        content: "cancelled",
        tool_call_id: "call-1",
      },
      {
        ...message("t1", "human", "Spoken question"),
        additional_kwargs: { modality: "voice" },
      },
      message("h2", "human", "Original question"),
    ]);
    const getHistory = vi.fn(async () => [
      {
        values: { messages: [ai] },
        checkpoint: { checkpoint_id: "cp-before-input" },
      },
    ]);
    stream.client = { threads: { getHistory } };
    const { runtime, view } = await renderFork(stream);
    expect(getHistory).not.toHaveBeenCalled();

    await act(async () => {
      await runtime.result.current.thread.append({
        role: "user",
        parentId: "t1",
        sourceId: "h2",
        content: [{ type: "text", text: "Edited question" }],
      });
    });

    expect(stream.submit).toHaveBeenCalledExactlyOnceWith(
      {
        messages: [
          {
            id: "cancel-c",
            type: "tool",
            content: "cancelled",
            tool_call_id: "call-1",
          },
          {
            id: "t1",
            type: "human",
            content: "Spoken question",
            additional_kwargs: { modality: "voice" },
          },
          { type: "human", content: "Edited question" },
        ],
      },
      { forkFrom: "cp-before-input" },
    );
    expect(getHistory).toHaveBeenCalledOnce();
    view.unmount();
    runtime.unmount();
  });

  it("reloads the reply after a cancelled tool call and voice transcript from before the cancellation, sending it again", async () => {
    const ai = {
      ...message("ai1", "ai", ""),
      tool_calls: [{ id: "call-1", name: "lookup", args: {} }],
    };
    const stream = createMockStream([
      ai,
      {
        id: "cancel-c",
        _getType: () => "tool",
        content: "cancelled",
        tool_call_id: "call-1",
      },
      {
        ...message("t1", "human", "Spoken question"),
        additional_kwargs: { modality: "voice" },
      },
      message("a2", "ai", "Answer"),
    ]);
    stream.client = {
      threads: {
        getHistory: vi.fn(async () => [
          {
            values: { messages: [ai] },
            checkpoint: { checkpoint_id: "cp-before-input" },
          },
        ]),
      },
    };
    const { runtime, view } = await renderFork(stream);

    await act(async () => {
      runtime.result.current.thread.getMessageById("a2").reload();
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(stream.submit).toHaveBeenCalledExactlyOnceWith(
        {
          messages: [
            {
              id: "cancel-c",
              type: "tool",
              content: "cancelled",
              tool_call_id: "call-1",
            },
            {
              id: "t1",
              type: "human",
              content: "Spoken question",
              additional_kwargs: { modality: "voice" },
            },
          ],
        },
        { forkFrom: "cp-before-input" },
      );
    });
    view.unmount();
    runtime.unmount();
  });

  it("edits the message after a cancelled tool call from before the cancellation, sending it again", async () => {
    const messages = [
      message("h1", "human", "look it up"),
      {
        ...message("ai1", "ai", ""),
        tool_calls: [{ id: "call-1", name: "lookup", args: {} }],
      },
      {
        id: "cancel-c",
        _getType: () => "tool",
        content: '{"cancelled":true}',
        name: "lookup",
        tool_call_id: "call-1",
        status: "error" as const,
      },
      message("h2", "human", "never mind"),
      message("a2", "ai", "ok"),
    ];
    const stream = createMockStream(messages);
    stream.client = {
      threads: {
        getHistory: vi.fn(async () => [
          { values: { messages }, checkpoint: { checkpoint_id: "cp-a2" } },
          {
            values: { messages: messages.slice(0, 4) },
            checkpoint: { checkpoint_id: "cp-h2" },
          },
          {
            values: { messages: messages.slice(0, 2) },
            checkpoint: { checkpoint_id: "cp-ai1" },
          },
        ]),
      },
    };
    const { runtime, view } = await renderFork(stream);

    await act(async () => {
      runtime.result.current.thread.append({
        role: "user",
        parentId: "ai1",
        sourceId: "h2",
        content: [{ type: "text", text: "edited" }],
      });
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(stream.submit).toHaveBeenCalledExactlyOnceWith(
        {
          messages: [
            {
              id: "cancel-c",
              type: "tool",
              content: '{"cancelled":true}',
              name: "lookup",
              tool_call_id: "call-1",
              status: "error",
            },
            { type: "human", content: "edited" },
          ],
        },
        { forkFrom: "cp-ai1" },
      );
    });
    view.unmount();
    runtime.unmount();
  });

  it("reloads and edits on the thread the stream created itself", async () => {
    const question = message("u1", "human", "question");
    const stream = createMockStream([question, message("a1", "ai", "answer")]);
    stream.threadId = "stream-thread";
    const getHistory = vi.fn(async () => [
      {
        values: { messages: [question] },
        checkpoint: { checkpoint_id: "cp-before-a1" },
      },
      {
        values: { messages: [] },
        checkpoint: { checkpoint_id: "cp-start" },
      },
    ]);
    stream.client = { threads: { getHistory } };
    const runtime = renderRuntime(stream);
    const view = render(
      <AssistantRuntimeProvider runtime={runtime.result.current}>
        {null}
      </AssistantRuntimeProvider>,
    );

    await act(async () => {
      runtime.result.current.thread.getMessageById("a1").reload();
      await Promise.resolve();
    });
    await waitFor(() =>
      expect(stream.submit).toHaveBeenLastCalledWith(null, {
        forkFrom: "cp-before-a1",
      }),
    );
    expect(getHistory).toHaveBeenLastCalledWith(
      "stream-thread",
      expect.anything(),
    );

    await act(async () => {
      runtime.result.current.thread.append({
        role: "user",
        parentId: null,
        sourceId: "u1",
        content: [{ type: "text", text: "edited" }],
      });
      await Promise.resolve();
    });
    await waitFor(() =>
      expect(stream.submit).toHaveBeenLastCalledWith(
        { messages: [{ type: "human", content: "edited" }] },
        { forkFrom: "cp-start" },
      ),
    );
    expect(stream.submit).toHaveBeenCalledTimes(2);
    view.unmount();
    runtime.unmount();
  });

  it("reloads the head reply from its fork point in one history read", async () => {
    const question = message("u1", "human", "question");
    const stream = createMockStream([question, message("a1", "ai", "answer")]);
    const getHistory = vi.fn(async () => [
      {
        values: { messages: [question] },
        checkpoint: { checkpoint_id: "cp-before-a1" },
      },
    ]);
    stream.client = { threads: { getHistory } };
    const { runtime, view } = await renderFork(stream);
    expect(getHistory).not.toHaveBeenCalled();

    await act(async () => {
      runtime.result.current.thread.getMessageById("a1").reload();
      await Promise.resolve();
    });

    await waitFor(() =>
      expect(stream.submit).toHaveBeenCalledExactlyOnceWith(null, {
        forkFrom: "cp-before-a1",
      }),
    );
    expect(getHistory).toHaveBeenCalledOnce();
    view.unmount();
    runtime.unmount();
  });

  it("drops the first edit when a second edit supersedes its checkpoint lookup", async () => {
    const firstLookup = deferred<ForkHistory>();
    const secondLookup = deferred<ForkHistory>();
    const stream = createMockStream([
      message("u1", "human", "original"),
      message("a1", "ai", "partial reply"),
    ]);
    stream.isLoading = true;
    const getHistory = vi
      .fn()
      .mockImplementationOnce(() => firstLookup.promise)
      .mockImplementationOnce(() => secondLookup.promise);
    stream.client = { threads: { getHistory } };
    const { runtime, view } = await renderFork(stream);

    await act(async () => {
      runtime.result.current.thread.append({
        role: "user",
        parentId: null,
        sourceId: "u1",
        content: [{ type: "text", text: "first edit" }],
      });
      await Promise.resolve();
    });
    await waitFor(() => expect(getHistory).toHaveBeenCalledTimes(1));
    await act(async () => {
      runtime.result.current.thread.append({
        role: "user",
        parentId: null,
        sourceId: "u1",
        content: [{ type: "text", text: "second edit" }],
      });
      await Promise.resolve();
    });
    await waitFor(() => expect(getHistory).toHaveBeenCalledTimes(2));

    await act(async () => {
      firstLookup.resolve([
        { values: { messages: [] }, checkpoint: { checkpoint_id: "cp-1" } },
      ]);
      await Promise.resolve();
    });
    expect(stream.submit).not.toHaveBeenCalled();

    await act(async () => {
      secondLookup.resolve([
        { values: { messages: [] }, checkpoint: { checkpoint_id: "cp-2" } },
      ]);
      await Promise.resolve();
    });
    expect(stream.submit).toHaveBeenCalledExactlyOnceWith(
      { messages: [{ type: "human", content: "second edit" }] },
      { forkFrom: "cp-2" },
    );
    view.unmount();
    runtime.unmount();
  });

  it("stops the streaming reply before reload looks up its checkpoint", async () => {
    const events: string[] = [];
    const lookup = deferred<ForkHistory>();
    const stream = createMockStream([
      message("u1", "human", "question"),
      message("a1", "ai", "partial reply"),
    ]);
    stream.isLoading = true;
    stream.stop.mockImplementation(() => events.push("stop"));
    stream.client = {
      threads: {
        getHistory: vi.fn(() => {
          events.push("lookup");
          return lookup.promise;
        }),
      },
    };
    stream.submit.mockImplementation(async () => {
      events.push("submit");
    });
    const { runtime, view } = await renderFork(stream);

    await act(async () => {
      runtime.result.current.thread.getMessageById("a1").reload();
      await Promise.resolve();
    });
    expect(events).toEqual(["stop", "lookup"]);
    expect(stream.submit).not.toHaveBeenCalled();

    await act(async () => {
      lookup.resolve([
        {
          values: { messages: [message("u1", "human", "question")] },
          checkpoint: { checkpoint_id: "cp-1" },
        },
      ]);
      await Promise.resolve();
    });
    expect(events).toEqual(["stop", "lookup", "submit"]);
    expect(stream.submit).toHaveBeenCalledExactlyOnceWith(null, {
      forkFrom: "cp-1",
    });
    view.unmount();
    runtime.unmount();
  });

  it("drops an edit lookup after Stop", async () => {
    const lookup = deferred<ForkHistory>();
    const stream = createMockStream([
      message("u1", "human", "original"),
      message("a1", "ai", "partial reply"),
    ]);
    stream.stop.mockImplementation(() => {
      stream.isLoading = false;
    });
    const getHistory = vi.fn(() => lookup.promise);
    stream.client = { threads: { getHistory } };
    const { runtime, view } = await renderFork(stream);

    await act(async () => {
      runtime.result.current.thread.append({
        role: "user",
        parentId: null,
        sourceId: "u1",
        content: [{ type: "text", text: "edited" }],
      });
      await Promise.resolve();
    });
    await waitFor(() => expect(getHistory).toHaveBeenCalledOnce());
    runtime.rerender();
    expect(runtime.result.current.thread.getState().isRunning).toBe(true);
    await act(async () => {
      await runtime.result.current.thread.cancelRun();
    });

    await act(async () => {
      lookup.resolve([
        { values: { messages: [] }, checkpoint: { checkpoint_id: "cp-1" } },
      ]);
      await Promise.resolve();
    });
    expect(stream.submit).not.toHaveBeenCalled();
    expect(runtime.result.current.thread.getState().isRunning).toBe(false);
    expect(
      runtime.result.current.thread
        .getState()
        .messages.find((m) => m.id === "a1")?.metadata,
    ).not.toHaveProperty("timing");
    view.unmount();
    runtime.unmount();
  });

  const coreOf = (runtime: AssistantRuntime) =>
    (
      runtime.thread as unknown as {
        __internal_threadBinding: {
          getState(): { append(message: AppendMessage): Promise<void> };
        };
      }
    ).__internal_threadBinding.getState();

  const editOf = (sourceId: string, text: string): AppendMessage => ({
    role: "user",
    content: [{ type: "text", text }],
    parentId: null,
    sourceId,
    runConfig: undefined,
    attachments: [],
    metadata: { custom: {} },
    createdAt: new Date(0),
  });

  it("rejects an edit whose checkpoint lookup fails", async () => {
    const stream = createMockStream([
      message("u1", "human", "original"),
      message("a1", "ai", "reply"),
    ]);
    stream.client = {
      threads: {
        getHistory: vi.fn(async () => {
          throw new Error("history unavailable");
        }),
      },
    };
    const { runtime, view } = await renderFork(stream);

    let edit!: Promise<void>;
    await act(async () => {
      edit = coreOf(runtime.result.current).append(editOf("u1", "edited"));
      await edit.catch(() => {});
    });

    await expect(edit).rejects.toThrow("history unavailable");
    expect(stream.submit).not.toHaveBeenCalled();
    view.unmount();
    runtime.unmount();
  });

  it("drops an edit whose checkpoint lookup fails after Stop without an error", async () => {
    const lookup = deferred<ForkHistory>();
    const stream = createMockStream([
      message("u1", "human", "original"),
      message("a1", "ai", "reply"),
    ]);
    const getHistory = vi.fn(() => lookup.promise);
    stream.client = { threads: { getHistory } };
    const { runtime, view } = await renderFork(stream);

    let edit!: Promise<void>;
    await act(async () => {
      edit = coreOf(runtime.result.current).append(editOf("u1", "edited"));
      await Promise.resolve();
    });
    await waitFor(() => expect(getHistory).toHaveBeenCalledOnce());
    await act(async () => {
      await runtime.result.current.thread.cancelRun();
    });
    await act(async () => {
      lookup.reject(new Error("history unavailable"));
      await edit.catch(() => {});
    });

    await expect(edit).resolves.toBeUndefined();
    expect(stream.submit).not.toHaveBeenCalled();
    view.unmount();
    runtime.unmount();
  });

  it("drops a pending edit when a new message starts a run", async () => {
    const lookup = deferred<ForkHistory>();
    const stream = createMockStream([
      message("u1", "human", "original"),
      message("a1", "ai", "reply"),
    ]);
    const getHistory = vi.fn(() => lookup.promise);
    stream.client = { threads: { getHistory } };
    const { runtime, view } = await renderFork(stream);

    await act(async () => {
      runtime.result.current.thread.append({
        role: "user",
        parentId: null,
        sourceId: "u1",
        content: [{ type: "text", text: "edited" }],
      });
      await Promise.resolve();
    });
    await waitFor(() => expect(getHistory).toHaveBeenCalledOnce());
    await act(async () => {
      runtime.result.current.thread.append({
        role: "user",
        parentId: "a1",
        content: [{ type: "text", text: "new question" }],
      });
      await Promise.resolve();
    });
    await waitFor(() => expect(stream.submit).toHaveBeenCalledOnce());

    await act(async () => {
      lookup.resolve([
        { values: { messages: [] }, checkpoint: { checkpoint_id: "cp-1" } },
      ]);
      await Promise.resolve();
    });

    expect(stream.submit).toHaveBeenCalledOnce();
    expect(stream.submit.mock.calls[0]![1]).not.toHaveProperty("forkFrom");
    view.unmount();
    runtime.unmount();
  });

  it("keeps a pending edit when a message is only staged", async () => {
    const lookup = deferred<ForkHistory>();
    const stream = createMockStream([
      message("u1", "human", "original"),
      message("a1", "ai", "reply"),
    ]);
    const getHistory = vi.fn(() => lookup.promise);
    stream.client = { threads: { getHistory } };
    const { runtime, view } = await renderFork(stream);

    await act(async () => {
      runtime.result.current.thread.append({
        role: "user",
        parentId: null,
        sourceId: "u1",
        content: [{ type: "text", text: "edited" }],
      });
      await Promise.resolve();
    });
    await waitFor(() => expect(getHistory).toHaveBeenCalledOnce());
    await act(async () => {
      runtime.result.current.thread.append({
        role: "user",
        parentId: "a1",
        content: [{ type: "text", text: "staged note" }],
        startRun: false,
      });
      await Promise.resolve();
    });

    await act(async () => {
      lookup.resolve([
        { values: { messages: [] }, checkpoint: { checkpoint_id: "cp-1" } },
      ]);
      await Promise.resolve();
    });

    await waitFor(() =>
      expect(stream.submit).toHaveBeenCalledExactlyOnceWith(
        { messages: [{ type: "human", content: "edited" }] },
        { forkFrom: "cp-1" },
      ),
    );
    view.unmount();
    runtime.unmount();
  });
});

describe("useStreamRuntime pending tool call cancellation", () => {
  it("sends after malformed and answered tool calls, cancelling only pending calls with an id", async () => {
    const stream = createMockStream([
      message("u1", "human", "look it up"),
      {
        id: "a1",
        _getType: () => "ai",
        content: "",
        tool_calls: [
          null as unknown as LangChainToolCall,
          { name: "lookup", args: {} } as LangChainToolCall,
          { id: "answered-1", name: "lookup", args: {} },
          { id: "call-1", name: "search", args: {} },
        ],
      },
      {
        id: "tool-1",
        _getType: () => "tool",
        content: "done",
        tool_call_id: "answered-1",
      },
    ]);
    const { auiResult } = renderAui(stream);

    await act(async () => {
      await auiResult.current.thread.append({
        role: "user",
        content: [{ type: "text", text: "never mind" }],
      });
    });

    expect(stream.submit).toHaveBeenCalledTimes(1);
    expect(stream.submit.mock.calls[0]![0]).toEqual({
      messages: [
        {
          id: expect.any(String),
          type: "tool",
          name: "search",
          tool_call_id: "call-1",
          content: JSON.stringify({ cancelled: true }),
          status: "error",
        },
        { id: expect.any(String), type: "human", content: "never mind" },
      ],
    });
  });
});

describe("useStreamRuntime committed refs", () => {
  it("submits through the committed stream after an abandoned render", async () => {
    const streamA = createMockStream();
    const streamB = createMockStream();
    const adapter = makeThreadListAdapter();
    mockUseStream.mockImplementation((options: { apiUrl: string }) =>
      options.apiUrl === "/api/b" ? streamB : streamA,
    );
    const host = renderHook(() =>
      useStreamRuntime({
        apiUrl: "/api/a",
        unstable_threadListAdapter: adapter,
      } as never),
    );

    const pending = new Promise<never>(() => {});
    let blocked = false;
    const interruptedRender = vi.fn();
    const Blocker = () => {
      if (blocked) {
        interruptedRender();
        throw pending;
      }
      return null;
    };

    const capture: { runtime: AssistantRuntime | null } = { runtime: null };
    const Nested = ({ apiUrl }: { apiUrl: string }) => {
      capture.runtime = useStreamRuntime({
        apiUrl,
        unstable_threadListAdapter: adapter,
      } as never);
      return null;
    };
    const Tree = ({ apiUrl }: { apiUrl: string }) => (
      <AssistantRuntimeProvider runtime={host.result.current}>
        <Suspense fallback={null}>
          <Nested apiUrl={apiUrl} />
          <Blocker />
        </Suspense>
      </AssistantRuntimeProvider>
    );

    const view = render(<Tree apiUrl="/api/a" />);
    expect(capture.runtime).not.toBeNull();

    act(() => {
      blocked = true;
      startTransition(() => view.rerender(<Tree apiUrl="/api/b" />));
    });
    expect(interruptedRender).toHaveBeenCalled();

    await act(async () => {
      await capture.runtime!.thread.append("hello");
    });

    expect(streamA.submit).toHaveBeenCalledOnce();
    expect(streamB.submit).not.toHaveBeenCalled();

    await act(async () => {
      blocked = false;
      view.rerender(<Tree apiUrl="/api/b" />);
    });
    await act(async () => {
      await capture.runtime!.thread.append("second");
    });

    expect(streamB.submit).toHaveBeenCalledOnce();
    view.unmount();
    host.unmount();
  });
});

describe("useStreamRuntime subagent transcripts", () => {
  const createSource = <T,>(initial: T) => {
    let value = initial;
    const listeners = new Set<() => void>();
    return {
      get: () => value,
      set(next: T) {
        value = next;
        for (const listener of listeners) listener();
      },
      subscribe(listener: () => void) {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
    };
  };
  type Source<T> = ReturnType<typeof createSource<T>>;

  const useSource = <T,>(source: Source<T>) =>
    useSyncExternalStore(source.subscribe, source.get, source.get);

  const serveSubagent = (subagentEvents: Source<unknown[]>) => {
    const nothing = createSource<unknown[]>([]);
    const transcript = createSource<unknown[]>([
      message("nested-ai", "ai", "nested answer"),
    ]);
    const isTaskOne = (target?: { namespace: readonly string[] }) =>
      target?.namespace.join("|") === "tools:task-one";
    mockUseChannel.mockImplementation(
      function useFakeChannel(_stream, _channels, target) {
        return useSource(isTaskOne(target) ? subagentEvents : nothing);
      },
    );
    mockUseMessages.mockImplementation(
      function useFakeMessages(_stream, target) {
        return useSource(isTaskOne(target) ? transcript : nothing);
      },
    );
  };

  const customEvent = (payload: unknown) => ({
    method: "custom",
    params: { namespace: ["tools:task-one"], timestamp: 0, data: { payload } },
  });

  const delegatingStream = () => {
    const stream = createMockStream([
      message("human-1", "human", "delegate"),
      {
        id: "root-ai",
        _getType: () => "ai",
        content: "",
        tool_calls: [{ id: "task-one", name: "task", args: {} }],
      },
    ]);
    stream.subagents = new Map([
      [
        "task-one",
        {
          id: "task-one",
          namespace: ["tools:task-one"],
          status: "running",
          parentId: null,
          depth: 1,
          startedAt: new Date(1_000),
          completedAt: null,
        },
      ],
    ]);
    return stream;
  };

  const nestedTranscriptOf = (aui: ReturnType<typeof useAui>) => {
    for (const threadMessage of aui.thread.getState().messages) {
      for (const part of threadMessage.content) {
        if (part.type === "tool-call" && part.toolCallId === "task-one")
          return part.messages;
      }
    }
    return undefined;
  };

  it("renders live UI messages inside the transcript of the subagent that pushed them", async () => {
    const subagentEvents = createSource<unknown[]>([
      customEvent({
        type: "ui",
        id: "ui-1",
        name: "chart",
        props: { points: [1, 2] },
        metadata: { message_id: "nested-ai" },
      }),
    ]);
    serveSubagent(subagentEvents);
    const stream = delegatingStream();
    const { auiResult } = renderAui(stream);

    await waitFor(() =>
      expect(nestedTranscriptOf(auiResult.current)?.[0]?.content).toMatchObject(
        [
          { type: "text", text: "nested answer" },
          { type: "data", name: "chart", data: { points: [1, 2] } },
        ],
      ),
    );
    expect(mockUseChannel).toHaveBeenCalledWith(
      stream,
      ["custom"],
      stream.subagents.get("task-one"),
      { subgraphs: true },
    );
    const rendered = nestedTranscriptOf(auiResult.current);

    await act(async () => {
      subagentEvents.set([
        ...subagentEvents.get(),
        customEvent({ name: "progress", value: 1 }),
      ]);
    });

    expect(nestedTranscriptOf(auiResult.current)).toBe(rendered);
  });

  it("keeps messages and transcripts across equal copies of the UI state", async () => {
    serveSubagent(createSource<unknown[]>([]));
    const stream = delegatingStream();
    const uiState = (points: number[]) => [
      {
        type: "ui",
        id: "ui-root",
        name: "chart",
        props: { points },
        metadata: { message_id: "root-ai" },
      },
      {
        type: "ui",
        id: "ui-nested",
        name: "chart",
        props: { points },
        metadata: { message_id: "nested-ai" },
      },
    ];
    stream.values = { ui: uiState([1, 2]) };
    const { auiResult, rerender } = renderAui(stream);

    await waitFor(() =>
      expect(nestedTranscriptOf(auiResult.current)?.[0]?.content).toMatchObject(
        [
          { type: "text", text: "nested answer" },
          { type: "data", name: "chart", data: { points: [1, 2] } },
        ],
      ),
    );
    const [human, ai] = auiResult.current.thread.getState().messages;
    expect(ai?.content).toMatchObject([
      { type: "tool-call", toolCallId: "task-one" },
      { type: "data", name: "chart", data: { points: [1, 2] } },
    ]);
    const rendered = nestedTranscriptOf(auiResult.current);

    for (let i = 0; i < 3; i++) {
      stream.values = { ui: uiState([1, 2]) };
      await act(async () => {
        rerender();
      });
    }

    const messages = auiResult.current.thread.getState().messages;
    expect(messages[0]).toBe(human);
    expect(messages[1]).toBe(ai);
    expect(nestedTranscriptOf(auiResult.current)).toBe(rendered);

    stream.values = { ui: uiState([1, 2, 3]) };
    await act(async () => {
      rerender();
    });

    expect(
      auiResult.current.thread.getState().messages[1]?.content,
    ).toMatchObject([
      { type: "tool-call", toolCallId: "task-one" },
      { type: "data", name: "chart", data: { points: [1, 2, 3] } },
    ]);
    expect(nestedTranscriptOf(auiResult.current)?.[0]?.content).toMatchObject([
      { type: "text", text: "nested answer" },
      { type: "data", name: "chart", data: { points: [1, 2, 3] } },
    ]);
  });

  it("keeps messages and transcripts when custom events carry no UI update", async () => {
    const chartEvent = (
      props: Record<string, unknown>,
      metadata: Record<string, unknown> = {},
    ) =>
      customEvent({
        type: "ui",
        id: "ui-1",
        name: "chart",
        props,
        metadata: { message_id: "nested-ai", ...metadata },
      });
    const subagentEvents = createSource<unknown[]>([
      chartEvent({ points: [1, 2] }),
      chartEvent({ label: "first" }, { merge: true }),
    ]);
    serveSubagent(subagentEvents);
    const { auiResult } = renderAui(delegatingStream());

    await waitFor(() =>
      expect(nestedTranscriptOf(auiResult.current)?.[0]?.content).toMatchObject(
        [
          { type: "text", text: "nested answer" },
          {
            type: "data",
            name: "chart",
            data: { points: [1, 2], label: "first" },
          },
        ],
      ),
    );
    const [human, ai] = auiResult.current.thread.getState().messages;
    const rendered = nestedTranscriptOf(auiResult.current);

    await act(async () => {
      subagentEvents.set([
        ...subagentEvents.get(),
        customEvent({ name: "progress", value: 1 }),
      ]);
    });

    const messages = auiResult.current.thread.getState().messages;
    expect(messages[0]).toBe(human);
    expect(messages[1]).toBe(ai);
    expect(nestedTranscriptOf(auiResult.current)).toBe(rendered);

    await act(async () => {
      subagentEvents.set([
        ...subagentEvents.get(),
        chartEvent({ label: "second" }, { merge: true }),
      ]);
    });

    expect(nestedTranscriptOf(auiResult.current)?.[0]?.content).toMatchObject([
      { type: "text", text: "nested answer" },
      {
        type: "data",
        name: "chart",
        data: { points: [1, 2], label: "second" },
      },
    ]);
  });
});

const callsMessage = {
  ...message("a1", "ai", ""),
  tool_calls: [{ id: "tool-1", name: "lookup", args: {} }],
};

const addLookupResult = (aui: ReturnType<typeof useAui>) =>
  aui.thread
    .message({ index: 1 })
    .part({ toolCallId: "tool-1" })
    .addToolResult({ answer: 42 });

it("keeps a tool result whose resume failed for the next message", async () => {
  const stream = createMockStream([
    message("u1", "human", "look"),
    callsMessage,
  ]);
  stream.submit.mockRejectedValueOnce(new Error("offline"));
  const { auiResult, rerender } = renderAui(stream);

  await act(async () => addLookupResult(auiResult.current));
  stream.messages = [...stream.messages];
  rerender();
  await act(async () => {});
  expect(stream.submit).toHaveBeenCalledOnce();

  await act(async () => auiResult.current.thread.append("next"));
  await waitFor(() => expect(stream.submit).toHaveBeenCalledTimes(2));
  expect(stream.submit.mock.calls[1]![0]).toEqual({
    messages: [
      expect.objectContaining({
        tool_call_id: "tool-1",
        content: JSON.stringify({ answer: 42 }),
      }),
      expect.objectContaining({ type: "human", content: "next" }),
    ],
  });
});

it("keeps a held tool result when the message that carries it is not sent", async () => {
  const stream = createMockStream([
    message("u1", "human", "look"),
    {
      ...callsMessage,
      tool_calls: [
        ...callsMessage.tool_calls,
        { id: "tool-2", name: "lookup", args: {} },
      ],
    },
  ]);
  stream.submit.mockRejectedValueOnce(new Error("offline"));
  const { auiResult } = renderAui(stream);
  await act(async () => addLookupResult(auiResult.current));
  expect(stream.submit).not.toHaveBeenCalled();

  const held = expect.objectContaining({
    tool_call_id: "tool-1",
    content: JSON.stringify({ answer: 42 }),
  });
  for (const attempt of [0, 1]) {
    await act(async () => auiResult.current.thread.append("next"));
    await waitFor(() =>
      expect(stream.submit).toHaveBeenCalledTimes(attempt + 1),
    );
    expect(stream.submit.mock.calls[attempt]![0].messages[0]).toEqual(held);
  }
});

it("does not restore a tool result whose resume failed after an edit", async () => {
  const stream = createMockStream([
    message("u1", "human", "look"),
    callsMessage,
  ]);
  const resume = deferred<void>();
  stream.submit.mockReturnValueOnce(resume.promise);
  const { auiResult } = renderAui(stream);

  await act(async () => addLookupResult(auiResult.current));
  expect(stream.submit).toHaveBeenCalledOnce();
  await act(async () =>
    auiResult.current.thread.append({
      role: "user",
      parentId: null,
      content: [{ type: "text", text: "edited" }],
      startRun: false,
    }),
  );
  await act(async () => resume.reject(new Error("offline")));

  await act(async () => auiResult.current.thread.append("next"));
  await waitFor(() => expect(stream.submit).toHaveBeenCalledTimes(2));
  expect(JSON.stringify(stream.submit.mock.calls[1]![0])).not.toContain("42");
});

describe("a held tool result and a checkpoint fork", () => {
  const question = message("u1", "human", "look");
  const createForkableStream = () => {
    const stream = createMockStream([question, callsMessage]);
    stream.threadId = "stream-thread";
    stream.client = {
      threads: {
        getHistory: vi.fn(async () => [
          {
            values: { messages: [question] },
            checkpoint: { checkpoint_id: "cp-u1" },
          },
          {
            values: { messages: [] },
            checkpoint: { checkpoint_id: "cp-start" },
          },
        ]),
      },
    };
    return stream;
  };
  // The SDK resolves the submit of a run that could not start.
  const refuse = async (
    _values: unknown,
    options?: { onError?: (error: unknown) => void },
  ) => options?.onError?.(new Error("503"));
  const fork = (aui: ReturnType<typeof useAui>, action: string) =>
    action === "reload"
      ? aui.thread.message({ index: 1 }).reload()
      : aui.thread.append({
          role: "user",
          parentId: null,
          sourceId: "u1",
          content: [{ type: "text", text: "edited" }],
        });
  const answer = JSON.stringify({ answer: 42 });
  const cancellation = JSON.stringify({ cancelled: true });

  it.each([
    ["reload", "refused", answer],
    ["edit", "refused", answer],
    ["reload", "accepted", cancellation],
    ["edit", "accepted", cancellation],
  ])(
    "after a %s that is %s, answers the call with %s",
    async (action, outcome, content) => {
      const stream = createForkableStream();
      stream.submit.mockImplementationOnce(refuse);
      if (outcome === "refused") stream.submit.mockImplementationOnce(refuse);
      const { auiResult } = renderAui(stream);
      await act(async () => addLookupResult(auiResult.current));
      expect(stream.submit).toHaveBeenCalledOnce();

      await act(async () => fork(auiResult.current, action));
      await waitFor(() => expect(stream.submit).toHaveBeenCalledTimes(2));
      expect(stream.submit.mock.calls[1]![1]).toMatchObject({
        forkFrom: action === "reload" ? "cp-u1" : "cp-start",
      });

      await act(async () => auiResult.current.thread.append("next"));
      await waitFor(() => expect(stream.submit).toHaveBeenCalledTimes(3));
      expect(stream.submit.mock.calls[2]![0]).toEqual({
        messages: [
          expect.objectContaining({ tool_call_id: "tool-1", content }),
          expect.objectContaining({ type: "human", content: "next" }),
        ],
      });
    },
  );

  it("keeps the result of a resume that a refused reload ends before it starts", async () => {
    const stream = createForkableStream();
    const resume = deferred<void>();
    stream.submit
      .mockReturnValueOnce(resume.promise)
      .mockImplementationOnce(refuse);
    stream.stop.mockImplementation(async () => resume.resolve());
    const { auiResult } = renderAui(stream);
    await act(async () => addLookupResult(auiResult.current));
    expect(stream.submit).toHaveBeenCalledOnce();

    await act(async () => fork(auiResult.current, "reload"));
    await waitFor(() => expect(stream.submit).toHaveBeenCalledTimes(2));

    await act(async () => auiResult.current.thread.append("next"));
    await waitFor(() => expect(stream.submit).toHaveBeenCalledTimes(3));
    expect(stream.submit.mock.calls[2]![0].messages[0]).toMatchObject({
      tool_call_id: "tool-1",
      content: answer,
    });
  });
});

it("answers a call once when its tool finishes while a new message waits for the thread", async () => {
  const stream = createMockStream([
    message("u1", "human", "look"),
    callsMessage,
  ]);
  mockUseStream.mockReturnValue(stream);
  const initialization = deferred<{ remoteId: string; externalId: string }>();
  const threadListAdapter = makeThreadListAdapter();
  threadListAdapter.list = vi.fn(async () => ({ threads: [] }));
  threadListAdapter.initialize = vi.fn(() => initialization.promise);

  let aui!: ReturnType<typeof useAui>;
  const Capture = () => {
    aui = useAui();
    return null;
  };
  const TestRuntime = () => (
    <AssistantRuntimeProvider
      runtime={useStreamRuntime({
        apiUrl: "/api",
        unstable_threadListAdapter: threadListAdapter,
      } as never)}
    >
      <Capture />
    </AssistantRuntimeProvider>
  );
  const view = render(<TestRuntime />);
  await waitFor(() => expect(getText(aui)).toHaveLength(2));

  await act(async () => aui.thread.append("next"));
  await act(async () => addLookupResult(aui));
  expect(stream.submit).not.toHaveBeenCalled();

  await act(async () =>
    initialization.resolve({ remoteId: "thread-b", externalId: "thread-b" }),
  );
  await waitFor(() => expect(stream.submit).toHaveBeenCalled());
  expect(stream.submit).toHaveBeenCalledOnce();
  expect(stream.submit.mock.calls[0]![0]).toEqual({
    messages: [
      expect.objectContaining({
        tool_call_id: "tool-1",
        content: JSON.stringify({ answer: 42 }),
      }),
      expect.objectContaining({ type: "human", content: "next" }),
    ],
  });
  view.unmount();
});
