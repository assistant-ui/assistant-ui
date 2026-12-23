import { describe, it, expect, onTestFinished, vi } from "vitest";
import {
  act,
  render,
  renderHook,
  waitFor as waitForDefault,
} from "@testing-library/react";
import type {
  AssistantRuntime,
  AttachmentAdapter,
  CompleteAttachment,
  RemoteThreadListAdapter,
} from "@assistant-ui/core";
import {
  AssistantRuntimeProvider,
  useAssistantTool,
} from "@assistant-ui/core/react";
import { getThreadMessageText } from "@assistant-ui/core/internal";
import { useAui, useAuiState } from "@assistant-ui/store";
import { useLangGraphRuntime } from "./useLangGraphRuntime";
import {
  useLangGraphSend,
  useLangGraphSendCommand,
  useLangGraphUIMessages,
} from "./hooks";
import { mockStreamCallbackFactory } from "./testUtils";
import { settleOutsideAct } from "./tests/settleOutsideAct";
import type { LangChainMessage } from "./types";
import type {
  LangGraphInterruptState,
  LangGraphStreamCallback,
} from "./useLangGraphMessages";
import { useMemo, type ReactNode } from "react";

const waitFor: typeof waitForDefault = (callback, options) =>
  waitForDefault(callback, { interval: 10, ...options });

type LoadResult = {
  messages: LangChainMessage[];
  interrupts?: LangGraphInterruptState[];
};

const textsOf = (runtime: AssistantRuntime) =>
  runtime.thread.getState().messages.map(getThreadMessageText);

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const metadataEvent = {
  event: "metadata",
  data: {
    thread_id: "123",
    run_attempt: 1,
  },
};

const infoEvent = {
  event: "info",
  data: {
    message: "Processing request",
  },
};

const errorEvent = {
  event: "error",
  data: {
    message: "Something went wrong",
  },
};

const customEvent = {
  event: "custom",
  data: {
    type: "test",
    value: "custom data",
  },
};

describe("useLangGraphRuntime", () => {
  const wrapperFactory = (runtime: AssistantRuntime) => {
    const Wrapper = ({ children }: { children: ReactNode }) => (
      <AssistantRuntimeProvider runtime={runtime}>
        {children}
      </AssistantRuntimeProvider>
    );
    Wrapper.displayName = "TestWrapper";
    return Wrapper;
  };

  it("should handle metadata events", async () => {
    const onMetadata = vi.fn();

    const streamMock = vi
      .fn()
      .mockImplementation(() => mockStreamCallbackFactory([metadataEvent])());

    const { result: runtimeResult } = renderHook(
      () =>
        useLangGraphRuntime({
          stream: streamMock,
          eventHandlers: {
            onMetadata,
          },
        }),
      {},
    );

    const wrapper = wrapperFactory(runtimeResult.current);
    const {
      result: { current: sendResult },
    } = renderHook(() => useLangGraphSend(), {
      wrapper,
    });

    // Wait two ticks for the runtime to be fully mounted
    await new Promise((resolve) => setTimeout(resolve, 0));
    await new Promise((resolve) => setTimeout(resolve, 0));

    act(() => {
      sendResult(
        [
          {
            type: "human",
            content: "Hello, world!",
          },
        ],
        {},
      );
    });

    await waitFor(() => {
      expect(streamMock).toHaveBeenCalled();
      expect(onMetadata).toHaveBeenCalledWith(metadataEvent.data);
    });
  });

  it("should handle info events", async () => {
    const onInfo = vi.fn();

    const streamMock = vi
      .fn()
      .mockImplementation(() => mockStreamCallbackFactory([infoEvent])());

    const { result: runtimeResult } = renderHook(
      () =>
        useLangGraphRuntime({
          stream: streamMock,
          eventHandlers: {
            onInfo,
          },
        }),
      {},
    );

    const wrapper = wrapperFactory(runtimeResult.current);

    const { result: sendResult } = renderHook(() => useLangGraphSend(), {
      wrapper,
    });

    // Wait a tick for the runtime to be fully mounted
    await waitFor(() => {
      expect(sendResult.current).toBeDefined();
    });

    act(() => {
      sendResult.current(
        [
          {
            type: "human",
            content: "Hello, world!",
          },
        ],
        {},
      );
    });

    await waitFor(() => {
      expect(streamMock).toHaveBeenCalled();
      expect(onInfo).toHaveBeenCalledWith(infoEvent.data);
    });
  });

  it("should handle error events", async () => {
    const onError = vi.fn();

    const streamMock = vi
      .fn()
      .mockImplementation(() => mockStreamCallbackFactory([errorEvent])());

    const { result: runtimeResult } = renderHook(
      () =>
        useLangGraphRuntime({
          stream: streamMock,
          eventHandlers: {
            onError,
          },
        }),
      {},
    );

    const wrapper = wrapperFactory(runtimeResult.current);

    const { result: sendResult } = renderHook(() => useLangGraphSend(), {
      wrapper,
    });

    // Wait a tick for the runtime to be fully mounted
    await waitFor(() => {
      expect(sendResult.current).toBeDefined();
    });

    act(() => {
      sendResult.current(
        [
          {
            type: "human",
            content: "Hello, world!",
          },
        ],
        {},
      );
    });

    await waitFor(() => {
      expect(streamMock).toHaveBeenCalled();
      expect(onError).toHaveBeenCalledWith(errorEvent.data);
    });
  });

  it("should handle custom events", async () => {
    const onCustomEvent = vi.fn();

    const streamMock = vi
      .fn()
      .mockImplementation(() => mockStreamCallbackFactory([customEvent])());

    const { result: runtimeResult } = renderHook(
      () =>
        useLangGraphRuntime({
          stream: streamMock,
          eventHandlers: {
            onCustomEvent,
          },
        }),
      {},
    );

    const wrapper = wrapperFactory(runtimeResult.current);

    const { result: sendResult } = renderHook(() => useLangGraphSend(), {
      wrapper,
    });

    // Wait a tick for the runtime to be fully mounted
    await waitFor(() => {
      expect(sendResult.current).toBeDefined();
    });

    act(() => {
      sendResult.current(
        [
          {
            type: "human",
            content: "Hello, world!",
          },
        ],
        {},
      );
    });

    await waitFor(() => {
      expect(streamMock).toHaveBeenCalled();
      expect(onCustomEvent).toHaveBeenCalledWith(
        customEvent.event,
        customEvent.data,
      );
    });
  });

  it("attaches UI messages carrying JS SDK parent IDs", async () => {
    const streamMock = vi.fn().mockImplementation(() =>
      mockStreamCallbackFactory([
        {
          event: "custom",
          data: {
            type: "ui",
            id: "ui-1",
            name: "chart",
            props: { series: [1, 2, 3] },
            metadata: { id: "ai-1" },
          },
        },
        {
          event: "messages",
          data: [{ type: "ai", id: "ai-1", content: "Here's your chart." }, {}],
        },
      ])(),
    );

    const { result: runtimeResult } = renderHook(() =>
      useLangGraphRuntime({ stream: streamMock }),
    );
    const wrapper = wrapperFactory(runtimeResult.current);
    const { result: auiResult } = renderHook(() => useAui(), { wrapper });

    await act(async () => {
      auiResult.current.composer.setText("show a chart");
      await auiResult.current.composer.send();
    });

    await waitFor(() => {
      const assistantMessage = runtimeResult.current.thread
        .getState()
        .messages.find((message) => message.id === "ai-1");
      expect(assistantMessage).toMatchObject({
        role: "assistant",
        content: [
          { type: "text", text: "Here's your chart." },
          { type: "data", name: "chart", data: { series: [1, 2, 3] } },
        ],
      });
    });
  });

  it("updates and removes UI data on the affected parent message", async () => {
    const releaseUpdate = deferred<void>();
    const releaseRemoval = deferred<void>();
    const streamMock = vi.fn().mockImplementation(async function* () {
      yield {
        event: "messages",
        data: [{ type: "ai", id: "ai-1", content: "Chart" }, {}],
      };
      yield {
        event: "custom",
        data: {
          type: "ui",
          id: "ui-1",
          name: "chart",
          props: { value: 1 },
          metadata: { message_id: "ai-1" },
        },
      };
      await releaseUpdate.promise;
      yield {
        event: "custom",
        data: {
          type: "ui",
          id: "ui-1",
          name: "chart",
          props: { value: 2 },
          metadata: { message_id: "ai-1" },
        },
      };
      await releaseRemoval.promise;
      yield {
        event: "custom",
        data: { type: "remove-ui", id: "ui-1" },
      };
    });

    const { result: runtimeResult } = renderHook(() =>
      useLangGraphRuntime({ stream: streamMock }),
    );
    const wrapper = wrapperFactory(runtimeResult.current);
    const { result: auiResult } = renderHook(() => useAui(), { wrapper });

    act(() => {
      auiResult.current.composer.setText("show a chart");
      void auiResult.current.composer.send();
    });

    const getAssistantContent = () =>
      runtimeResult.current.thread
        .getState()
        .messages.find((message) => message.id === "ai-1")?.content;

    await waitFor(() => {
      expect(getAssistantContent()).toMatchObject([
        { type: "text", text: "Chart" },
        { type: "data", name: "chart", data: { value: 1 } },
      ]);
    });

    act(() => releaseUpdate.resolve());
    await waitFor(() => {
      expect(getAssistantContent()).toMatchObject([
        { type: "text", text: "Chart" },
        { type: "data", name: "chart", data: { value: 2 } },
      ]);
    });

    act(() => releaseRemoval.resolve());
    await waitFor(() => {
      expect(getAssistantContent()).toMatchObject([
        { type: "text", text: "Chart" },
      ]);
    });
  });

  it("should work without any provided callbacks", async () => {
    const streamMock = vi
      .fn()
      .mockImplementation(() =>
        mockStreamCallbackFactory([
          metadataEvent,
          infoEvent,
          errorEvent,
          customEvent,
        ])(),
      );

    const { result: runtimeResult } = renderHook(
      () =>
        useLangGraphRuntime({
          stream: streamMock,
          eventHandlers: {},
        }),
      {},
    );

    const wrapper = wrapperFactory(runtimeResult.current);

    const { result: sendResult } = renderHook(() => useLangGraphSend(), {
      wrapper,
    });

    // Wait a tick for the runtime to be fully mounted
    await waitFor(() => {
      expect(sendResult.current).toBeDefined();
    });

    act(() => {
      sendResult.current(
        [
          {
            type: "human",
            content: "Hello, world!",
          },
        ],
        {},
      );
    });

    await waitFor(() => {
      expect(streamMock).toHaveBeenCalled();
    });

    // Should not throw any errors even when events are processed without handlers
    expect(runtimeResult.current).toBeDefined();
  });

  it("serializes attachment file content in flat LangGraph format", async () => {
    const streamMock = vi
      .fn()
      .mockImplementation(() => mockStreamCallbackFactory([])());

    const attachmentAdapter: AttachmentAdapter = {
      accept: "application/pdf",
      add: async ({ file }) => ({
        id: "pending-file-1",
        type: "document",
        name: file.name,
        contentType: file.type,
        file,
        status: { type: "requires-action", reason: "composer-send" },
      }),
      remove: async () => {},
      send: async (attachment) => ({
        ...attachment,
        status: { type: "complete" },
        content: [
          {
            type: "file",
            filename: attachment.name,
            data: "ZmFrZS1wZGY=",
            mimeType: attachment.contentType ?? "application/pdf",
          },
        ],
      }),
    };

    const { result: runtimeResult } = renderHook(
      () =>
        useLangGraphRuntime({
          stream: streamMock,
          adapters: {
            attachments: attachmentAdapter,
          },
        }),
      {},
    );

    const wrapper = wrapperFactory(runtimeResult.current);
    const { result: auiResult } = renderHook(() => useAui(), { wrapper });

    await act(async () => {
      await auiResult.current
        .composer()
        .addAttachment(
          new File(["fake-pdf"], "document.pdf", { type: "application/pdf" }),
        );
      await auiResult.current.composer.send();
    });

    await waitFor(() => {
      expect(streamMock).toHaveBeenCalledTimes(1);
    });

    const sentMessages = streamMock.mock.calls[0]?.[0];
    expect(sentMessages).toMatchObject([
      {
        type: "human",
        content: [
          { type: "text", text: " " },
          {
            type: "file",
            data: "ZmFrZS1wZGY=",
            mime_type: "application/pdf",
            metadata: { filename: "document.pdf" },
            source_type: "base64",
          },
        ],
      },
    ]);
    expect(sentMessages?.[0]?.content?.[1]).not.toHaveProperty("file");

    // The wire human message must not carry the structured attachments field;
    // only flattened content reaches the stream.
    expect(sentMessages?.[0]).not.toHaveProperty("attachments");

    // The local user message state, however, must expose the CompleteAttachment[]
    // returned by the adapter so MessagePrimitive.Attachments can render them.
    await waitFor(() => {
      const userMessage = auiResult.current
        .thread()
        .getState()
        .messages.find((m) => m.role === "user");
      expect(userMessage?.attachments).toHaveLength(1);
    });

    const userMessage = auiResult.current
      .thread()
      .getState()
      .messages.find((m) => m.role === "user");
    expect(userMessage?.attachments?.[0]).toMatchObject({
      id: "pending-file-1",
      type: "document",
      name: "document.pdf",
      status: { type: "complete" },
    });
    expect(userMessage?.attachments?.[0]?.content).toEqual([
      {
        type: "file",
        filename: "document.pdf",
        data: "ZmFrZS1wZGY=",
        mimeType: "application/pdf",
      },
    ]);

    expect(userMessage?.content).toHaveLength(1);
    expect(userMessage?.content?.[0]).toMatchObject({
      type: "text",
      text: " ",
    });
  });

  it("does not restore attachments when a removed message id is reused", async () => {
    let removedMessageId: string | undefined;
    const streamMock = vi.fn(() =>
      mockStreamCallbackFactory(
        streamMock.mock.calls.length === 1
          ? []
          : [
              {
                event: "messages/complete",
                data: [
                  {
                    id: removedMessageId,
                    type: "human" as const,
                    content: "server replacement",
                  },
                ],
              },
            ],
      )(),
    );
    const attachmentAdapter: AttachmentAdapter = {
      accept: "text/plain",
      add: async ({ file }) => ({
        id: "attachment-1",
        type: "document",
        name: file.name,
        contentType: file.type,
        file,
        status: { type: "requires-action", reason: "composer-send" },
      }),
      remove: async () => {},
      send: async (attachment) => ({
        ...attachment,
        status: { type: "complete" },
        content: [
          {
            type: "file",
            filename: attachment.name,
            data: "YXR0YWNobWVudA==",
            mimeType: attachment.contentType ?? "text/plain",
          },
        ],
      }),
    };

    const { result: runtimeResult } = renderHook(() =>
      useLangGraphRuntime({
        stream: streamMock,
        getCheckpointId: async () => null,
        adapters: { attachments: attachmentAdapter },
      }),
    );
    const wrapper = wrapperFactory(runtimeResult.current);
    const { result: auiResult } = renderHook(() => useAui(), { wrapper });

    await act(async () => {
      await auiResult.current
        .composer()
        .addAttachment(
          new File(["attachment"], "attachment.txt", { type: "text/plain" }),
        );
      await auiResult.current.composer.send();
    });

    const originalMessage = auiResult.current.thread
      .getState()
      .messages.find((message) => message.role === "user");
    expect(originalMessage?.attachments).toHaveLength(1);
    removedMessageId = originalMessage?.id;
    if (!removedMessageId) throw new Error("missing user message id");

    const editComposer = auiResult.current
      .thread()
      .message({ id: removedMessageId })
      .composer();
    await act(async () => {
      editComposer.beginEdit();
      editComposer.setText("edited");
      await editComposer.send();
    });

    await waitFor(() => {
      expect(streamMock).toHaveBeenCalledTimes(2);
      const replacement = auiResult.current.thread
        .getState()
        .messages.find((message) => message.id === removedMessageId);
      expect(getThreadMessageText(replacement!)).toBe("server replacement");
      expect(replacement?.attachments).toEqual([]);
    });
  });

  it("should use unstable_threadListAdapter in place of the cloud adapter", async () => {
    const list = vi.fn(async () => ({
      threads: [
        {
          status: "regular" as const,
          remoteId: "lg-thread-1",
          externalId: "lg-thread-1",
          title: "Existing LangGraph thread",
        },
      ],
    }));
    const adapter: RemoteThreadListAdapter = {
      list,
      initialize: vi.fn(async () => ({
        remoteId: "lg-thread-1",
        externalId: "lg-thread-1",
      })),
      rename: vi.fn(async () => {}),
      archive: vi.fn(async () => {}),
      unarchive: vi.fn(async () => {}),
      delete: vi.fn(async () => {}),
      generateTitle: vi.fn(async () => new ReadableStream()),
      fetch: vi.fn(async () => ({
        status: "regular" as const,
        remoteId: "lg-thread-1",
        externalId: "lg-thread-1",
      })),
    };

    const streamMock = vi
      .fn()
      .mockImplementation(() => mockStreamCallbackFactory([])());

    renderHook(() =>
      useLangGraphRuntime({
        stream: streamMock,
        unstable_threadListAdapter: adapter,
      }),
    );

    await waitFor(() => {
      expect(list).toHaveBeenCalled();
    });
  });

  const makeThreadListAdapter = (): RemoteThreadListAdapter => ({
    list: vi.fn(async () => ({
      threads: [
        {
          status: "regular" as const,
          remoteId: "lg-thread-1",
          externalId: "lg-thread-1",
          title: "Existing LangGraph thread",
        },
      ],
    })),
    initialize: vi.fn(async () => ({
      remoteId: "lg-thread-1",
      externalId: "lg-thread-1",
    })),
    rename: vi.fn(async () => {}),
    archive: vi.fn(async () => {}),
    unarchive: vi.fn(async () => {}),
    delete: vi.fn(async () => {}),
    generateTitle: vi.fn(async () => new ReadableStream()),
    fetch: vi.fn(async () => ({
      status: "regular" as const,
      remoteId: "lg-thread-1",
      externalId: "lg-thread-1",
    })),
  });

  it("should set thread.isLoading to true while load is pending and false after it resolves", async () => {
    const pending = deferred<LoadResult>();
    const load = vi.fn(() => pending.promise);

    const streamMock = vi
      .fn()
      .mockImplementation(() => mockStreamCallbackFactory([])());

    const { result: runtimeResult } = renderHook(() =>
      useLangGraphRuntime({
        stream: streamMock,
        load,
        unstable_threadListAdapter: makeThreadListAdapter(),
      }),
    );

    const wrapper = wrapperFactory(runtimeResult.current);
    const { result: isLoadingResult } = renderHook(
      () => useAuiState((s) => s.thread.isLoading),
      { wrapper },
    );

    await settleOutsideAct(() =>
      runtimeResult.current.threads.switchToThread("lg-thread-1"),
    );

    await waitFor(() =>
      expect(load).toHaveBeenCalledWith("lg-thread-1", {
        signal: expect.any(AbortSignal),
      }),
    );
    await waitFor(() => expect(isLoadingResult.current).toBe(true));

    await act(async () => {
      pending.resolve({ messages: [] });
    });

    await waitFor(() => expect(isLoadingResult.current).toBe(false));
  });

  it("resumes a valid call past malformed tool lists and null entries in loaded history", async () => {
    const load = vi.fn(async () => ({
      messages: [
        {
          id: "prior",
          type: "ai",
          content: "hello",
          tool_calls: {},
        } as unknown as LangChainMessage,
        { id: "human-1", type: "human" as const, content: "weather?" },
        {
          id: "ai-1",
          type: "ai" as const,
          content: "",
          tool_calls: [
            null,
            { id: "tc-1", name: "get_weather", args: { city: "sf" } },
          ],
        } as unknown as LangChainMessage,
      ],
    }));
    const streamMock = vi.fn(async function* (
      _messages: LangChainMessage[],
    ) {});

    const { result: runtimeResult } = renderHook(() =>
      useLangGraphRuntime({
        stream: streamMock,
        load,
        unstable_threadListAdapter: makeThreadListAdapter(),
      }),
    );
    const wrapper = wrapperFactory(runtimeResult.current);
    const { result: auiResult } = renderHook(() => useAui(), { wrapper });

    await settleOutsideAct(() =>
      runtimeResult.current.threads.switchToThread("lg-thread-1"),
    );
    await waitFor(() =>
      expect(
        auiResult.current.thread
          .getState()
          .messages.flatMap((m): readonly unknown[] => m.content),
      ).toContainEqual(
        expect.objectContaining({ type: "tool-call", toolCallId: "tc-1" }),
      ),
    );

    expect(textsOf(runtimeResult.current)).toContain("hello");

    act(() => {
      runtimeResult.current.thread
        .getMessageById("ai-1")
        .getMessagePartByToolCallId("tc-1")
        .addToolResult({ temperature: 72 });
    });

    await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(1));
    expect(streamMock.mock.calls[0]?.[0]).toMatchObject([
      {
        type: "tool",
        tool_call_id: "tc-1",
        content: JSON.stringify({ temperature: 72 }),
      },
    ]);
  });

  it("keeps the streamed version when the load returns the same message id", async () => {
    const pendingLoad = deferred<LoadResult>();
    const load = vi.fn(() => pendingLoad.promise);
    const streamMock = vi.fn(async function* () {
      yield {
        event: "messages/partial",
        data: [{ id: "shared", type: "ai" as const, content: "fresh" }],
      };
    });

    const { result: runtimeResult } = renderHook(() =>
      useLangGraphRuntime({
        stream: streamMock as never,
        load,
        unstable_threadListAdapter: makeThreadListAdapter(),
      }),
    );
    const wrapper = wrapperFactory(runtimeResult.current);
    renderHook(() => useAuiState((s) => s.thread.isLoading), { wrapper });

    await settleOutsideAct(() =>
      runtimeResult.current.threads.switchToThread("lg-thread-1"),
    );
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));

    await act(async () => {
      runtimeResult.current.thread.append("go");
      await new Promise((resolve) => setTimeout(resolve, 20));
    });

    // the snapshot predates the run, so its copy of `shared` is the stale one
    await act(async () => {
      pendingLoad.resolve({
        messages: [{ id: "shared", type: "ai" as const, content: "stale" }],
      });
      await new Promise((resolve) => setTimeout(resolve, 20));
    });

    const texts = runtimeResult.current.thread.getState().messages.map((m) =>
      m.content
        .filter((p) => p.type === "text")
        .map((p) => (p as { text: string }).text)
        .join(""),
    );
    expect(texts).toEqual(["go", "fresh"]);
  });

  it("keeps an interrupt the racing run raised when the load carries none", async () => {
    const pendingLoad = deferred<LoadResult>();
    const load = vi.fn(() => pendingLoad.promise);
    const streamMock = vi.fn(async function* () {
      yield {
        event: "updates",
        data: { __interrupt__: [{ value: "approval-needed" }] },
      };
    });

    const { result: runtimeResult } = renderHook(() =>
      useLangGraphRuntime({
        stream: streamMock as never,
        load,
        unstable_threadListAdapter: makeThreadListAdapter(),
      }),
    );
    const wrapper = wrapperFactory(runtimeResult.current);
    renderHook(() => useAuiState((s) => s.thread.isLoading), { wrapper });

    await settleOutsideAct(() =>
      runtimeResult.current.threads.switchToThread("lg-thread-1"),
    );
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));

    await act(async () => {
      runtimeResult.current.thread.append("go");
      await new Promise((resolve) => setTimeout(resolve, 20));
    });

    await act(async () => {
      pendingLoad.resolve({ messages: [] });
      await new Promise((resolve) => setTimeout(resolve, 20));
    });

    const extras = runtimeResult.current.thread.getState().extras as {
      interrupt?: unknown;
    };
    expect(extras.interrupt).toEqual({ value: "approval-needed" });
  });

  it("preserves a send that starts while the initial load is pending", async () => {
    const pending = deferred<LoadResult>();
    const streamGate = deferred<void>();
    const load = vi.fn(() => pending.promise);
    const streamMock = vi.fn(async function* () {
      await streamGate.promise;
      yield {
        event: "messages/complete" as const,
        data: [{ id: "reply-1", type: "ai" as const, content: "reply" }],
      };
    });

    const { result: runtimeResult } = renderHook(() =>
      useLangGraphRuntime({
        stream: streamMock,
        load,
        unstable_threadListAdapter: makeThreadListAdapter(),
      }),
    );
    const wrapper = wrapperFactory(runtimeResult.current);
    const { result: auiResult } = renderHook(() => useAui(), { wrapper });

    await settleOutsideAct(() =>
      runtimeResult.current.threads.switchToThread("lg-thread-1"),
    );
    await waitFor(() => expect(load).toHaveBeenCalled());

    await act(async () => {
      auiResult.current.composer.setText("sent during load");
      auiResult.current.composer.send();
    });
    await waitFor(() =>
      expect(
        auiResult.current.thread
          .getState()
          .messages.flatMap((message) =>
            message.parts.flatMap((part) =>
              part.type === "text" ? [part.text] : [],
            ),
          ),
      ).toContain("sent during load"),
    );

    await act(async () => {
      pending.resolve({
        messages: [{ id: "history-1", type: "human", content: "history" }],
      });
    });
    await waitFor(() =>
      expect(auiResult.current.thread.getState().isLoading).toBe(false),
    );

    await act(async () => {
      streamGate.resolve();
    });
    await waitFor(() =>
      expect(auiResult.current.thread.getState().isRunning).toBe(false),
    );

    expect(
      auiResult.current.thread
        .getState()
        .messages.flatMap((message) =>
          message.parts.flatMap((part) =>
            part.type === "text" ? [part.text] : [],
          ),
        ),
    ).toEqual(["history", "sent during load", "reply"]);
  });

  it("reports loading on the first frame of a controlled thread", async () => {
    const pending = deferred<LoadResult>();
    const load = vi.fn(() => pending.promise);
    const streamMock = vi
      .fn()
      .mockImplementation(() => mockStreamCallbackFactory([])());
    const adapter = makeThreadListAdapter();
    const frames: Array<{ threadId: string; isLoading: boolean }> = [];

    const LoadingProbe = () => {
      const threadId = useAuiState((s) => s.threads.mainThreadId);
      const isLoading = useAuiState((s) => s.thread.isLoading);
      frames.push({ threadId, isLoading });
      return null;
    };

    const TestRuntime = () => {
      const runtime = useLangGraphRuntime({
        stream: streamMock,
        load,
        unstable_threadListAdapter: adapter,
        threadId: "lg-thread-1",
      });

      return (
        <AssistantRuntimeProvider runtime={runtime}>
          <LoadingProbe />
        </AssistantRuntimeProvider>
      );
    };

    const { unmount } = render(<TestRuntime />);

    await waitFor(() =>
      expect(load).toHaveBeenCalledWith("lg-thread-1", {
        signal: expect.any(AbortSignal),
      }),
    );

    const firstThreadFrame = frames.find(
      ({ threadId }) => threadId === "lg-thread-1",
    );
    expect(firstThreadFrame?.isLoading).toBe(true);

    unmount();
  });

  it("should reset thread.isLoading to false and surface the error when load rejects", async () => {
    const consoleWarnSpy = vi
      .spyOn(console, "warn")
      .mockImplementation(() => {});
    const loadError = new Error("failed to load thread");
    const load = vi.fn(() => Promise.reject<LoadResult>(loadError));

    const streamMock = vi
      .fn()
      .mockImplementation(() => mockStreamCallbackFactory([])());

    const { result: runtimeResult } = renderHook(() =>
      useLangGraphRuntime({
        stream: streamMock,
        load,
        unstable_threadListAdapter: makeThreadListAdapter(),
      }),
    );

    const wrapper = wrapperFactory(runtimeResult.current);
    const { result: isLoadingResult } = renderHook(
      () => useAuiState((s) => s.thread.isLoading),
      { wrapper },
    );

    await settleOutsideAct(() =>
      runtimeResult.current.threads.switchToThread("lg-thread-1"),
    );

    await waitFor(() =>
      expect(load).toHaveBeenCalledWith("lg-thread-1", {
        signal: expect.any(AbortSignal),
      }),
    );
    await waitFor(() => expect(isLoadingResult.current).toBe(false));

    expect(consoleWarnSpy).toHaveBeenCalledWith(
      "useLangGraphRuntime: load handler rejected",
      loadError,
    );
    consoleWarnSpy.mockRestore();
  });

  it("keeps a turn appended between loads at the bottom of the thread", async () => {
    const loadResults: LoadResult[] = [
      {
        messages: [
          { id: "m1", type: "human" as const, content: "one" },
          { id: "m2", type: "ai" as const, content: "two" },
        ],
      },
      {
        messages: [
          { id: "m1", type: "human" as const, content: "one" },
          { id: "m2", type: "ai" as const, content: "two" },
          // appended by another client while this thread sat idle
          { id: "m3", type: "human" as const, content: "three" },
        ],
      },
    ];
    const load = vi.fn(async () => loadResults[load.mock.calls.length - 1]!);
    const streamMock = vi
      .fn()
      .mockImplementation(() => mockStreamCallbackFactory([])());

    const { result: runtimeResult } = renderHook(() =>
      useLangGraphRuntime({
        stream: streamMock,
        load,
        unstable_threadListAdapter: makeThreadListAdapter(),
      }),
    );

    const wrapper = wrapperFactory(runtimeResult.current);
    const { result: auiResult } = renderHook(() => useAui(), { wrapper });

    await settleOutsideAct(() =>
      runtimeResult.current.threads.switchToThread("lg-thread-1"),
    );
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(auiResult.current.thread.getState().isLoading).toBe(false),
    );

    await act(async () => {
      await runtimeResult.current.threads.reloadMainThread();
    });
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2));

    const texts = auiResult.current.thread
      .getState()
      .messages.flatMap((message) =>
        message.parts.flatMap((part) =>
          part.type === "text" ? [part.text] : [],
        ),
      );
    expect(texts).toEqual(["one", "two", "three"]);
  });

  it("reloadMainThread re-runs load in place: composer draft survives, no loading flash, interrupts refreshed", async () => {
    const loadResults: LoadResult[] = [
      { messages: [] },
      {
        messages: [],
        interrupts: [{ value: "approval-needed" } as LangGraphInterruptState],
      },
    ];
    const load = vi.fn(async () => loadResults[load.mock.calls.length - 1]!);

    const streamMock = vi
      .fn()
      .mockImplementation(() => mockStreamCallbackFactory([])());

    const { result: runtimeResult } = renderHook(() =>
      useLangGraphRuntime({
        stream: streamMock,
        load,
        unstable_threadListAdapter: makeThreadListAdapter(),
      }),
    );

    const wrapper = wrapperFactory(runtimeResult.current);
    const { result: isLoadingResult } = renderHook(
      () => useAuiState((s) => s.thread.isLoading),
      { wrapper },
    );

    await settleOutsideAct(() =>
      runtimeResult.current.threads.switchToThread("lg-thread-1"),
    );
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(isLoadingResult.current).toBe(false));

    // a remount would destroy the runtime and this draft with it
    act(() => {
      runtimeResult.current.thread.composer.setText("half-typed draft");
    });

    const loadingFrames: boolean[] = [];
    const unsubscribe = runtimeResult.current.thread.subscribe(() => {
      loadingFrames.push(runtimeResult.current.thread.getState().isLoading);
    });

    await act(async () => {
      await runtimeResult.current.threads.reloadMainThread();
    });
    unsubscribe();

    expect(load).toHaveBeenCalledTimes(2);
    expect(runtimeResult.current.thread.composer.getState().text).toBe(
      "half-typed draft",
    );
    // existing messages stay rendered while fresh state is fetched
    expect(loadingFrames.every((v) => v === false)).toBe(true);
    // fresh interrupts from the second load are surfaced
    await waitFor(() => {
      const extras = runtimeResult.current.thread.getState().extras as {
        interrupt?: unknown;
      };
      expect(extras.interrupt).toEqual({ value: "approval-needed" });
    });
  });

  it("reloadMainThread leaves a run alone when the app opted out of cancellation", async () => {
    const load = vi
      .fn<() => Promise<LoadResult>>()
      .mockImplementationOnce(async () => ({ messages: [] }))
      .mockImplementationOnce(async () => ({ messages: [] }));

    const firstChunkSent = deferred<void>();
    let streamAborted = false;
    const streamMock = vi.fn(
      (_messages: unknown, { abortSignal }: { abortSignal: AbortSignal }) =>
        (async function* () {
          abortSignal.addEventListener("abort", () => {
            streamAborted = true;
          });
          yield {
            event: "messages/complete",
            data: [{ type: "ai" as const, id: "run-1", content: "chunk one" }],
          };
          firstChunkSent.resolve();
          await new Promise((resolve) => setTimeout(resolve, 50));
        })(),
    );

    const { result: runtimeResult } = renderHook(() =>
      useLangGraphRuntime({
        stream: streamMock as never,
        load,
        unstable_threadListAdapter: makeThreadListAdapter(),
      }),
    );
    const wrapper = wrapperFactory(runtimeResult.current);
    renderHook(() => useAuiState((s) => s.thread.isLoading), { wrapper });

    await settleOutsideAct(() =>
      runtimeResult.current.threads.switchToThread("lg-thread-1"),
    );
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));

    await act(async () => {
      runtimeResult.current.thread.append("start a run");
      await firstChunkSent.promise;
    });

    await act(async () => {
      await runtimeResult.current.threads.reloadMainThread();
    });

    expect(streamAborted).toBe(false);
    // the refetch still happened, it just did not take the run down with it
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("reloadMainThread leaves an in-flight run alone and still keeps the refetch", async () => {
    const load = vi
      .fn<() => Promise<LoadResult>>()
      .mockImplementationOnce(async () => ({ messages: [] }))
      .mockImplementationOnce(async () => ({
        messages: [
          { type: "ai" as const, id: "server-1", content: "refetched" },
        ],
      }));

    // a stream gated between two chunks so the reload lands mid-run
    const firstChunkSent = deferred<void>();
    const releaseSecondChunk = deferred<void>();
    let streamAborted = false;
    const streamMock = vi.fn(
      (_messages: unknown, { abortSignal }: { abortSignal: AbortSignal }) =>
        (async function* () {
          abortSignal.addEventListener("abort", () => {
            streamAborted = true;
          });
          yield {
            event: "messages/complete",
            data: [{ type: "ai" as const, id: "run-1", content: "chunk one" }],
          };
          firstChunkSent.resolve();
          await releaseSecondChunk.promise;
          if (abortSignal.aborted) return;
          yield {
            event: "messages/complete",
            data: [{ type: "ai" as const, id: "run-2", content: "chunk two" }],
          };
        })(),
    );

    const { result: runtimeResult } = renderHook(() =>
      useLangGraphRuntime({
        stream: streamMock as never,
        load,
        unstable_threadListAdapter: makeThreadListAdapter(),
        unstable_allowCancellation: true,
      }),
    );

    const wrapper = wrapperFactory(runtimeResult.current);
    renderHook(() => useAuiState((s) => s.thread.isLoading), { wrapper });

    await settleOutsideAct(() =>
      runtimeResult.current.threads.switchToThread("lg-thread-1"),
    );
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));

    // start a run and let it stream its first chunk
    await act(async () => {
      runtimeResult.current.thread.append("start a run");
      await firstChunkSent.promise;
    });

    await act(async () => {
      await runtimeResult.current.threads.reloadMainThread();
    });
    // the run is not the refetch's business, and the merge does not need it
    // stopped to keep what the refetch brought back
    expect(streamAborted).toBe(false);

    // release the gated run; both its chunk and the refetch survive
    await act(async () => {
      releaseSecondChunk.resolve();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    const messageTexts = textsOf(runtimeResult.current).join(" | ");
    expect(messageTexts).toContain("refetched");
    expect(messageTexts).toContain("chunk two");
  });

  it("reloadMainThread keeps state staged via setState for the next send", async () => {
    const load = vi
      .fn<() => Promise<LoadResult>>()
      .mockImplementation(async () => ({ messages: [] }));

    const sentConfigs: unknown[] = [];
    const streamMock = vi.fn((_messages: unknown, config: unknown) => {
      sentConfigs.push(config);
      return mockStreamCallbackFactory([])();
    });

    const { result: runtimeResult } = renderHook(() =>
      useLangGraphRuntime({
        stream: streamMock as never,
        load,
        unstable_threadListAdapter: makeThreadListAdapter(),
      }),
    );

    const wrapper = wrapperFactory(runtimeResult.current);
    renderHook(() => useAuiState((s) => s.thread.isLoading), { wrapper });

    await settleOutsideAct(() =>
      runtimeResult.current.threads.switchToThread("lg-thread-1"),
    );
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));

    // stage state for the next send
    act(() => {
      (
        runtimeResult.current.thread.getState().extras as {
          setState: (next: Record<string, unknown>) => void;
        }
      ).setState({ staged_for_next_send: true });
    });

    // a background-poll reload must not discard it
    await act(async () => {
      await runtimeResult.current.threads.reloadMainThread();
    });

    await act(async () => {
      runtimeResult.current.thread.append("next send");
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    await waitFor(() => expect(sentConfigs.length).toBeGreaterThan(0));
    expect(sentConfigs[0]).toMatchObject({
      state: { staged_for_next_send: true },
    });
  });

  it("a refetch survives a stream that ignores its abortSignal, without stopping it", async () => {
    const load = vi
      .fn<() => Promise<LoadResult>>()
      .mockImplementationOnce(async () => ({ messages: [] }))
      .mockImplementationOnce(async () => ({
        messages: [
          { type: "ai" as const, id: "server-1", content: "refetched" },
        ],
      }));

    // deliberately never checks abortSignal: the refetch has to hold without
    // the stream cooperating, and without being cancelled
    const firstChunkSent = deferred<void>();
    const releaseSecondChunk = deferred<void>();
    const streamMock = vi.fn(() =>
      (async function* () {
        yield {
          event: "messages/complete",
          data: [{ type: "ai" as const, id: "run-1", content: "chunk one" }],
        };
        firstChunkSent.resolve();
        await releaseSecondChunk.promise;
        yield {
          event: "messages/complete",
          data: [{ type: "ai" as const, id: "run-2", content: "chunk two" }],
        };
      })(),
    );

    const { result: runtimeResult } = renderHook(() =>
      useLangGraphRuntime({
        stream: streamMock as never,
        load,
        unstable_threadListAdapter: makeThreadListAdapter(),
        unstable_allowCancellation: true,
      }),
    );

    const wrapper = wrapperFactory(runtimeResult.current);
    renderHook(() => useAuiState((s) => s.thread.isLoading), { wrapper });

    await settleOutsideAct(() =>
      runtimeResult.current.threads.switchToThread("lg-thread-1"),
    );
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));

    await act(async () => {
      runtimeResult.current.thread.append("start a run");
      await firstChunkSent.promise;
    });

    await act(async () => {
      await runtimeResult.current.threads.reloadMainThread();
    });

    await act(async () => {
      releaseSecondChunk.resolve();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    // consecutive assistant messages render as one, so assert on the text
    const messageTexts = textsOf(runtimeResult.current).join(" | ");
    // the load boundary keeps the refetch without stopping the run, so the
    // chunk that arrives after it is kept too rather than discarded
    expect(messageTexts).toContain("refetched");
    expect(messageTexts).toContain("chunk two");
  });

  it("unmount aborts a reload that is still in flight", async () => {
    const reloadPending = deferred<LoadResult>();
    const load = vi
      .fn<() => Promise<LoadResult>>()
      .mockImplementationOnce(async () => ({ messages: [] }))
      .mockImplementationOnce(() => reloadPending.promise);

    const streamMock = vi
      .fn()
      .mockImplementation(() => mockStreamCallbackFactory([])());

    const { result: runtimeResult } = renderHook(() =>
      useLangGraphRuntime({
        stream: streamMock,
        load,
        unstable_threadListAdapter: makeThreadListAdapter(),
      }),
    );

    // the load effect lives in the binder inside the provider tree, so the
    // provider tree is what must unmount (same shape as the initial-load test)
    const wrapper = wrapperFactory(runtimeResult.current);
    const { unmount } = renderHook(
      () => useAuiState((s) => s.thread.isLoading),
      { wrapper },
    );

    await settleOutsideAct(() =>
      runtimeResult.current.threads.switchToThread("lg-thread-1"),
    );
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));

    act(() => {
      runtimeResult.current.threads.reloadMainThread().catch(() => {});
    });
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
    const reloadSignal = (
      load.mock.calls[1] as unknown as [string, { signal: AbortSignal }]
    )[1].signal;
    expect(reloadSignal.aborted).toBe(false);

    unmount();
    await act(async () => {});

    expect(reloadSignal.aborted).toBe(true);
    reloadPending.resolve({ messages: [] });
  });

  it("reloadMainThread rejects when the reload's load fails, while an initial load only warns", async () => {
    const loadError = new Error("refetch failed");
    const load = vi
      .fn<() => Promise<LoadResult>>()
      .mockImplementationOnce(async () => ({ messages: [] }))
      .mockImplementationOnce(() => Promise.reject(loadError));

    const streamMock = vi
      .fn()
      .mockImplementation(() => mockStreamCallbackFactory([])());

    const { result: runtimeResult } = renderHook(() =>
      useLangGraphRuntime({
        stream: streamMock,
        load,
        unstable_threadListAdapter: makeThreadListAdapter(),
      }),
    );

    const wrapper = wrapperFactory(runtimeResult.current);
    renderHook(() => useAuiState((s) => s.thread.isLoading), { wrapper });

    await settleOutsideAct(() =>
      runtimeResult.current.threads.switchToThread("lg-thread-1"),
    );
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));

    await act(async () => {
      await expect(
        runtimeResult.current.threads.reloadMainThread(),
      ).rejects.toThrow("refetch failed");
    });
  });

  it("keeps the thread rendering when a values snapshot's UI state holds invalid entries", async () => {
    const chart = {
      type: "ui",
      id: "ui-1",
      name: "chart",
      props: { points: [1, 2, 3] },
      metadata: { message_id: "ai-1" },
    };
    const streamMock = vi.fn().mockImplementation(() =>
      mockStreamCallbackFactory([
        metadataEvent,
        {
          event: "values",
          data: {
            messages: [
              { id: "human-1", type: "human", content: "Show a chart" },
              { id: "ai-1", type: "ai", content: "Here's a chart" },
            ],
            ui: [null, [], {}, { type: "remove-ui", id: "ui-1" }, chart],
          },
        },
      ])(),
    );

    const { result: runtimeResult } = renderHook(() =>
      useLangGraphRuntime({ stream: streamMock }),
    );
    const wrapper = wrapperFactory(runtimeResult.current);
    const { result: uiMessages } = renderHook(() => useLangGraphUIMessages(), {
      wrapper,
    });
    const { result: aui } = renderHook(() => useAui(), { wrapper });

    await act(async () => {
      aui.current.composer.setText("Show a chart");
      await aui.current.composer.send();
    });

    await waitFor(() => {
      expect(textsOf(runtimeResult.current)).toEqual([
        "Show a chart",
        "Here's a chart",
      ]);
      expect(uiMessages.current).toEqual([chart]);
    });
  });

  it("reloadMainThread preserves LangGraph graph state (values), and touches nothing when the reload rejects", async () => {
    const load = vi
      .fn<() => Promise<LoadResult>>()
      .mockImplementationOnce(async () => ({ messages: [] }))
      .mockImplementationOnce(async () => ({ messages: [] }))
      .mockImplementationOnce(() => Promise.reject(new Error("boom")));

    const streamMock = vi
      .fn()
      .mockImplementation(() =>
        mockStreamCallbackFactory([
          { event: "values", data: { my_graph_field: "established" } },
        ])(),
      );

    const { result: runtimeResult } = renderHook(() =>
      useLangGraphRuntime({
        stream: streamMock,
        load,
        unstable_threadListAdapter: makeThreadListAdapter(),
      }),
    );

    const wrapper = wrapperFactory(runtimeResult.current);
    renderHook(() => useAuiState((s) => s.thread.isLoading), { wrapper });

    await settleOutsideAct(() =>
      runtimeResult.current.threads.switchToThread("lg-thread-1"),
    );
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));

    // establish graph state via a run's values event
    await act(async () => {
      runtimeResult.current.thread.append("run once");
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    const stateOf = () =>
      (
        runtimeResult.current.thread.getState().extras as {
          state?: Record<string, unknown>;
        }
      ).state;
    await waitFor(() =>
      expect(stateOf()).toEqual({ my_graph_field: "established" }),
    );

    await act(async () => {
      await runtimeResult.current.threads.reloadMainThread();
    });
    expect(stateOf()).toEqual({ my_graph_field: "established" });

    await act(async () => {
      await expect(
        runtimeResult.current.threads.reloadMainThread(),
      ).rejects.toThrow("boom");
    });
    expect(stateOf()).toEqual({ my_graph_field: "established" });
  });

  it("a newer reload aborts the in-flight one so stale results never land", async () => {
    const second = deferred<LoadResult>();
    const third = deferred<LoadResult>();
    const load = vi
      .fn<
        (
          id: string,
          opts?: { signal: AbortSignal } | undefined,
        ) => Promise<LoadResult>
      >()
      .mockImplementationOnce(async () => ({ messages: [] }))
      .mockImplementationOnce(() => second.promise)
      .mockImplementationOnce(() => third.promise);

    const streamMock = vi
      .fn()
      .mockImplementation(() => mockStreamCallbackFactory([])());

    const { result: runtimeResult } = renderHook(() =>
      useLangGraphRuntime({
        stream: streamMock,
        load,
        unstable_threadListAdapter: makeThreadListAdapter(),
      }),
    );

    const wrapper = wrapperFactory(runtimeResult.current);
    renderHook(() => useAuiState((s) => s.thread.isLoading), { wrapper });

    await settleOutsideAct(() =>
      runtimeResult.current.threads.switchToThread("lg-thread-1"),
    );
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));

    let firstReload!: Promise<void>;
    let secondReload!: Promise<void>;
    act(() => {
      firstReload = runtimeResult.current.threads.reloadMainThread();
    });
    await waitFor(() => expect(load).toHaveBeenCalledTimes(2));
    const firstSignal = load.mock.calls[1]![1]!.signal;

    act(() => {
      secondReload = runtimeResult.current.threads.reloadMainThread();
    });
    await waitFor(() => expect(load).toHaveBeenCalledTimes(3));

    expect(firstSignal.aborted).toBe(true);
    expect(load.mock.calls[2]![1]!.signal.aborted).toBe(false);

    // the stale result resolving must not clobber the newer load's outcome
    await act(async () => {
      second.resolve({
        messages: [],
        interrupts: [{ value: "stale" } as LangGraphInterruptState],
      });
      third.resolve({
        messages: [],
        interrupts: [{ value: "fresh" } as LangGraphInterruptState],
      });
      await Promise.all([firstReload, secondReload]);
    });

    const extras = runtimeResult.current.thread.getState().extras as {
      interrupt?: unknown;
    };
    expect(extras.interrupt).toEqual({ value: "fresh" });
  });

  it("reloadMainThread defers to an initial load that is still in flight", async () => {
    const pending = deferred<LoadResult>();
    const load = vi.fn(() => pending.promise);

    const streamMock = vi
      .fn()
      .mockImplementation(() => mockStreamCallbackFactory([])());

    const { result: runtimeResult } = renderHook(() =>
      useLangGraphRuntime({
        stream: streamMock,
        load,
        unstable_threadListAdapter: makeThreadListAdapter(),
      }),
    );
    const wrapper = wrapperFactory(runtimeResult.current);
    renderHook(() => useAuiState((s) => s.thread.isLoading), { wrapper });

    await settleOutsideAct(() =>
      runtimeResult.current.threads.switchToThread("lg-thread-1"),
    );
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));

    // the initial load is already fetching what a refetch would ask for, and
    // the refetch settles with it rather than resolving ahead of it
    let refetch!: Promise<void>;
    act(() => {
      refetch = runtimeResult.current.threads.reloadMainThread();
    });
    let refetchSettled = false;
    void refetch.then(() => {
      refetchSettled = true;
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
    expect(load).toHaveBeenCalledTimes(1);
    expect(refetchSettled).toBe(false);

    await act(async () => {
      pending.resolve({
        messages: [
          { type: "ai" as const, id: "server-1", content: "persisted" },
        ],
      });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    await act(async () => {
      await refetch;
    });
    expect(refetchSettled).toBe(true);
    expect(runtimeResult.current.thread.getState().isLoading).toBe(false);
    expect(textsOf(runtimeResult.current)).toContain("persisted");
  });

  it("a send while the initial load is pending leaves the history and loading flag intact", async () => {
    const pending = deferred<LoadResult>();
    const load = vi.fn(() => pending.promise);

    const streamMock = vi
      .fn()
      .mockImplementation(() => mockStreamCallbackFactory([])());

    const { result: runtimeResult } = renderHook(() =>
      useLangGraphRuntime({
        stream: streamMock,
        load,
        unstable_threadListAdapter: makeThreadListAdapter(),
      }),
    );

    const wrapper = wrapperFactory(runtimeResult.current);
    renderHook(() => useAuiState((s) => s.thread.isLoading), { wrapper });

    await settleOutsideAct(() =>
      runtimeResult.current.threads.switchToThread("lg-thread-1"),
    );
    await waitFor(() => expect(load).toHaveBeenCalledTimes(1));
    expect(runtimeResult.current.thread.getState().isLoading).toBe(true);

    // the composer is live during a load, so this is reachable from the UI
    await act(async () => {
      void runtimeResult.current.thread.append("hello");
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    await act(async () => {
      pending.resolve({
        messages: [
          { type: "ai" as const, id: "server-1", content: "persisted" },
        ],
      });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    // aborting the initial load here would strand both of these
    expect(runtimeResult.current.thread.getState().isLoading).toBe(false);
    expect(textsOf(runtimeResult.current)).toContain("persisted");
  });

  it("should abort the pending load when the runtime unmounts", async () => {
    const pending = deferred<LoadResult>();
    const load = vi.fn(() => pending.promise);

    const streamMock = vi
      .fn()
      .mockImplementation(() => mockStreamCallbackFactory([])());

    const { result: runtimeResult } = renderHook(() =>
      useLangGraphRuntime({
        stream: streamMock,
        load,
        unstable_threadListAdapter: makeThreadListAdapter(),
      }),
    );

    const wrapper = wrapperFactory(runtimeResult.current);
    const { unmount } = renderHook(
      () => useAuiState((s) => s.thread.isLoading),
      { wrapper },
    );

    await settleOutsideAct(() =>
      runtimeResult.current.threads.switchToThread("lg-thread-1"),
    );

    await waitFor(() =>
      expect(load).toHaveBeenCalledWith("lg-thread-1", {
        signal: expect.any(AbortSignal),
      }),
    );
    const signal = (
      load.mock.calls[0] as unknown as [string, { signal: AbortSignal }]
    )?.[1]?.signal;
    expect(signal?.aborted).toBe(false);

    unmount();
    await act(async () => {});

    expect(signal?.aborted).toBe(true);
  });

  it("forwards onThreadIdChange so the settled remote thread id reaches the consumer", async () => {
    const onThreadIdChange = vi.fn();
    const streamMock = vi
      .fn()
      .mockImplementation(() => mockStreamCallbackFactory([])());

    const { result: runtimeResult } = renderHook(() =>
      useLangGraphRuntime({
        stream: streamMock,
        unstable_threadListAdapter: makeThreadListAdapter(),
        onThreadIdChange,
      }),
    );

    const wrapper = wrapperFactory(runtimeResult.current);
    renderHook(() => useAuiState((s) => s.threads.mainThreadId), { wrapper });

    await settleOutsideAct(() =>
      runtimeResult.current.threads.switchToThread("lg-thread-1"),
    );

    await waitFor(() =>
      expect(onThreadIdChange).toHaveBeenLastCalledWith("lg-thread-1"),
    );
  });

  it("forwards threadId so the runtime switches to the specified thread", async () => {
    const fetch = vi.fn(async (threadId: string) => ({
      status: "regular" as const,
      remoteId: threadId,
      externalId: threadId,
    }));
    // Empty list so switching has to fetch the routed thread instead of finding
    // it already loaded.
    const adapter: RemoteThreadListAdapter = {
      ...makeThreadListAdapter(),
      list: vi.fn(async () => ({ threads: [] })),
      fetch,
    };
    const streamMock = vi
      .fn()
      .mockImplementation(() => mockStreamCallbackFactory([])());

    renderHook(() =>
      useLangGraphRuntime({
        stream: streamMock,
        unstable_threadListAdapter: adapter,
        threadId: "lg-thread-1",
      }),
    );

    await waitFor(() => expect(fetch).toHaveBeenCalledWith("lg-thread-1"));
  });

  it("invokes user-provided create when stream calls initialize without cloud", async () => {
    const userCreate = vi.fn(async () => ({ externalId: "lg-thread-xyz" }));

    let initResult:
      | { remoteId: string; externalId: string | undefined }
      | undefined;
    const streamMock = vi.fn().mockImplementation(async function* (
      _messages: LangChainMessage[],
      config: {
        initialize: () => Promise<{
          remoteId: string;
          externalId: string | undefined;
        }>;
      },
    ) {
      initResult = await config.initialize();
    });

    const { result: runtimeResult } = renderHook(() =>
      useLangGraphRuntime({
        stream: streamMock,
        create: userCreate,
      }),
    );

    const wrapper = wrapperFactory(runtimeResult.current);
    const {
      result: { current: sendResult },
    } = renderHook(() => useLangGraphSend(), { wrapper });

    await new Promise((resolve) => setTimeout(resolve, 0));
    await new Promise((resolve) => setTimeout(resolve, 0));

    act(() => {
      sendResult([{ type: "human", content: "Hello, world!" }], {});
    });

    await waitFor(() => {
      expect(streamMock).toHaveBeenCalled();
    });

    await waitFor(() => {
      expect(userCreate).toHaveBeenCalled();
    });

    expect(initResult?.externalId).toBe("lg-thread-xyz");
  });

  describe("unstable_enableMessageQueue", () => {
    it("queues a message sent while running and drains it once the run settles", async () => {
      const gate = deferred<void>();
      const streamMock = vi.fn(async function* (_messages: LangChainMessage[]) {
        // hold the first run open so the second send is queued
        if (streamMock.mock.calls.length === 1) {
          await gate.promise;
        }
      });

      const { result: runtimeResult } = renderHook(
        () =>
          useLangGraphRuntime({
            stream: streamMock,
            unstable_enableMessageQueue: true,
          }),
        {},
      );
      const wrapper = wrapperFactory(runtimeResult.current);
      const { result: auiResult } = renderHook(() => useAui(), { wrapper });

      const send = async (text: string) => {
        await act(async () => {
          auiResult.current.composer.setText(text);
          auiResult.current.composer.send();
        });
      };

      await send("first");
      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(1));
      await waitFor(() =>
        expect(auiResult.current.thread.getState().isRunning).toBe(true),
      );

      // sending while running queues instead of starting a second run
      await send("second");
      expect(streamMock).toHaveBeenCalledTimes(1);
      expect(
        auiResult.current
          .thread()
          .composer()
          .getState()
          .queue.map((q) => q.prompt),
      ).toEqual(["second"]);
      expect(auiResult.current.thread.getState().capabilities.queue).toBe(true);

      // settling the first run drains the queued message
      await act(async () => {
        gate.resolve();
      });
      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(2));
      expect(auiResult.current.thread.composer().getState().queue).toEqual([]);

      const secondRun = streamMock.mock.calls[1]?.[0];
      expect(secondRun).toMatchObject([{ type: "human", content: "second" }]);
    });

    it("drains two queued items in separate runs, not all at once", async () => {
      const releases: Array<() => void> = [];
      const streamMock = vi.fn(async function* (_messages: LangChainMessage[]) {
        await new Promise<void>((resolve) => {
          releases.push(resolve);
        });
      });

      const { result: runtimeResult } = renderHook(
        () =>
          useLangGraphRuntime({
            stream: streamMock,
            unstable_enableMessageQueue: true,
          }),
        {},
      );
      const wrapper = wrapperFactory(runtimeResult.current);
      const { result: auiResult } = renderHook(() => useAui(), { wrapper });

      const send = async (text: string) => {
        await act(async () => {
          auiResult.current.composer.setText(text);
          auiResult.current.composer.send();
          await new Promise((r) => setTimeout(r, 0));
        });
      };

      await send("first");
      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(1));

      // queue two while the first run is held open
      await send("a");
      await send("b");
      expect(
        auiResult.current
          .thread()
          .composer()
          .getState()
          .queue.map((q) => q.prompt),
      ).toEqual(["a", "b"]);

      // releasing only the first run flushes "a" (run #2); "b" stays queued
      await act(async () => {
        releases[0]!();
        await new Promise((r) => setTimeout(r, 0));
        await new Promise((r) => setTimeout(r, 0));
      });
      expect(streamMock).toHaveBeenCalledTimes(2);
      expect(
        auiResult.current
          .thread()
          .composer()
          .getState()
          .queue.map((q) => q.prompt),
      ).toEqual(["b"]);

      // releasing the second run flushes "b" (run #3)
      await act(async () => {
        releases[1]!();
        await new Promise((r) => setTimeout(r, 0));
        await new Promise((r) => setTimeout(r, 0));
      });
      expect(streamMock).toHaveBeenCalledTimes(3);
      expect(auiResult.current.thread.composer().getState().queue).toEqual([]);
    });

    it("handles a queued run rejection", async () => {
      const gate = deferred<void>();
      const streamMock = vi.fn(async function* (_messages: LangChainMessage[]) {
        if (streamMock.mock.calls.length === 1) {
          await gate.promise;
          return;
        }
        throw new Error("queued run failed");
      });
      const onUnhandledRejection = vi.fn();
      process.on("unhandledRejection", onUnhandledRejection);

      try {
        const { result: runtimeResult } = renderHook(
          () =>
            useLangGraphRuntime({
              stream: streamMock,
              unstable_enableMessageQueue: true,
            }),
          {},
        );
        const wrapper = wrapperFactory(runtimeResult.current);
        const { result: auiResult } = renderHook(() => useAui(), { wrapper });

        const send = async (text: string) => {
          await act(async () => {
            auiResult.current.composer.setText(text);
            auiResult.current.composer.send();
          });
        };

        await send("first");
        await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(1));
        await send("second");

        await act(async () => {
          gate.resolve();
        });
        await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(2));
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(onUnhandledRejection).not.toHaveBeenCalled();
      } finally {
        process.off("unhandledRejection", onUnhandledRejection);
      }
    });

    it("does not expose the queue capability when the flag is off", async () => {
      const streamMock = vi.fn(async function* () {});
      const { result: runtimeResult } = renderHook(
        () => useLangGraphRuntime({ stream: streamMock }),
        {},
      );
      const wrapper = wrapperFactory(runtimeResult.current);
      const { result: auiResult } = renderHook(() => useAui(), { wrapper });

      expect(auiResult.current.thread.getState().capabilities.queue).toBe(
        false,
      );
    });
  });

  describe("run serialization", () => {
    const toolCallEvent = {
      event: "messages/complete",
      data: [
        {
          id: "ai-1",
          type: "ai" as const,
          content: "",
          tool_calls: [
            { id: "tc-1", name: "get_weather", args: { city: "sf" } },
          ],
        },
      ],
    };

    const waitForToolCallPart = async (aui: ReturnType<typeof useAui>) => {
      await waitFor(() => {
        const parts = aui.thread
          .getState()
          .messages.flatMap((m): readonly unknown[] => m.content);
        expect(parts).toContainEqual(
          expect.objectContaining({ type: "tool-call", toolCallId: "tc-1" }),
        );
      });
    };

    const addToolResult = (runtime: AssistantRuntime, result: unknown) => {
      act(() => {
        runtime.thread
          .getMessageById("ai-1")
          .getMessagePartByToolCallId("tc-1")
          .addToolResult(result);
      });
    };

    const addToolResultById = (
      runtime: AssistantRuntime,
      toolCallId: string,
      result: unknown,
    ) => {
      const message = runtime.thread
        .getState()
        .messages.find((item) =>
          item.content.some(
            (part) =>
              part.type === "tool-call" && part.toolCallId === toolCallId,
          ),
        );
      if (!message) throw new Error(`missing ${toolCallId}`);
      act(() => {
        runtime.thread
          .getMessageById(message.id)
          .getMessagePartByToolCallId(toolCallId)
          .addToolResult(result);
      });
    };

    it("defers a tool-result resume until the in-flight run drains, without dropping isRunning", async () => {
      const gate = deferred<void>();
      const streamMock = vi.fn(async function* (_messages: LangChainMessage[]) {
        if (streamMock.mock.calls.length === 1) {
          yield toolCallEvent;
          await gate.promise;
        }
      });

      const { result: runtimeResult } = renderHook(() =>
        useLangGraphRuntime({ stream: streamMock }),
      );
      const wrapper = wrapperFactory(runtimeResult.current);
      const { result: auiResult } = renderHook(() => useAui(), { wrapper });
      const observedIsRunning: boolean[] = [];
      renderHook(
        () => {
          observedIsRunning.push(useAuiState((s) => s.thread.isRunning));
        },
        { wrapper },
      );

      await act(async () => {
        auiResult.current.composer.setText("what's the weather?");
        auiResult.current.composer.send();
      });
      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(1));
      await waitForToolCallPart(auiResult.current);

      addToolResult(runtimeResult.current, { temperature: 72 });

      // the resume waits for run #1 to drain instead of starting a second run
      await act(async () => {
        await new Promise((r) => setTimeout(r, 0));
      });
      expect(streamMock).toHaveBeenCalledTimes(1);
      expect(auiResult.current.thread.getState().isRunning).toBe(true);

      await act(async () => {
        gate.resolve();
      });
      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(2));
      expect(streamMock.mock.calls[1]?.[0]).toMatchObject([
        {
          type: "tool",
          tool_call_id: "tc-1",
          name: "get_weather",
          content: JSON.stringify({ temperature: 72 }),
          status: "success",
        },
      ]);

      await waitFor(() =>
        expect(auiResult.current.thread.getState().isRunning).toBe(false),
      );
      const transitions = observedIsRunning.filter(
        (value, i) => i === 0 || observedIsRunning[i - 1] !== value,
      );
      expect(transitions).toEqual([false, true, false]);
    });

    it("drops the queued resume when the runtime unmounts", async () => {
      const streamMock = vi.fn(async function* (
        _messages: LangChainMessage[],
        config: { abortSignal: AbortSignal },
      ) {
        if (streamMock.mock.calls.length === 1) {
          yield toolCallEvent;
          await new Promise<void>((resolve) => {
            config.abortSignal.addEventListener("abort", () => resolve(), {
              once: true,
            });
          });
        }
      });

      const { result: runtimeResult } = renderHook(() =>
        useLangGraphRuntime({ stream: streamMock }),
      );
      const wrapper = wrapperFactory(runtimeResult.current);
      const { result: auiResult, unmount } = renderHook(() => useAui(), {
        wrapper,
      });

      await act(async () => {
        auiResult.current.composer.setText("what's the weather?");
        auiResult.current.composer.send();
      });
      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(1));
      await waitForToolCallPart(auiResult.current);

      addToolResult(runtimeResult.current, { temperature: 72 });
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(streamMock).toHaveBeenCalledTimes(1);

      unmount();
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
      });
      expect(streamMock).toHaveBeenCalledTimes(1);
    });

    it("sends a tool result immediately when no run is in flight", async () => {
      const streamMock = vi.fn(async function* (_messages: LangChainMessage[]) {
        if (streamMock.mock.calls.length === 1) {
          yield toolCallEvent;
        }
      });

      const { result: runtimeResult } = renderHook(() =>
        useLangGraphRuntime({ stream: streamMock }),
      );
      const wrapper = wrapperFactory(runtimeResult.current);
      const { result: auiResult } = renderHook(() => useAui(), { wrapper });

      await act(async () => {
        auiResult.current.composer.setText("what's the weather?");
        auiResult.current.composer.send();
      });
      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(1));
      await waitForToolCallPart(auiResult.current);
      await waitFor(() =>
        expect(auiResult.current.thread.getState().isRunning).toBe(false),
      );

      addToolResult(runtimeResult.current, { temperature: 72 });

      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(2));
    });

    it("drops the queued resume when the run is cancelled", async () => {
      const gate = deferred<void>();
      const streamMock = vi.fn(async function* (
        _messages: LangChainMessage[],
        config: { abortSignal: AbortSignal },
      ) {
        if (streamMock.mock.calls.length === 1) {
          yield toolCallEvent;
          await Promise.race([
            gate.promise,
            new Promise<void>((resolve) => {
              config.abortSignal.addEventListener("abort", () => resolve(), {
                once: true,
              });
            }),
          ]);
        }
      });

      const { result: runtimeResult } = renderHook(() =>
        useLangGraphRuntime({
          stream: streamMock,
          unstable_allowCancellation: true,
        }),
      );
      const wrapper = wrapperFactory(runtimeResult.current);
      const { result: auiResult } = renderHook(() => useAui(), { wrapper });

      await act(async () => {
        auiResult.current.composer.setText("what's the weather?");
        auiResult.current.composer.send();
      });
      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(1));
      await waitForToolCallPart(auiResult.current);

      addToolResult(runtimeResult.current, { temperature: 72 });

      await act(async () => {
        runtimeResult.current.thread.cancelRun();
      });

      await waitFor(() =>
        expect(auiResult.current.thread.getState().isRunning).toBe(false),
      );
      await act(async () => {
        await new Promise((r) => setTimeout(r, 10));
      });
      expect(streamMock).toHaveBeenCalledTimes(1);
    });

    it("rejects a queued send when the run is cancelled", async () => {
      const streamMock = vi.fn(async function* (
        _messages: LangChainMessage[],
        config: { abortSignal: AbortSignal },
      ) {
        if (streamMock.mock.calls.length === 1) {
          await new Promise<void>((resolve) => {
            config.abortSignal.addEventListener("abort", () => resolve(), {
              once: true,
            });
          });
        }
      });

      const { result: runtimeResult } = renderHook(() =>
        useLangGraphRuntime({
          stream: streamMock,
          unstable_allowCancellation: true,
        }),
      );
      const wrapper = wrapperFactory(runtimeResult.current);
      const { result: sendResult } = renderHook(() => useLangGraphSend(), {
        wrapper,
      });

      await new Promise((resolve) => setTimeout(resolve, 0));
      await new Promise((resolve) => setTimeout(resolve, 0));

      let firstRun!: Promise<void>;
      await act(async () => {
        firstRun = sendResult.current(
          [{ type: "human", content: "first" }],
          {},
        );
      });
      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(1));

      let queuedRun!: Promise<void>;
      await act(async () => {
        queuedRun = sendResult.current(
          [{ type: "human", content: "queued" }],
          {},
        );
      });
      const queuedRunResult = queuedRun.then(
        () => undefined,
        (error) => error,
      );

      await act(async () => {
        runtimeResult.current.thread.cancelRun();
      });

      await expect(queuedRunResult).resolves.toEqual(
        expect.objectContaining({ message: "Queued run was dropped." }),
      );
      await firstRun;
      await waitFor(() =>
        expect(runtimeResult.current.thread.getState().isRunning).toBe(false),
      );
      expect(streamMock).toHaveBeenCalledTimes(1);
    });

    it("stops applying chunks after cancelRun even when the stream ignores its abortSignal", async () => {
      const gate = deferred<void>();
      const streamMock = vi.fn(async function* () {
        yield {
          event: "messages/partial",
          data: [
            { type: "ai" as const, id: "run-1", content: "before-cancel" },
          ],
        };
        await gate.promise;
        yield {
          event: "messages/partial",
          data: [{ type: "ai" as const, id: "run-2", content: "after-cancel" }],
        };
      });

      const { result: runtimeResult } = renderHook(() =>
        useLangGraphRuntime({
          stream: streamMock as never,
          unstable_allowCancellation: true,
        }),
      );
      const wrapper = wrapperFactory(runtimeResult.current);
      const { result: auiResult } = renderHook(() => useAui(), { wrapper });

      await act(async () => {
        auiResult.current.composer.setText("hello");
        auiResult.current.composer.send();
      });
      await waitFor(() =>
        expect(
          JSON.stringify(runtimeResult.current.thread.getState().messages),
        ).toContain("before-cancel"),
      );

      await act(async () => {
        runtimeResult.current.thread.cancelRun();
      });

      await act(async () => {
        gate.resolve();
        await new Promise((resolve) => setTimeout(resolve, 20));
      });

      expect(
        JSON.stringify(runtimeResult.current.thread.getState().messages),
      ).not.toContain("after-cancel");
    });

    it("cancelRun settles a run whose stream hangs instead of yielding", async () => {
      // never resolved: the stream ignores its abortSignal and parks on its own
      // work, so the consuming loop is left waiting on next()
      const hang = deferred<void>();
      const streamMock = vi.fn(async function* () {
        if (streamMock.mock.calls.length === 1) {
          yield {
            event: "messages/partial",
            data: [
              { type: "ai" as const, id: "run-1", content: "before-cancel" },
            ],
          };
          await hang.promise;
          return;
        }
        yield {
          event: "messages/partial",
          data: [{ type: "ai" as const, id: "run-2", content: "second-run" }],
        };
      });

      const { result: runtimeResult } = renderHook(() =>
        useLangGraphRuntime({
          stream: streamMock as never,
          unstable_allowCancellation: true,
        }),
      );
      const wrapper = wrapperFactory(runtimeResult.current);
      const { result: auiResult } = renderHook(() => useAui(), { wrapper });

      await act(async () => {
        auiResult.current.composer.setText("hello");
        auiResult.current.composer.send();
      });
      await waitFor(() =>
        expect(
          JSON.stringify(runtimeResult.current.thread.getState().messages),
        ).toContain("before-cancel"),
      );

      await act(async () => {
        runtimeResult.current.thread.cancelRun();
      });

      // the parked run must stop being the active run
      await waitFor(() =>
        expect(runtimeResult.current.thread.getState().isRunning).toBe(false),
      );

      // and the queue must accept work behind it
      await act(async () => {
        auiResult.current.composer.setText("second");
        auiResult.current.composer.send();
      });
      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(2));
      await waitFor(() =>
        expect(
          JSON.stringify(runtimeResult.current.thread.getState().messages),
        ).toContain("second-run"),
      );
      // the second run has to settle on its own, not inherit the parked state
      await waitFor(() =>
        expect(runtimeResult.current.thread.getState().isRunning).toBe(false),
      );
    });

    it("cancelRun settles a run whose stream hangs before yielding the iterable", async () => {
      // parks before handing the iterable over, one await earlier than the
      // loop, and ignores the signal just the same
      const hang = deferred<void>();
      const streamMock = vi.fn(async () => {
        if (streamMock.mock.calls.length === 1) {
          await hang.promise;
        }
        return (async function* () {
          yield {
            event: "messages/partial",
            data: [{ type: "ai" as const, id: "run-2", content: "second-run" }],
          };
        })();
      });

      const { result: runtimeResult } = renderHook(() =>
        useLangGraphRuntime({
          stream: streamMock as never,
          unstable_allowCancellation: true,
        }),
      );
      const wrapper = wrapperFactory(runtimeResult.current);
      const { result: auiResult } = renderHook(() => useAui(), { wrapper });

      await act(async () => {
        auiResult.current.composer.setText("hello");
        auiResult.current.composer.send();
      });
      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(1));

      await act(async () => {
        runtimeResult.current.thread.cancelRun();
      });

      await waitFor(() =>
        expect(runtimeResult.current.thread.getState().isRunning).toBe(false),
      );

      await act(async () => {
        auiResult.current.composer.setText("second");
        auiResult.current.composer.send();
      });
      await waitFor(() =>
        expect(
          JSON.stringify(runtimeResult.current.thread.getState().messages),
        ).toContain("second-run"),
      );
    });

    it("drops the queued resume when the draining run errors", async () => {
      const gate = deferred<void>();
      const streamMock = vi.fn(async function* (_messages: LangChainMessage[]) {
        if (streamMock.mock.calls.length === 1) {
          yield toolCallEvent;
          await gate.promise;
          throw new Error("stream failed");
        }
      });

      const { result: runtimeResult } = renderHook(() =>
        useLangGraphRuntime({ stream: streamMock }),
      );
      const wrapper = wrapperFactory(runtimeResult.current);
      const { result: auiResult } = renderHook(() => useAui(), { wrapper });
      const { result: sendResult } = renderHook(() => useLangGraphSend(), {
        wrapper,
      });
      await waitFor(() => expect(sendResult.current).toBeDefined());

      let runError: unknown;
      act(() => {
        sendResult
          .current([{ type: "human", content: "what's the weather?" }], {})
          .catch((error: unknown) => {
            runError = error;
          });
      });
      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(1));
      await waitForToolCallPart(auiResult.current);

      addToolResult(runtimeResult.current, { temperature: 72 });

      await act(async () => {
        gate.resolve();
      });

      await waitFor(() => expect(runError).toBeInstanceOf(Error));
      await waitFor(() =>
        expect(auiResult.current.thread.getState().isRunning).toBe(false),
      );
      await act(async () => {
        await new Promise((r) => setTimeout(r, 10));
      });
      expect(streamMock).toHaveBeenCalledTimes(1);
    });

    it("replaces a duplicate result in the queued resume instead of double-sending", async () => {
      const gate = deferred<void>();
      const streamMock = vi.fn(async function* (_messages: LangChainMessage[]) {
        if (streamMock.mock.calls.length === 1) {
          yield toolCallEvent;
          await gate.promise;
        }
      });

      const { result: runtimeResult } = renderHook(() =>
        useLangGraphRuntime({ stream: streamMock }),
      );
      const wrapper = wrapperFactory(runtimeResult.current);
      const { result: auiResult } = renderHook(() => useAui(), { wrapper });

      await act(async () => {
        auiResult.current.composer.setText("what's the weather?");
        auiResult.current.composer.send();
      });
      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(1));
      await waitForToolCallPart(auiResult.current);

      addToolResult(runtimeResult.current, { attempt: 1 });
      addToolResult(runtimeResult.current, { attempt: 2 });

      await act(async () => {
        gate.resolve();
      });
      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(2));

      const resume = streamMock.mock.calls[1]?.[0];
      expect(resume).toHaveLength(1);
      expect(resume?.[0]).toMatchObject({
        type: "tool",
        tool_call_id: "tc-1",
        content: JSON.stringify({ attempt: 2 }),
      });
    });

    it("drops the queued resume when the run ends with a top-level error event", async () => {
      const gate = deferred<void>();
      const streamMock = vi.fn(async function* (_messages: LangChainMessage[]) {
        if (streamMock.mock.calls.length === 1) {
          yield toolCallEvent;
          await gate.promise;
          yield { event: "error", data: { message: "graph failed" } };
        }
      });

      const { result: runtimeResult } = renderHook(() =>
        useLangGraphRuntime({ stream: streamMock }),
      );
      const wrapper = wrapperFactory(runtimeResult.current);
      const { result: auiResult } = renderHook(() => useAui(), { wrapper });

      await act(async () => {
        auiResult.current.composer.setText("what's the weather?");
        auiResult.current.composer.send();
      });
      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(1));
      await waitForToolCallPart(auiResult.current);

      addToolResult(runtimeResult.current, { temperature: 72 });

      await act(async () => {
        gate.resolve();
      });

      await waitFor(() =>
        expect(auiResult.current.thread.getState().isRunning).toBe(false),
      );
      await act(async () => {
        await new Promise((r) => setTimeout(r, 10));
      });
      expect(streamMock).toHaveBeenCalledTimes(1);
    });

    it("still sends the queued resume when only a subgraph reports an error", async () => {
      const gate = deferred<void>();
      const streamMock = vi.fn(async function* (_messages: LangChainMessage[]) {
        if (streamMock.mock.calls.length === 1) {
          yield toolCallEvent;
          await gate.promise;
          yield { event: "error|subgraph", data: { message: "recoverable" } };
        }
      });

      const { result: runtimeResult } = renderHook(() =>
        useLangGraphRuntime({ stream: streamMock }),
      );
      const wrapper = wrapperFactory(runtimeResult.current);
      const { result: auiResult } = renderHook(() => useAui(), { wrapper });

      await act(async () => {
        auiResult.current.composer.setText("what's the weather?");
        auiResult.current.composer.send();
      });
      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(1));
      await waitForToolCallPart(auiResult.current);

      addToolResult(runtimeResult.current, { temperature: 72 });

      await act(async () => {
        gate.resolve();
      });

      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(2));
      expect(streamMock.mock.calls[1]?.[0]).toMatchObject([
        { type: "tool", tool_call_id: "tc-1", status: "success" },
      ]);
      await waitFor(() =>
        expect(auiResult.current.thread.getState().isRunning).toBe(false),
      );
    });

    it("drops the queued resume when a new user turn starts, cancelling the dangling tool call", async () => {
      const gate = deferred<void>();
      const streamMock = vi.fn(async function* (_messages: LangChainMessage[]) {
        if (streamMock.mock.calls.length === 1) {
          yield toolCallEvent;
          await gate.promise;
        }
      });

      const { result: runtimeResult } = renderHook(() =>
        useLangGraphRuntime({ stream: streamMock }),
      );
      const wrapper = wrapperFactory(runtimeResult.current);
      const { result: auiResult } = renderHook(() => useAui(), { wrapper });

      await act(async () => {
        auiResult.current.composer.setText("what's the weather?");
        auiResult.current.composer.send();
      });
      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(1));
      await waitForToolCallPart(auiResult.current);

      addToolResult(runtimeResult.current, { temperature: 72 });

      await act(async () => {
        auiResult.current.composer.setText("never mind");
        auiResult.current.composer.send();
      });

      await act(async () => {
        gate.resolve();
      });
      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(2));

      // the second run is the new turn (with the pending call cancelled), not the resume
      expect(streamMock.mock.calls[1]?.[0]).toMatchObject([
        {
          type: "tool",
          tool_call_id: "tc-1",
          content: JSON.stringify({ cancelled: true }),
          status: "error",
        },
        { type: "human", content: "never mind" },
      ]);

      await waitFor(() =>
        expect(auiResult.current.thread.getState().isRunning).toBe(false),
      );
      await act(async () => {
        await new Promise((r) => setTimeout(r, 10));
      });
      expect(streamMock).toHaveBeenCalledTimes(2);
    });

    describe("with a registered frontend tool", () => {
      const ToolRegistrar = ({
        execute,
      }: {
        execute: (args: Record<string, unknown>) => Promise<unknown>;
      }) => {
        const tool = useMemo(
          () =>
            ({
              toolName: "my_tool",
              type: "frontend",
              parameters: { type: "object", properties: {} },
              execute,
            }) as const,
          [execute],
        );
        useAssistantTool(tool);
        return null;
      };

      const wrapperWithTool = (
        runtime: AssistantRuntime,
        execute: (args: Record<string, unknown>) => Promise<unknown>,
      ) => {
        const Wrapper = ({ children }: { children: ReactNode }) => (
          <AssistantRuntimeProvider runtime={runtime}>
            <ToolRegistrar execute={execute} />
            {children}
          </AssistantRuntimeProvider>
        );
        Wrapper.displayName = "TestWrapperWithTool";
        return Wrapper;
      };

      it("merges a staggered same-run tool result into the queued resume", async () => {
        const gateB = deferred<void>();
        const gateDrain = deferred<void>();
        const firstAiMessage = {
          event: "messages/complete",
          data: [
            {
              id: "ai-1",
              type: "ai" as const,
              content: "",
              tool_calls: [{ id: "tc-1", name: "my_tool", args: {} }],
            },
          ],
        };
        const staggeredAiMessage = {
          event: "messages/complete",
          data: [
            {
              id: "ai-1",
              type: "ai" as const,
              content: "",
              tool_calls: [
                { id: "tc-1", name: "my_tool", args: {} },
                { id: "tc-2", name: "my_tool", args: {} },
              ],
            },
          ],
        };
        const streamMock = vi.fn(async function* (
          _messages: LangChainMessage[],
          _config: { runConfig?: unknown },
        ) {
          if (streamMock.mock.calls.length === 1) {
            yield firstAiMessage;
            await gateB.promise;
            yield staggeredAiMessage;
            await gateDrain.promise;
            return;
          }
        });
        const executions: ReturnType<typeof deferred<{ ok: boolean }>>[] = [];
        const execute = vi.fn(() => {
          const pending = deferred<{ ok: boolean }>();
          executions.push(pending);
          return pending.promise;
        });

        const { result: runtimeResult } = renderHook(() =>
          useLangGraphRuntime({ stream: streamMock }),
        );
        const wrapper = wrapperWithTool(runtimeResult.current, execute);
        const { result: auiResult } = renderHook(() => useAui(), { wrapper });

        await new Promise((r) => setTimeout(r, 0));
        await new Promise((r) => setTimeout(r, 0));

        await act(async () => {
          auiResult.current.composer.setText("hi");
          auiResult.current.composer.send();
        });

        expect(execute).not.toHaveBeenCalled();

        await act(async () => {
          gateB.resolve();
        });
        expect(execute).not.toHaveBeenCalled();

        await act(async () => {
          gateDrain.resolve();
        });
        await waitFor(() => expect(execute).toHaveBeenCalledTimes(2));
        expect(streamMock).toHaveBeenCalledTimes(1);

        await act(async () => {
          executions[0]!.resolve({ ok: true });
        });
        expect(streamMock).toHaveBeenCalledTimes(1);

        await act(async () => {
          executions[1]!.resolve({ ok: true });
        });
        await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(2));
        expect(streamMock.mock.calls[1]![0]).toMatchObject([
          { type: "tool", tool_call_id: "tc-1", status: "success" },
          { type: "tool", tool_call_id: "tc-2", status: "success" },
        ]);
        await waitFor(() =>
          expect(auiResult.current.thread.getState().isRunning).toBe(false),
        );
      });

      it("preserves the originating runConfig for an automatic tool resume", async () => {
        const streamMock = vi.fn(async function* (
          _messages: LangChainMessage[],
          _config: { runConfig?: unknown },
        ) {
          if (streamMock.mock.calls.length === 1) {
            yield {
              event: "messages/complete",
              data: [
                {
                  id: "ai-1",
                  type: "ai" as const,
                  content: "",
                  tool_calls: [{ id: "tc-1", name: "my_tool", args: {} }],
                },
              ],
            };
          }
        });
        const execute = vi.fn(async () => ({ ok: true }));

        const { result: runtimeResult } = renderHook(() =>
          useLangGraphRuntime({ stream: streamMock }),
        );
        const wrapper = wrapperWithTool(runtimeResult.current, execute);
        const { result: auiResult } = renderHook(() => useAui(), { wrapper });

        await act(async () => {
          auiResult.current.composer.setRunConfig({
            configurable: { model_name: "configured-model" },
          } as never);
          auiResult.current.composer.setText("hello");
          auiResult.current.composer.send();
        });

        await waitFor(() => expect(execute).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(2));
        expect(streamMock.mock.calls[0]?.[1].runConfig).toEqual({
          configurable: { model_name: "configured-model" },
        });
        expect(streamMock.mock.calls[1]?.[1].runConfig).toEqual({
          configurable: { model_name: "configured-model" },
        });
      });

      it("preserves the interrupted runConfig through a command and later tool resume", async () => {
        const streamMock = vi.fn(async function* (
          _messages: LangChainMessage[],
          _config: { runConfig?: unknown },
        ) {
          if (streamMock.mock.calls.length === 1) {
            yield {
              event: "updates",
              data: { __interrupt__: [{ value: "approval-needed" }] },
            };
          } else if (streamMock.mock.calls.length === 2) {
            yield {
              event: "messages/complete",
              data: [
                {
                  id: "ai-1",
                  type: "ai" as const,
                  content: "",
                  tool_calls: [{ id: "tc-1", name: "my_tool", args: {} }],
                },
              ],
            };
          }
        });
        const execute = vi.fn(async () => ({ ok: true }));

        const { result: runtimeResult } = renderHook(() =>
          useLangGraphRuntime({ stream: streamMock }),
        );
        const wrapper = wrapperWithTool(runtimeResult.current, execute);
        const { result: controls } = renderHook(
          () => ({
            send: useLangGraphSend(),
            command: useLangGraphSendCommand(),
          }),
          { wrapper },
        );

        await act(async () => {
          controls.current.send([{ type: "human", content: "hello" }], {
            runConfig: { configurable: { model_name: "configured-model" } },
          });
        });
        await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(1));
        await waitFor(() =>
          expect(
            (
              runtimeResult.current.thread.getState().extras as {
                interrupt?: unknown;
              }
            ).interrupt,
          ).toEqual({ value: "approval-needed" }),
        );

        await act(async () => {
          controls.current.command({ resume: "approved" });
        });
        await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(3));
        expect(streamMock.mock.calls[1]?.[1]).toMatchObject({
          command: { resume: "approved" },
          runConfig: { configurable: { model_name: "configured-model" } },
        });

        await waitFor(() => expect(execute).toHaveBeenCalledTimes(1));
        expect(streamMock.mock.calls[2]?.[1].runConfig).toEqual({
          configurable: { model_name: "configured-model" },
        });
      });

      it("addresses a bare resume to the interrupt shown when it was sent", async () => {
        const streamMock = vi.fn(async function* (
          _messages: LangChainMessage[],
          _config: { command?: unknown },
        ) {
          if (streamMock.mock.calls.length === 1) {
            yield {
              event: "updates",
              data: {
                __interrupt__: [
                  {
                    id: "0123456789abcdef0123456789abcdef",
                    value: "approval-needed",
                  },
                ],
              },
            };
          }
        });
        const { result: runtimeResult } = renderHook(() =>
          useLangGraphRuntime({ stream: streamMock }),
        );
        const wrapper = wrapperWithTool(runtimeResult.current, async () => ({
          ok: true,
        }));
        const { result: controls } = renderHook(
          () => ({
            send: useLangGraphSend(),
            command: useLangGraphSendCommand(),
          }),
          { wrapper },
        );

        await act(async () => {
          controls.current.send([{ type: "human", content: "hello" }], {});
        });
        await waitFor(() =>
          expect(
            (
              runtimeResult.current.thread.getState().extras as {
                interrupt?: unknown;
              }
            ).interrupt,
          ).toEqual({
            id: "0123456789abcdef0123456789abcdef",
            value: "approval-needed",
          }),
        );

        await act(async () => {
          controls.current.command({ resume: "approved" });
        });
        await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(2));
        expect(streamMock.mock.calls[1]?.[1].command).toEqual({
          resume: { "0123456789abcdef0123456789abcdef": "approved" },
        });
      });

      it("passes a bare resume through when the interrupt id is not a LangGraph id", async () => {
        const streamMock = vi.fn(async function* (
          _messages: LangChainMessage[],
          _config: { command?: unknown },
        ) {
          if (streamMock.mock.calls.length === 1) {
            yield {
              event: "updates",
              data: {
                __interrupt__: [{ id: "int-1", value: "approval-needed" }],
              },
            };
          }
        });
        const { result: runtimeResult } = renderHook(() =>
          useLangGraphRuntime({ stream: streamMock }),
        );
        const wrapper = wrapperWithTool(runtimeResult.current, async () => ({
          ok: true,
        }));
        const { result: controls } = renderHook(
          () => ({
            send: useLangGraphSend(),
            command: useLangGraphSendCommand(),
          }),
          { wrapper },
        );

        await act(async () => {
          controls.current.send([{ type: "human", content: "hello" }], {});
        });
        await waitFor(() =>
          expect(
            (
              runtimeResult.current.thread.getState().extras as {
                interrupt?: unknown;
              }
            ).interrupt,
          ).toEqual({ id: "int-1", value: "approval-needed" }),
        );

        await act(async () => {
          controls.current.command({ resume: "approved" });
        });
        await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(2));
        expect(streamMock.mock.calls[1]?.[1].command).toEqual({
          resume: "approved",
        });
      });

      it("sends a null resume bare so the interrupt stays pending", async () => {
        const streamMock = vi.fn(async function* (
          _messages: LangChainMessage[],
          _config: { command?: unknown },
        ) {
          if (streamMock.mock.calls.length === 1) {
            yield {
              event: "updates",
              data: {
                __interrupt__: [
                  {
                    id: "0123456789abcdef0123456789abcdef",
                    value: "approval-needed",
                  },
                ],
              },
            };
          }
        });
        const { result: runtimeResult } = renderHook(() =>
          useLangGraphRuntime({ stream: streamMock }),
        );
        const wrapper = wrapperWithTool(runtimeResult.current, async () => ({
          ok: true,
        }));
        const { result: controls } = renderHook(
          () => ({
            send: useLangGraphSend(),
            command: useLangGraphSendCommand(),
          }),
          { wrapper },
        );

        await act(async () => {
          controls.current.send([{ type: "human", content: "hello" }], {});
        });
        await waitFor(() =>
          expect(
            (
              runtimeResult.current.thread.getState().extras as {
                interrupt?: unknown;
              }
            ).interrupt,
          ).toEqual({
            id: "0123456789abcdef0123456789abcdef",
            value: "approval-needed",
          }),
        );

        await act(async () => {
          controls.current.command({ resume: null });
        });
        await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(2));
        expect(streamMock.mock.calls[1]?.[1].command).toEqual({
          resume: null,
        });
      });

      it("keeps interrupt runConfig through a thread refetch", async () => {
        const load = vi.fn(async (): Promise<LoadResult> => ({
          messages: [],
          interrupts: [{ value: "approval-needed" }],
        }));
        const streamMock = vi.fn(async function* (
          _messages: LangChainMessage[],
          _config: { runConfig?: unknown },
        ) {
          if (streamMock.mock.calls.length === 1) {
            yield {
              event: "updates",
              data: { __interrupt__: [{ value: "approval-needed" }] },
            };
          }
        });

        const { result: runtimeResult } = renderHook(() =>
          useLangGraphRuntime({
            stream: streamMock,
            load,
            unstable_threadListAdapter: makeThreadListAdapter(),
          }),
        );
        const wrapper = wrapperWithTool(runtimeResult.current, async () => ({
          ok: true,
        }));
        const { result: controls } = renderHook(
          () => ({
            send: useLangGraphSend(),
            command: useLangGraphSendCommand(),
          }),
          { wrapper },
        );

        await settleOutsideAct(() =>
          runtimeResult.current.threads.switchToThread("lg-thread-1"),
        );
        await waitFor(() => expect(load).toHaveBeenCalledTimes(1));

        await act(async () => {
          controls.current.send([{ type: "human", content: "hello" }], {
            runConfig: { configurable: { model_name: "configured-model" } },
          });
        });
        await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(1));
        await waitFor(() =>
          expect(
            (
              runtimeResult.current.thread.getState().extras as {
                interrupt?: unknown;
              }
            ).interrupt,
          ).toEqual({ value: "approval-needed" }),
        );

        await act(async () => {
          await runtimeResult.current.threads.reloadMainThread();
        });
        await waitFor(() => expect(load).toHaveBeenCalledTimes(2));

        await act(async () => {
          controls.current.command({ resume: "approved" });
        });
        await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(2));
        expect(streamMock.mock.calls[1]?.[1]).toMatchObject({
          command: { resume: "approved" },
          runConfig: { configurable: { model_name: "configured-model" } },
        });
      });

      it("does not inherit a prior interrupt runConfig onto an unconfigured send", async () => {
        const streamMock = vi.fn(async function* (
          _messages: LangChainMessage[],
          _config: { runConfig?: unknown },
        ) {
          yield {
            event: "updates",
            data: {
              __interrupt__: [
                { value: `approval-${streamMock.mock.calls.length}` },
              ],
            },
          };
        });

        const { result: runtimeResult } = renderHook(() =>
          useLangGraphRuntime({ stream: streamMock }),
        );
        const wrapper = wrapperWithTool(runtimeResult.current, async () => ({
          ok: true,
        }));
        const { result: controls } = renderHook(
          () => ({
            send: useLangGraphSend(),
            command: useLangGraphSendCommand(),
          }),
          { wrapper },
        );

        await act(async () => {
          controls.current.send([{ type: "human", content: "first" }], {
            runConfig: { configurable: { model_name: "model-a" } },
          });
        });
        await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(1));
        await waitFor(() =>
          expect(
            (
              runtimeResult.current.thread.getState().extras as {
                interrupt?: unknown;
              }
            ).interrupt,
          ).toEqual({ value: "approval-1" }),
        );

        await act(async () => {
          controls.current.send([{ type: "human", content: "second" }], {});
        });
        await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(2));
        await waitFor(() =>
          expect(
            (
              runtimeResult.current.thread.getState().extras as {
                interrupt?: unknown;
              }
            ).interrupt,
          ).toEqual({ value: "approval-2" }),
        );

        await act(async () => {
          controls.current.command({ resume: "approved" });
        });
        await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(3));
        expect(streamMock.mock.calls[2]?.[1]).toMatchObject({
          command: { resume: "approved" },
        });
        expect(streamMock.mock.calls[2]?.[1].runConfig).toBeUndefined();
      });
    });

    it("keeps a delayed tool result on the run that produced it", async () => {
      const streamMock = vi.fn(async function* (
        _messages: LangChainMessage[],
        _config: { runConfig?: unknown },
      ) {
        if (streamMock.mock.calls.length === 1) {
          yield {
            event: "messages/complete",
            data: [
              {
                id: "ai-1",
                type: "ai" as const,
                content: "",
                tool_calls: [{ id: "tc-1", name: "get_weather", args: {} }],
              },
            ],
          };
        } else if (streamMock.mock.calls.length === 2) {
          yield {
            event: "messages/complete",
            data: [
              {
                id: "ai-2",
                type: "ai" as const,
                content: "later turn",
              },
            ],
          };
        }
      });

      const { result: runtimeResult } = renderHook(() =>
        useLangGraphRuntime({
          stream: streamMock,
          autoCancelPendingToolCalls: false,
        }),
      );
      const wrapper = wrapperFactory(runtimeResult.current);
      const { result: controls } = renderHook(
        () => ({
          send: useLangGraphSend(),
          aui: useAui(),
        }),
        { wrapper },
      );

      await act(async () => {
        controls.current.send([{ type: "human", content: "first" }], {
          runConfig: { configurable: { model_name: "model-a" } },
        });
      });
      await waitForToolCallPart(controls.current.aui);
      await waitFor(() =>
        expect(controls.current.aui.thread.getState().isRunning).toBe(false),
      );

      await act(async () => {
        controls.current.send([{ type: "human", content: "second" }], {
          runConfig: { configurable: { model_name: "model-b" } },
        });
      });
      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(2));
      await waitFor(() =>
        expect(controls.current.aui.thread.getState().isRunning).toBe(false),
      );

      addToolResult(runtimeResult.current, { answer: 42 });
      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(3));
      expect(streamMock.mock.calls[0]?.[1].runConfig).toEqual({
        configurable: { model_name: "model-a" },
      });
      expect(streamMock.mock.calls[1]?.[1].runConfig).toEqual({
        configurable: { model_name: "model-b" },
      });
      expect(streamMock.mock.calls[2]?.[0]).toMatchObject([
        { type: "tool", tool_call_id: "tc-1", status: "success" },
      ]);
      expect(streamMock.mock.calls[2]?.[1].runConfig).toEqual({
        configurable: { model_name: "model-a" },
      });
    });

    it("keeps pending tool resumes and run configs separated by turn", async () => {
      const streamMock = vi.fn(async function* (
        _messages: LangChainMessage[],
        _config: { runConfig?: unknown },
      ) {
        if (streamMock.mock.calls.length === 1) {
          yield {
            event: "messages/complete",
            data: [
              {
                id: "ai-1",
                type: "ai" as const,
                content: "",
                tool_calls: [{ id: "tc-1", name: "my_tool", args: {} }],
              },
            ],
          };
        } else if (streamMock.mock.calls.length === 2) {
          yield {
            event: "messages/complete",
            data: [
              {
                id: "ai-2",
                type: "ai" as const,
                content: "",
                tool_calls: [{ id: "tc-2", name: "my_tool", args: {} }],
              },
            ],
          };
        }
      });

      const { result: runtimeResult } = renderHook(() =>
        useLangGraphRuntime({
          stream: streamMock,
          autoCancelPendingToolCalls: false,
        }),
      );
      const wrapper = wrapperFactory(runtimeResult.current);
      const { result: controls } = renderHook(
        () => ({
          send: useLangGraphSend(),
          aui: useAui(),
        }),
        { wrapper },
      );

      await act(async () => {
        controls.current.send([{ type: "human", content: "first" }], {
          runConfig: { configurable: { model_name: "model-a" } },
        });
      });
      await waitFor(() => {
        const parts = controls.current.aui.thread
          .getState()
          .messages.flatMap((m): readonly unknown[] => m.content);
        expect(parts).toContainEqual(
          expect.objectContaining({ type: "tool-call", toolCallId: "tc-1" }),
        );
      });
      await waitFor(() =>
        expect(controls.current.aui.thread.getState().isRunning).toBe(false),
      );

      await act(async () => {
        controls.current.send([{ type: "human", content: "second" }], {
          runConfig: { configurable: { model_name: "model-b" } },
        });
      });
      await waitFor(() => {
        const parts = controls.current.aui.thread
          .getState()
          .messages.flatMap((m): readonly unknown[] => m.content);
        expect(parts).toContainEqual(
          expect.objectContaining({ type: "tool-call", toolCallId: "tc-2" }),
        );
      });
      await waitFor(() =>
        expect(controls.current.aui.thread.getState().isRunning).toBe(false),
      );

      await act(async () => {
        runtimeResult.current.thread
          .getMessageById("ai-1")
          .getMessagePartByToolCallId("tc-1")
          .addToolResult({ result: "first" });
        runtimeResult.current.thread
          .getMessageById("ai-2")
          .getMessagePartByToolCallId("tc-2")
          .addToolResult({ result: "second" });
      });

      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(4));
      expect(streamMock.mock.calls[2]?.[0]).toMatchObject([
        { type: "tool", tool_call_id: "tc-1" },
      ]);
      expect(streamMock.mock.calls[2]?.[1].runConfig).toEqual({
        configurable: { model_name: "model-a" },
      });
      expect(streamMock.mock.calls[3]?.[0]).toMatchObject([
        { type: "tool", tool_call_id: "tc-2" },
      ]);
      expect(streamMock.mock.calls[3]?.[1].runConfig).toEqual({
        configurable: { model_name: "model-b" },
      });
    });

    it("keeps unstamped loaded pending tools in one batch", async () => {
      const streamMock = vi.fn<LangGraphStreamCallback<LangChainMessage>>(
        async function* () {},
      );
      const load = vi.fn(async () => ({
        messages: [
          { id: "h1", type: "human" as const, content: "hi" },
          {
            id: "ai-1",
            type: "ai" as const,
            content: "",
            tool_calls: [{ id: "tc-1", name: "my_tool", args: {} }],
          },
          {
            id: "ai-2",
            type: "ai" as const,
            content: "",
            tool_calls: [{ id: "tc-2", name: "my_tool", args: {} }],
          },
        ],
      }));

      const { result: runtimeResult } = renderHook(() =>
        useLangGraphRuntime({
          stream: streamMock,
          load,
          autoCancelPendingToolCalls: false,
          unstable_threadListAdapter: makeThreadListAdapter(),
        }),
      );
      const wrapper = wrapperFactory(runtimeResult.current);
      renderHook(() => useAui(), { wrapper });

      await settleOutsideAct(() =>
        runtimeResult.current.threads.switchToThread("lg-thread-1"),
      );
      await waitFor(() => expect(load).toHaveBeenCalledTimes(1));
      await waitFor(() => {
        const parts = runtimeResult.current.thread
          .getState()
          .messages.flatMap((m): readonly unknown[] => m.content);
        expect(parts).toContainEqual(
          expect.objectContaining({ type: "tool-call", toolCallId: "tc-1" }),
        );
        expect(parts).toContainEqual(
          expect.objectContaining({ type: "tool-call", toolCallId: "tc-2" }),
        );
      });

      addToolResultById(runtimeResult.current, "tc-1", { result: "first" });
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(streamMock).not.toHaveBeenCalled();

      addToolResultById(runtimeResult.current, "tc-2", { result: "second" });
      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(1));
      expect(streamMock.mock.calls[0]?.[0]).toMatchObject([
        { type: "tool", tool_call_id: "tc-1" },
        { type: "tool", tool_call_id: "tc-2" },
      ]);
    });

    it("resumes the graph with a frontend tool result when a sibling tool call has no id", async () => {
      const streamMock = vi.fn(async function* (_messages: LangChainMessage[]) {
        if (streamMock.mock.calls.length === 1) {
          yield {
            event: "messages/complete",
            data: [
              {
                id: "ai-1",
                type: "ai" as const,
                content: "",
                tool_calls: [
                  { name: "lookup", args: {} },
                  { id: "tc-1", name: "get_weather", args: { city: "sf" } },
                ],
              },
            ],
          };
        }
      });

      const { result: runtimeResult } = renderHook(() =>
        useLangGraphRuntime({ stream: streamMock }),
      );
      const wrapper = wrapperFactory(runtimeResult.current);
      const { result: auiResult } = renderHook(() => useAui(), { wrapper });

      await act(async () => {
        auiResult.current.composer.setText("what's the weather?");
        auiResult.current.composer.send();
      });
      await waitForToolCallPart(auiResult.current);
      await waitFor(() =>
        expect(auiResult.current.thread.getState().isRunning).toBe(false),
      );

      addToolResult(runtimeResult.current, { temperature: 72 });

      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(2));
      expect(streamMock.mock.calls[1]?.[0]).toMatchObject([
        {
          type: "tool",
          tool_call_id: "tc-1",
          content: JSON.stringify({ temperature: 72 }),
        },
      ]);
    });

    it("batches frontend tools from two AI messages in the same run", async () => {
      const streamMock = vi.fn(async function* (
        _messages: LangChainMessage[],
        _config: { runConfig?: unknown },
      ) {
        if (streamMock.mock.calls.length === 1) {
          yield {
            event: "messages/complete",
            data: [
              {
                id: "ai-1",
                type: "ai" as const,
                content: "",
                tool_calls: [{ id: "tc-1", name: "my_tool", args: {} }],
              },
              {
                id: "ai-2",
                type: "ai" as const,
                content: "",
                tool_calls: [{ id: "tc-2", name: "my_tool", args: {} }],
              },
            ],
          };
        }
      });

      const { result: runtimeResult } = renderHook(() =>
        useLangGraphRuntime({
          stream: streamMock,
          autoCancelPendingToolCalls: false,
        }),
      );
      const wrapper = wrapperFactory(runtimeResult.current);
      const { result: controls } = renderHook(
        () => ({
          send: useLangGraphSend(),
          aui: useAui(),
        }),
        { wrapper },
      );

      await act(async () => {
        controls.current.send([{ type: "human", content: "first" }], {
          runConfig: { configurable: { model_name: "model-a" } },
        });
      });
      await waitFor(() => {
        const parts = controls.current.aui.thread
          .getState()
          .messages.flatMap((m): readonly unknown[] => m.content);
        expect(parts).toContainEqual(
          expect.objectContaining({ type: "tool-call", toolCallId: "tc-1" }),
        );
        expect(parts).toContainEqual(
          expect.objectContaining({ type: "tool-call", toolCallId: "tc-2" }),
        );
      });
      await waitFor(() =>
        expect(controls.current.aui.thread.getState().isRunning).toBe(false),
      );

      addToolResultById(runtimeResult.current, "tc-1", { result: "first" });
      expect(streamMock).toHaveBeenCalledTimes(1);

      addToolResultById(runtimeResult.current, "tc-2", { result: "second" });

      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(2));
      expect(streamMock.mock.calls[1]?.[0]).toMatchObject([
        { type: "tool", tool_call_id: "tc-1" },
        { type: "tool", tool_call_id: "tc-2" },
      ]);
      expect(streamMock.mock.calls[1]?.[1].runConfig).toEqual({
        configurable: { model_name: "model-a" },
      });
    });

    it("cancels only the pending tool calls that carry an id", async () => {
      const streamMock = vi.fn(async function* (_messages: LangChainMessage[]) {
        if (streamMock.mock.calls.length === 1) {
          yield {
            event: "messages/complete",
            data: [
              {
                id: "ai-1",
                type: "ai" as const,
                content: "",
                tool_calls: [
                  { name: "lookup", args: {} },
                  { id: "tc-1", name: "get_weather", args: { city: "sf" } },
                ],
              },
            ],
          };
        }
      });

      const { result: runtimeResult } = renderHook(() =>
        useLangGraphRuntime({ stream: streamMock }),
      );
      const wrapper = wrapperFactory(runtimeResult.current);
      const { result: auiResult } = renderHook(() => useAui(), { wrapper });

      await act(async () => {
        auiResult.current.composer.setText("what's the weather?");
        auiResult.current.composer.send();
      });
      await waitForToolCallPart(auiResult.current);
      await waitFor(() =>
        expect(auiResult.current.thread.getState().isRunning).toBe(false),
      );

      await act(async () => {
        auiResult.current.composer.setText("never mind");
        auiResult.current.composer.send();
      });
      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(2));
      expect(streamMock.mock.calls[1]?.[0]).toEqual([
        {
          id: expect.any(String),
          type: "tool",
          name: "get_weather",
          tool_call_id: "tc-1",
          content: JSON.stringify({ cancelled: true }),
          status: "error",
        },
        { id: expect.any(String), type: "human", content: "never mind" },
      ]);
    });

    it("drops a late tool result for a call already answered by a new turn's auto-cancellation instead of resuming the graph", async () => {
      const streamMock = vi.fn(async function* (_messages: LangChainMessage[]) {
        if (streamMock.mock.calls.length === 1) {
          yield toolCallEvent;
        }
      });

      const { result: runtimeResult } = renderHook(() =>
        useLangGraphRuntime({ stream: streamMock }),
      );
      const wrapper = wrapperFactory(runtimeResult.current);
      const { result: auiResult } = renderHook(() => useAui(), { wrapper });

      await act(async () => {
        auiResult.current.composer.setText("what's the weather?");
        auiResult.current.composer.send();
      });
      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(1));
      await waitForToolCallPart(auiResult.current);
      await waitFor(() =>
        expect(auiResult.current.thread.getState().isRunning).toBe(false),
      );

      // a new turn auto-cancels the dangling tool call with a tool message
      await act(async () => {
        auiResult.current.composer.setText("never mind");
        auiResult.current.composer.send();
      });
      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(2));
      expect(streamMock.mock.calls[1]?.[0]).toMatchObject([
        {
          type: "tool",
          tool_call_id: "tc-1",
          content: JSON.stringify({ cancelled: true }),
          status: "error",
        },
        { type: "human", content: "never mind" },
      ]);

      // a result arriving after the call was already answered must not resume
      addToolResult(runtimeResult.current, { temperature: 72 });

      await act(async () => {
        await new Promise((r) => setTimeout(r, 10));
      });
      expect(streamMock).toHaveBeenCalledTimes(2);
    });

    it("does not send late results on top of a queued turn's auto-cancellation", async () => {
      const gate = deferred<void>();
      const streamMock = vi.fn(async function* (_messages: LangChainMessage[]) {
        if (streamMock.mock.calls.length === 1) {
          yield {
            event: "messages/complete",
            data: [
              {
                id: "ai-1",
                type: "ai" as const,
                content: "",
                tool_calls: [
                  { id: "tc-1", name: "my_tool", args: {} },
                  { id: "tc-2", name: "my_tool", args: {} },
                ],
              },
            ],
          };
          await gate.promise;
        }
      });

      const { result: runtimeResult } = renderHook(() =>
        useLangGraphRuntime({ stream: streamMock }),
      );
      const wrapper = wrapperFactory(runtimeResult.current);
      const { result: auiResult } = renderHook(() => useAui(), { wrapper });

      await act(async () => {
        auiResult.current.composer.setText("first");
        auiResult.current.composer.send();
      });
      await waitFor(() => expect(streamMock).toHaveBeenCalledTimes(1));
      await waitForToolCallPart(auiResult.current);
      await waitFor(() => {
        const parts = auiResult.current.thread
          .getState()
          .messages.flatMap((m): readonly unknown[] => m.content);
        expect(parts).toContainEqual(
          expect.objectContaining({ type: "tool-call", toolCallId: "tc-2" }),
        );
      });

      await act(async () => {
        runtimeResult.current.thread.append("follow-up");
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      addToolResultById(runtimeResult.current, "tc-1", { result: "first" });
      addToolResultById(runtimeResult.current, "tc-2", { result: "second" });

      await act(async () => {
        gate.resolve();
      });
      await waitFor(() =>
        expect(streamMock.mock.calls.length).toBeGreaterThanOrEqual(2),
      );
      await waitFor(() =>
        expect(auiResult.current.thread.getState().isRunning).toBe(false),
      );
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
      });
      expect(streamMock).toHaveBeenCalledTimes(2);

      const sentToolCallIds = streamMock.mock.calls.flatMap(([messages]) =>
        messages.flatMap((message) =>
          message.type === "tool" ? [message.tool_call_id] : [],
        ),
      );
      expect(sentToolCallIds).toEqual(["tc-1", "tc-2"]);
      expect(streamMock.mock.calls[1]?.[0]).toMatchObject([
        {
          type: "tool",
          tool_call_id: "tc-1",
          content: JSON.stringify({ cancelled: true }),
          status: "error",
        },
        {
          type: "tool",
          tool_call_id: "tc-2",
          content: JSON.stringify({ cancelled: true }),
          status: "error",
        },
        { type: "human", content: "follow-up" },
      ]);
    });
  });

  describe("edit while a run is active", () => {
    const renderWithCheckpoint = async (
      stream: LangGraphStreamCallback<LangChainMessage>,
      getCheckpointId: () => Promise<string | null>,
      load?: () => Promise<LoadResult>,
    ) => {
      const { result } = renderHook(() =>
        useLangGraphRuntime({
          stream,
          getCheckpointId,
          ...(load && { load }),
          unstable_threadListAdapter: makeThreadListAdapter(),
        }),
      );
      const wrapper = wrapperFactory(result.current);
      renderHook(() => useAuiState((s) => s.thread.isRunning), { wrapper });
      await settleOutsideAct(() =>
        result.current.threads.switchToThread("lg-thread-1"),
      );
      return result;
    };

    it("starts the edit from the truncated thread", async () => {
      const releaseStale = deferred<void>();
      const checkpoint = deferred<string | null>();
      let calls = 0;
      const stream = vi.fn(() => {
        const call = calls++;
        return (async function* () {
          if (call === 0) {
            yield {
              event: "messages/complete",
              data: [{ type: "ai", id: "stale-1", content: "stale partial" }],
            };
            await releaseStale.promise;
            yield {
              event: "messages/complete",
              data: [{ type: "ai", id: "stale-2", content: "stale late" }],
            };
            return;
          }
          yield {
            event: "messages/complete",
            data: [{ type: "ai", id: "fresh", content: "fresh answer" }],
          };
        })();
      });
      const result = await renderWithCheckpoint(
        stream as unknown as LangGraphStreamCallback<LangChainMessage>,
        () => checkpoint.promise,
      );

      await act(async () => {
        result.current.thread.append("original question");
      });
      await waitFor(() =>
        expect(textsOf(result.current)).toContain("stale partial"),
      );
      const original = result.current.thread
        .getState()
        .messages.find((m) => m.role === "user")!;

      await act(async () => {
        result.current.thread.append({
          role: "user",
          parentId: null,
          sourceId: original.id,
          content: [{ type: "text", text: "edited question" }],
        });
      });
      await act(async () => {
        releaseStale.resolve();
        checkpoint.resolve("cp-1");
      });
      await waitFor(() =>
        expect(textsOf(result.current)).toContain("fresh answer"),
      );
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );

      expect(textsOf(result.current)).toEqual([
        "edited question",
        "fresh answer",
      ]);
    });

    it("stops the active stream for a staged edit without starting another run", async () => {
      const releaseStale = deferred<void>();
      const stream = vi.fn(
        (
          _messages: LangChainMessage[],
          _config: { abortSignal: AbortSignal },
        ) =>
          (async function* () {
            yield {
              event: "messages/complete",
              data: [{ type: "ai", id: "stale-1", content: "stale partial" }],
            };
            await releaseStale.promise;
            yield {
              event: "messages/complete",
              data: [{ type: "ai", id: "stale-2", content: "stale late" }],
            };
          })(),
      );
      const getCheckpointId = vi.fn(async () => "cp-1");
      const result = await renderWithCheckpoint(
        stream as unknown as LangGraphStreamCallback<LangChainMessage>,
        getCheckpointId,
      );

      await act(async () => {
        result.current.thread.append("original question");
      });
      await waitFor(() =>
        expect(textsOf(result.current)).toContain("stale partial"),
      );
      const original = result.current.thread
        .getState()
        .messages.find((message) => message.role === "user")!;

      await act(async () => {
        result.current.thread.append({
          role: "user",
          parentId: null,
          sourceId: original.id,
          content: [{ type: "text", text: "staged question" }],
          startRun: false,
        });
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      expect(stream.mock.calls[0]![1].abortSignal.aborted).toBe(true);
      expect(stream).toHaveBeenCalledTimes(1);
      expect(getCheckpointId).not.toHaveBeenCalled();

      await act(async () => {
        releaseStale.resolve();
      });
      expect(textsOf(result.current)).toEqual(["staged question"]);
    });

    it("restores an edit stopped during checkpoint lookup before the next send", async () => {
      const checkpoint = deferred<string | null>();
      const stream = vi.fn((_messages: unknown, _config: unknown) => {
        const call = stream.mock.calls.length;
        return (async function* () {
          yield {
            event: "messages/complete",
            data: [{ type: "ai", id: `answer-${call}`, content: "answer" }],
          };
        })();
      });
      const { result } = renderHook(() =>
        useLangGraphRuntime({
          stream:
            stream as unknown as LangGraphStreamCallback<LangChainMessage>,
          getCheckpointId: () => checkpoint.promise,
          unstable_threadListAdapter: makeThreadListAdapter(),
          unstable_allowCancellation: true,
        }),
      );
      const wrapper = wrapperFactory(result.current);
      renderHook(() => useAuiState((s) => s.thread.isRunning), { wrapper });
      await settleOutsideAct(() =>
        result.current.threads.switchToThread("lg-thread-1"),
      );
      await act(async () => {
        result.current.thread.append("question");
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      const original = result.current.thread
        .getState()
        .messages.find((m) => m.role === "user")!;

      await act(async () => {
        result.current.thread.append({
          role: "user",
          parentId: null,
          sourceId: original.id,
          content: [{ type: "text", text: "edited question" }],
        });
      });
      expect(result.current.thread.getState().isRunning).toBe(true);

      await act(async () => {
        result.current.thread.cancelRun();
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      await act(async () => {
        checkpoint.resolve("cp-1");
      });
      expect(stream).toHaveBeenCalledTimes(1);
      expect(textsOf(result.current)).toEqual(["question", "answer"]);

      await act(async () => {
        result.current.thread.append("next");
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      expect(stream).toHaveBeenCalledTimes(2);
      expect(stream.mock.calls[1]![0]).toMatchObject([
        { type: "human", content: "next" },
      ]);
      expect(stream.mock.calls[1]![1]).not.toHaveProperty("checkpointId");
      expect(textsOf(result.current)).toEqual([
        "question",
        "answer",
        "next",
        "answer",
      ]);
    });

    it("shows the edited message once while its checkpoint is looked up and after it is sent", async () => {
      const checkpoint = deferred<string | null>();
      const stream = vi.fn((_messages: unknown, _config: unknown) => {
        const call = stream.mock.calls.length;
        return (async function* () {
          yield {
            event: "messages/complete",
            data: [{ type: "ai", id: `a-${call}`, content: `answer ${call}` }],
          };
        })();
      });
      const result = await renderWithCheckpoint(
        stream as unknown as LangGraphStreamCallback<LangChainMessage>,
        () => checkpoint.promise,
      );
      await act(async () => {
        result.current.thread.append("question");
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      const original = result.current.thread
        .getState()
        .messages.find((m) => m.role === "user")!;

      await act(async () => {
        result.current.thread.append({
          role: "user",
          parentId: null,
          sourceId: original.id,
          content: [{ type: "text", text: "edited question" }],
        });
      });
      const shown = result.current.thread
        .getState()
        .messages.filter((m) => m.role === "user");
      expect(shown.map(getThreadMessageText)).toEqual(["edited question"]);

      await act(async () => {
        checkpoint.resolve("cp-1");
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      expect(stream.mock.calls[1]![0]).toMatchObject([
        { type: "human", id: shown[0]!.id, content: "edited question" },
      ]);
      expect(stream.mock.calls[1]![1]).toMatchObject({ checkpointId: "cp-1" });
      expect(textsOf(result.current)).toEqual(["edited question", "answer 2"]);
    });

    it("restores the original turn when a checkpointed edit fails before its first event", async () => {
      const failure = new Error("edit refused before first event");
      const gate = deferred<void>();
      const stream = vi.fn((_messages: unknown, _config: unknown) => {
        const call = stream.mock.calls.length;
        return (async function* () {
          if (call === 2) {
            await gate.promise;
            throw failure;
          }
          yield {
            event: "messages/complete",
            data: [
              { type: "ai", id: `answer-${call}`, content: `answer ${call}` },
            ],
          };
        })();
      });
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const result = await renderWithCheckpoint(
        stream as unknown as LangGraphStreamCallback<LangChainMessage>,
        async () => "cp-1",
      );

      await act(async () => {
        result.current.thread.append("question");
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      const original = result.current.thread.getState().messages[0]!;
      act(() => {
        result.current.thread.append({
          role: "user",
          parentId: null,
          sourceId: original.id,
          content: [{ type: "text", text: "edited question" }],
        });
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(true),
      );
      await act(async () => gate.resolve());
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );

      expect(textsOf(result.current)).toEqual(["question", "answer 1"]);
      expect(consoleError).toHaveBeenCalled();
      consoleError.mockRestore();
    });

    it("uses the refetched thread for an edit started after a reload lookup", async () => {
      const checkpoint = deferred<string | null>();
      let checkpointCalls = 0;
      const getCheckpointId = vi.fn(() =>
        ++checkpointCalls === 1
          ? checkpoint.promise
          : Promise.resolve(`cp-${checkpointCalls}`),
      );
      const stream = vi.fn(() => {
        const call = stream.mock.calls.length;
        return (async function* () {
          if (call === 2) throw new Error("edit refused");
          yield {
            event: "messages/complete",
            data: [{ type: "ai", id: "answer", content: "answer" }],
          };
        })();
      });
      let serverMessages: LangChainMessage[] = [];
      const load = vi.fn(async () => ({ messages: serverMessages }));
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      onTestFinished(() => consoleError.mockRestore());
      const result = await renderWithCheckpoint(
        stream as unknown as LangGraphStreamCallback<LangChainMessage>,
        getCheckpointId,
        load,
      );
      await act(async () => {
        result.current.thread.append("question");
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      const question = result.current.thread.getState().messages[0]!;
      act(() => {
        void result.current.thread.getMessageById("answer").reload();
      });
      await waitFor(() => expect(getCheckpointId).toHaveBeenCalledTimes(1));

      serverMessages = [
        { type: "human", id: question.id, content: "question" },
        { type: "ai", id: "answer", content: "answer from server" },
      ];
      await settleOutsideAct(() => result.current.threads.reloadMainThread());
      expect(load).toHaveBeenCalledTimes(2);
      expect(textsOf(result.current)).toEqual([
        "question",
        "answer from server",
      ]);

      act(() => {
        result.current.thread.append({
          role: "user",
          parentId: null,
          sourceId: question.id,
          content: [{ type: "text", text: "edited" }],
        });
      });
      await waitFor(() => expect(stream).toHaveBeenCalledTimes(2));
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );

      expect(textsOf(result.current)).toEqual([
        "question",
        "answer from server",
      ]);
      expect(consoleError).toHaveBeenCalled();
    });

    it("keeps refetched content when an inherited edit fails after the refetch", async () => {
      const checkpoint = deferred<string | null>();
      const gate = deferred<void>();
      let checkpointCalls = 0;
      const getCheckpointId = vi.fn(() =>
        ++checkpointCalls === 1
          ? checkpoint.promise
          : Promise.resolve(`cp-${checkpointCalls}`),
      );
      const stream = vi.fn(() => {
        const call = stream.mock.calls.length;
        return (async function* () {
          if (call === 2) {
            await gate.promise;
            throw new Error("edit refused");
          }
          yield {
            event: "messages/complete",
            data: [{ type: "ai", id: "answer", content: "answer" }],
          };
        })();
      });
      let serverMessages: LangChainMessage[] = [];
      const load = vi.fn(async () => ({ messages: serverMessages }));
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      onTestFinished(() => consoleError.mockRestore());
      const result = await renderWithCheckpoint(
        stream as unknown as LangGraphStreamCallback<LangChainMessage>,
        getCheckpointId,
        load,
      );
      await act(async () => {
        result.current.thread.append("question");
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      const question = result.current.thread.getState().messages[0]!;
      act(() => {
        void result.current.thread.getMessageById("answer").reload();
      });
      await waitFor(() => expect(getCheckpointId).toHaveBeenCalledTimes(1));
      act(() => {
        result.current.thread.append({
          role: "user",
          parentId: null,
          sourceId: question.id,
          content: [{ type: "text", text: "edited" }],
        });
      });
      await waitFor(() => expect(stream).toHaveBeenCalledTimes(2));

      serverMessages = [
        { type: "human", id: question.id, content: "question" },
        { type: "human", id: "server-note", content: "server note" },
        { type: "ai", id: "answer", content: "answer from server" },
      ];
      await settleOutsideAct(() => result.current.threads.reloadMainThread());
      expect(load).toHaveBeenCalledTimes(2);
      expect(textsOf(result.current).slice(0, 3)).toEqual([
        "question",
        "server note",
        "answer from server",
      ]);

      await act(async () => gate.resolve());
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );

      expect(textsOf(result.current)).toEqual([
        "question",
        "server note",
        "answer from server",
      ]);
      expect(consoleError).toHaveBeenCalled();
    });

    it("restores the original turn when an edit chained to a reload fails before its first event", async () => {
      const checkpoint = deferred<string | null>();
      const failure = new Error("chained edit refused");
      const stream = vi.fn(() => {
        const call = stream.mock.calls.length;
        return (async function* () {
          if (call === 2) throw failure;
          yield {
            event: "messages/complete",
            data: [{ type: "ai", id: "answer", content: "answer" }],
          };
        })();
      });
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      onTestFinished(() => consoleError.mockRestore());
      const result = await renderWithCheckpoint(
        stream as unknown as LangGraphStreamCallback<LangChainMessage>,
        () => checkpoint.promise,
      );
      await act(async () => {
        result.current.thread.append("question");
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      const [question, answer] = result.current.thread.getState().messages;

      act(() => {
        void result.current.thread.getMessageById(answer!.id).reload();
      });
      await waitFor(() =>
        expect(textsOf(result.current)).not.toContain("answer"),
      );
      act(() => {
        result.current.thread.append({
          role: "user",
          parentId: null,
          sourceId: question!.id,
          content: [{ type: "text", text: "edited question" }],
        });
      });
      await act(async () => checkpoint.resolve("cp-1"));
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );

      expect(stream).toHaveBeenCalledTimes(2);
      expect(textsOf(result.current)).toEqual(["question", "answer"]);
      expect(consoleError).toHaveBeenCalled();
    });

    it("restores the original turn when an edit follows a reload's checkpoint lookup", async () => {
      const gate = deferred<void>();
      const failure = new Error("chained edit refused");
      const stream = vi.fn(() => {
        const call = stream.mock.calls.length;
        return (async function* () {
          if (call === 2) await gate.promise;
          if (call === 3) throw failure;
          yield {
            event: "messages/complete",
            data: [{ type: "ai", id: "answer", content: "answer" }],
          };
        })();
      });
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      onTestFinished(() => consoleError.mockRestore());
      const result = await renderWithCheckpoint(
        stream as unknown as LangGraphStreamCallback<LangChainMessage>,
        async () => "cp-1",
      );
      await act(async () => {
        result.current.thread.append("question");
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      const [question, answer] = result.current.thread.getState().messages;

      act(() => {
        void result.current.thread.getMessageById(answer!.id).reload();
      });
      await waitFor(() => expect(stream).toHaveBeenCalledTimes(2));
      act(() => {
        result.current.thread.append({
          role: "user",
          parentId: null,
          sourceId: question!.id,
          content: [{ type: "text", text: "edited question" }],
        });
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      await act(async () => gate.resolve());

      expect(stream).toHaveBeenCalledTimes(3);
      expect(textsOf(result.current)).toEqual(["question", "answer"]);
      expect(consoleError).toHaveBeenCalled();
    });

    it("places a message added during a failing edit after the restored turn", async () => {
      const gate = deferred<void>();
      const failure = new Error("edit refused");
      const stream = vi.fn(() => {
        const call = stream.mock.calls.length;
        return (async function* () {
          if (call === 2) {
            await gate.promise;
            throw failure;
          }
          yield {
            event: "messages/complete",
            data: [{ type: "ai", id: "answer", content: "answer" }],
          };
        })();
      });
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      onTestFinished(() => consoleError.mockRestore());
      const result = await renderWithCheckpoint(
        stream as unknown as LangGraphStreamCallback<LangChainMessage>,
        async () => "cp-1",
      );
      await act(async () => {
        result.current.thread.append("question");
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      const question = result.current.thread.getState().messages[0]!;
      act(() => {
        result.current.thread.append({
          role: "user",
          parentId: null,
          sourceId: question.id,
          content: [{ type: "text", text: "edited question" }],
        });
      });
      await waitFor(() => expect(stream).toHaveBeenCalledTimes(2));
      await act(async () => {
        result.current.thread.append({
          role: "user",
          content: [{ type: "text", text: "later" }],
          startRun: false,
        });
      });
      await act(async () => gate.resolve());
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );

      expect(textsOf(result.current)).toEqual(["question", "answer", "later"]);
      expect(consoleError).toHaveBeenCalled();
    });

    it("restores the original turn when checkpoint lookup rejects", async () => {
      const failure = new Error("checkpoint lookup failed");
      const stream = vi.fn(async function* () {
        yield {
          event: "messages/complete",
          data: [{ type: "ai", id: "answer", content: "answer" }],
        };
      });
      const getCheckpointId = vi.fn().mockRejectedValue(failure);
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const result = await renderWithCheckpoint(
        stream as unknown as LangGraphStreamCallback<LangChainMessage>,
        getCheckpointId,
      );

      await act(async () => {
        result.current.thread.append("question");
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      const original = result.current.thread.getState().messages[0]!;
      act(() => {
        result.current.thread.append({
          role: "user",
          parentId: null,
          sourceId: original.id,
          content: [{ type: "text", text: "edited question" }],
        });
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );

      expect(getCheckpointId).toHaveBeenCalled();
      expect(stream).toHaveBeenCalledTimes(1);
      expect(textsOf(result.current)).toEqual(["question", "answer"]);
      expect(consoleError).toHaveBeenCalled();
      consoleError.mockRestore();
    });

    it("restores a plain reload and pending graph state after a pre-event refusal", async () => {
      const failure = new Error("reload refused before first event");
      const gate = deferred<void>();
      const stream = vi.fn((_messages: unknown, _config: unknown) => {
        const call = stream.mock.calls.length;
        return (async function* () {
          if (call === 2) {
            await gate.promise;
            throw failure;
          }
          yield {
            event: "messages/complete",
            data: [
              { type: "ai", id: `answer-${call}`, content: `answer ${call}` },
            ],
          };
        })();
      });
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const result = await renderWithCheckpoint(
        stream as unknown as LangGraphStreamCallback<LangChainMessage>,
        async () => "cp-1",
      );
      await act(async () => {
        result.current.thread.append("question");
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      const answer = result.current.thread.getState().messages[1]!;
      act(() => {
        (
          result.current.thread.getState().extras as {
            setState: (next: Record<string, unknown>) => void;
          }
        ).setState({ retry_state: "preserved" });
        void result.current.thread.getMessageById(answer.id).reload();
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(true),
      );
      await act(async () => gate.resolve());
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );

      expect(textsOf(result.current)).toEqual(["question", "answer 1"]);
      await act(async () => {
        result.current.thread.append("next");
      });
      await waitFor(() => expect(stream).toHaveBeenCalledTimes(3));
      expect(stream.mock.calls[2]![1]).toMatchObject({
        state: { retry_state: "preserved" },
      });
      consoleError.mockRestore();
    });

    it("restores interrupt run config and pending graph state after a plain send fails before its first event", async () => {
      const failure = new Error("plain send refused");
      const stream = vi.fn((_messages: unknown, _config: unknown) => {
        const call = stream.mock.calls.length;
        return (async function* () {
          if (call === 2) throw failure;
          if (call === 1) {
            yield {
              event: "updates",
              data: { __interrupt__: [{ value: "approval-needed" }] },
            };
          }
        })();
      });
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      onTestFinished(() => consoleError.mockRestore());
      const { result } = renderHook(() =>
        useLangGraphRuntime({
          stream:
            stream as unknown as LangGraphStreamCallback<LangChainMessage>,
        }),
      );
      const wrapper = wrapperFactory(result.current);
      const { result: controls } = renderHook(
        () => ({
          send: useLangGraphSend(),
          command: useLangGraphSendCommand(),
        }),
        { wrapper },
      );
      await act(async () => {
        controls.current.send([{ type: "human", content: "question" }], {
          runConfig: { configurable: { model_name: "configured-model" } },
        });
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      act(() => {
        (
          result.current.thread.getState().extras as {
            setState: (next: Record<string, unknown>) => void;
          }
        ).setState({ retry_state: "preserved" });
      });
      await act(async () => {
        result.current.thread.append("failed question");
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      await act(async () => {
        controls.current.command({ resume: "approved" });
      });
      await waitFor(() => expect(stream).toHaveBeenCalledTimes(3));

      expect(stream.mock.calls[2]![1]).toMatchObject({
        command: { resume: "approved" },
        runConfig: { configurable: { model_name: "configured-model" } },
        state: { retry_state: "preserved" },
      });
      expect(consoleError).toHaveBeenCalled();
    });

    it("restores an interrupt when a reload fails before React commits its clear", async () => {
      const failure = new Error("reload refused");
      const stream = vi.fn(() => {
        if (stream.mock.calls.length === 2) throw failure;
        return (async function* () {
          yield {
            event: "messages/complete",
            data: [{ type: "ai", id: "answer", content: "answer" }],
          };
          yield {
            event: "updates",
            data: { __interrupt__: [{ value: "approval-needed" }] },
          };
        })();
      });
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const threadListAdapter = {
        ...makeThreadListAdapter(),
        fetch: vi.fn(async () => ({
          status: "regular" as const,
          remoteId: "lg-thread-1",
          externalId: undefined,
        })),
      };
      const { result } = renderHook(() =>
        useLangGraphRuntime({
          stream:
            stream as unknown as LangGraphStreamCallback<LangChainMessage>,
          getCheckpointId: async () => "cp-1",
          unstable_threadListAdapter: threadListAdapter,
        }),
      );
      const wrapper = wrapperFactory(result.current);
      renderHook(() => useAuiState((s) => s.thread.isRunning), { wrapper });
      await settleOutsideAct(() =>
        result.current.threads.switchToThread("lg-thread-1"),
      );
      await act(async () => {
        result.current.thread.append("question");
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      const extras = () =>
        result.current.thread.getState().extras as {
          interrupt?: LangGraphInterruptState;
        };
      expect(extras().interrupt).toEqual({ value: "approval-needed" });

      act(() => {
        void result.current.thread.getMessageById("answer").reload();
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      expect(textsOf(result.current)).toEqual(["question", "answer"]);
      expect(extras().interrupt).toEqual({ value: "approval-needed" });
      expect(consoleError).toHaveBeenCalled();
      consoleError.mockRestore();
    });

    it("resumes late tool results using state captured before a failed reload clears it", async () => {
      const failure = new Error("reload refused");
      const stream = vi.fn((_messages: LangChainMessage[]) => {
        const call = stream.mock.calls.length;
        return (async function* () {
          if (call === 1) {
            yield {
              event: "messages/complete",
              data: [
                {
                  type: "ai",
                  id: "tool-answer",
                  content: "",
                  tool_calls: [
                    { id: "first-tool", name: "tool", args: {} },
                    { id: "second-tool", name: "tool", args: {} },
                  ],
                },
              ],
            };
          } else if (call === 2) {
            throw failure;
          }
        })();
      });
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const result = await renderWithCheckpoint(
        stream as unknown as LangGraphStreamCallback<LangChainMessage>,
        async () => "cp-1",
      );
      await act(async () => {
        result.current.thread.append("question");
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      const answer = result.current.thread.getMessageById("tool-answer");
      act(() => {
        answer.getMessagePartByToolCallId("first-tool").addToolResult(1);
      });
      expect(stream).toHaveBeenCalledTimes(1);

      act(() => {
        void result.current.thread.getMessageById("tool-answer").reload();
      });
      await waitFor(() => expect(stream).toHaveBeenCalledTimes(2));
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      act(() => {
        result.current.thread
          .getMessageById("tool-answer")
          .getMessagePartByToolCallId("second-tool")
          .addToolResult(2);
      });
      await waitFor(() => expect(stream).toHaveBeenCalledTimes(3));
      expect(stream.mock.calls[2]![0]).toMatchObject([
        { type: "tool", tool_call_id: "first-tool" },
        { type: "tool", tool_call_id: "second-tool" },
      ]);
      consoleError.mockRestore();
    });

    it("sends a late tool result after a failed reload drops a queued resume", async () => {
      const gate = deferred<void>();
      const failure = new Error("reload refused");
      const stream = vi.fn((_messages: LangChainMessage[]) => {
        const call = stream.mock.calls.length;
        return (async function* () {
          if (call === 1) {
            yield {
              event: "messages/complete",
              data: [
                {
                  type: "ai",
                  id: "tool-answer",
                  content: "",
                  tool_calls: [{ id: "late-tool", name: "tool", args: {} }],
                },
              ],
            };
          } else if (call === 2) {
            await gate.promise;
          } else if (call === 3) {
            throw failure;
          }
        })();
      });
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const result = await renderWithCheckpoint(
        stream as unknown as LangGraphStreamCallback<LangChainMessage>,
        async () => "cp-1",
      );
      const wrapper = wrapperFactory(result.current);
      const { result: send } = renderHook(() => useLangGraphSend(), {
        wrapper,
      });
      await act(async () => {
        result.current.thread.append("question");
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      act(() => {
        void send.current([{ type: "human", content: "background" }], {});
      });
      await waitFor(() => expect(stream).toHaveBeenCalledTimes(2));
      const addResult = () =>
        result.current.thread
          .getMessageById("tool-answer")
          .getMessagePartByToolCallId("late-tool")
          .addToolResult({ ok: true });
      act(addResult);

      act(() => {
        void result.current.thread.getMessageById("tool-answer").reload();
      });
      await act(async () => gate.resolve());
      await waitFor(() => expect(stream).toHaveBeenCalledTimes(3));
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      act(addResult);
      await waitFor(() => expect(stream).toHaveBeenCalledTimes(4));
      expect(stream.mock.calls[3]![0]).toMatchObject([
        { type: "tool", tool_call_id: "late-tool" },
      ]);
      consoleError.mockRestore();
    });

    it("prunes a failed edit's attachment cache after restoring the thread", async () => {
      const failure = new Error("edit refused");
      let editedId: string | undefined;
      const stream = vi.fn((messages: LangChainMessage[]) => {
        const call = stream.mock.calls.length;
        return (async function* () {
          if (call === 1) {
            yield {
              event: "messages/complete",
              data: [{ type: "ai", id: "answer", content: "answer" }],
            };
          } else if (call === 2) {
            editedId = messages[0]!.id;
            throw failure;
          } else {
            yield {
              event: "messages/complete",
              data: [{ type: "human", id: editedId, content: "replacement" }],
            };
          }
        })();
      });
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const result = await renderWithCheckpoint(
        stream as unknown as LangGraphStreamCallback<LangChainMessage>,
        async () => "cp-1",
      );
      await act(async () => {
        result.current.thread.append("question");
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      const original = result.current.thread.getState().messages[0]!;
      const attachment: CompleteAttachment = {
        id: "edit-attachment",
        type: "document",
        name: "draft.txt",
        status: { type: "complete" },
        content: [{ type: "text", text: "draft" }],
      };
      act(() => {
        void result.current.thread.append({
          role: "user",
          parentId: null,
          sourceId: original.id,
          content: [{ type: "text", text: "edited" }],
          attachments: [attachment],
        });
      });
      await waitFor(() => expect(stream).toHaveBeenCalledTimes(2));
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      expect(editedId).toBeDefined();
      await act(async () => {
        result.current.thread.append("next");
      });
      await waitFor(() => expect(stream).toHaveBeenCalledTimes(3));
      const replacement = result.current.thread.getMessageById(editedId!);
      expect(replacement.getState().attachments).toEqual([]);
      consoleError.mockRestore();
    });

    it("does not restore the old answer after a reload fails past its first chunk", async () => {
      const stream = vi.fn(() => {
        const call = stream.mock.calls.length;
        return (async function* () {
          yield {
            event: "messages/complete",
            data: [
              {
                type: "ai",
                id: `answer-${call}`,
                content: `answer ${call}`,
              },
            ],
          };
          if (call === 2) throw new Error("late failure");
        })();
      });
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const result = await renderWithCheckpoint(
        stream as unknown as LangGraphStreamCallback<LangChainMessage>,
        async () => "cp-1",
      );
      await act(async () => {
        result.current.thread.append("question");
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      act(() => {
        void result.current.thread.getMessageById("answer-1").reload();
      });
      await waitFor(() => expect(stream).toHaveBeenCalledTimes(2));
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      expect(textsOf(result.current)).toEqual(["question", "answer 2"]);
      expect(consoleError).toHaveBeenCalled();
      consoleError.mockRestore();
    });

    it("does not restore a reload snapshot when its stream is aborted", async () => {
      const gate = deferred<void>();
      const stream = vi.fn(() => {
        const call = stream.mock.calls.length;
        return (async function* () {
          if (call === 2) await gate.promise;
          yield {
            event: "messages/complete",
            data: [
              {
                type: "ai",
                id: `answer-${call}`,
                content: `answer ${call}`,
              },
            ],
          };
        })();
      });
      const { result } = renderHook(() =>
        useLangGraphRuntime({
          stream:
            stream as unknown as LangGraphStreamCallback<LangChainMessage>,
          getCheckpointId: async () => "cp-1",
          unstable_threadListAdapter: makeThreadListAdapter(),
          unstable_allowCancellation: true,
        }),
      );
      const wrapper = wrapperFactory(result.current);
      renderHook(() => useAuiState((s) => s.thread.isRunning), { wrapper });
      await settleOutsideAct(() =>
        result.current.threads.switchToThread("lg-thread-1"),
      );
      await act(async () => {
        result.current.thread.append("question");
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      act(() => {
        void result.current.thread.getMessageById("answer-1").reload();
      });
      await waitFor(() => expect(stream).toHaveBeenCalledTimes(2));
      await act(async () => {
        result.current.thread.cancelRun();
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      await act(async () => gate.resolve());
      expect(textsOf(result.current)).toEqual(["question"]);
    });

    it("re-registers staged messages after a staged resend fails before its first event", async () => {
      const failure = new Error("staged resend refused before first event");
      const gate = deferred<void>();
      const stream = vi.fn((_messages: unknown, _config: unknown) => {
        const call = stream.mock.calls.length;
        return (async function* () {
          if (call === 1) {
            await gate.promise;
            throw failure;
          }
          yield {
            event: "messages/complete",
            data: [{ type: "ai", id: "answer", content: "answer" }],
          };
        })();
      });
      const getCheckpointId = vi.fn(async () => "cp-1");
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const result = await renderWithCheckpoint(
        stream as unknown as LangGraphStreamCallback<LangChainMessage>,
        getCheckpointId,
      );
      await act(async () => {
        result.current.thread.append({
          role: "user",
          content: [{ type: "text", text: "staged one" }],
          startRun: false,
        });
        result.current.thread.append({
          role: "user",
          content: [{ type: "text", text: "staged two" }],
          startRun: false,
        });
      });
      const stagedMessages = result.current.thread.getState().messages;
      const parentId = stagedMessages[1]!.id;
      let failedRun!: Promise<void>;
      act(() => {
        failedRun = result.current.thread.startRun({
          parentId,
        }) as unknown as Promise<void>;
        failedRun.catch(() => {});
      });
      await waitFor(() => expect(stream).toHaveBeenCalledTimes(1));
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(true),
      );
      await act(async () => gate.resolve());
      await expect(failedRun).rejects.toBe(failure);
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      expect(textsOf(result.current)).toEqual(["staged one", "staged two"]);

      await act(async () => {
        await result.current.thread.startRun({ parentId });
      });
      await waitFor(() => expect(stream).toHaveBeenCalledTimes(2));
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      expect(stream.mock.calls[1]![0]).toMatchObject([
        { id: stagedMessages[0]!.id, content: "staged one" },
        { id: stagedMessages[1]!.id, content: "staged two" },
      ]);
      expect(stream.mock.calls[1]![1]).not.toHaveProperty("checkpointId");
      expect(getCheckpointId).not.toHaveBeenCalled();
      consoleError.mockRestore();
    });

    it("does not revive a message trimmed while a staged resend waits to fail", async () => {
      const gate = deferred<void>();
      const failure = new Error("staged resend refused");
      const stream = vi.fn((messages: LangChainMessage[]) => {
        if (stream.mock.calls.length === 1) {
          return (async function* () {
            await gate.promise;
            yield {
              event: "updates",
              data: {
                trim: {
                  messages: [
                    { type: "remove", id: messages[0]!.id, content: [] },
                  ],
                },
              },
            };
          })();
        }
        throw failure;
      });
      const consoleError = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const result = await renderWithCheckpoint(
        stream as unknown as LangGraphStreamCallback<LangChainMessage>,
        async () => "cp-1",
      );
      await act(async () => {
        result.current.thread.append({
          role: "user",
          content: [{ type: "text", text: "trimmed" }],
          startRun: false,
        });
      });
      const firstId = result.current.thread.getState().messages[0]!.id;
      let firstRun!: Promise<void>;
      act(() => {
        firstRun = result.current.thread.startRun({
          parentId: firstId,
        }) as unknown as Promise<void>;
      });
      await waitFor(() => expect(stream).toHaveBeenCalledTimes(1));
      await act(async () => {
        result.current.thread.append({
          role: "user",
          content: [{ type: "text", text: "kept" }],
          startRun: false,
        });
      });
      const secondId = result.current.thread.getState().messages[1]!.id;
      let secondRun!: Promise<void>;
      act(() => {
        secondRun = result.current.thread.startRun({
          parentId: secondId,
        }) as unknown as Promise<void>;
        secondRun.catch(() => {});
      });

      await act(async () => gate.resolve());
      await firstRun;
      await expect(secondRun).rejects.toBe(failure);
      expect(
        result.current.thread.getState().messages.map((m) => m.id),
      ).not.toContain(firstId);
      consoleError.mockRestore();
    });

    const stopReloadDuringLookup = async () => {
      const checkpoint = deferred<string | null>();
      const stream = vi.fn((_messages: unknown, _config: unknown) => {
        const call = stream.mock.calls.length;
        return (async function* () {
          yield {
            event: "messages/complete",
            data: [{ type: "ai", id: `a-${call}`, content: `answer ${call}` }],
          };
        })();
      });
      const { result } = renderHook(() =>
        useLangGraphRuntime({
          stream:
            stream as unknown as LangGraphStreamCallback<LangChainMessage>,
          getCheckpointId: () => checkpoint.promise,
          unstable_threadListAdapter: makeThreadListAdapter(),
          unstable_allowCancellation: true,
        }),
      );
      const wrapper = wrapperFactory(result.current);
      renderHook(() => useAuiState((s) => s.thread.isRunning), { wrapper });
      await settleOutsideAct(() =>
        result.current.threads.switchToThread("lg-thread-1"),
      );
      await act(async () => {
        result.current.thread.append("question");
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      const answer = result.current.thread
        .getState()
        .messages.find((m) => m.role === "assistant")!;

      act(() => {
        void result.current.thread.getMessageById(answer.id).reload();
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(true),
      );
      expect(
        result.current.thread
          .getState()
          .messages.filter((m) => m.role === "user")
          .map(getThreadMessageText),
      ).toEqual(["question"]);
      expect(textsOf(result.current)).not.toContain("answer 1");

      await act(async () => {
        result.current.thread.cancelRun();
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      await act(async () => {
        checkpoint.resolve("cp-1");
      });
      return { result, stream };
    };

    it("restores the thread when a reload is stopped while it looks up its checkpoint", async () => {
      const { result, stream } = await stopReloadDuringLookup();

      expect(stream).toHaveBeenCalledTimes(1);
      expect(textsOf(result.current)).toEqual(["question", "answer 1"]);
    });

    it("sends the next message after a stopped reload without a checkpoint", async () => {
      const { result, stream } = await stopReloadDuringLookup();

      await act(async () => {
        result.current.thread.append("next");
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      expect(stream).toHaveBeenCalledTimes(2);
      expect(stream.mock.calls[1]![0]).toMatchObject([
        { type: "human", content: "next" },
      ]);
      expect(stream.mock.calls[1]![1]).not.toHaveProperty("checkpointId");
      expect(textsOf(result.current)).toEqual([
        "question",
        "answer 1",
        "next",
        "answer 2",
      ]);
    });

    it("keeps a history load that lands while a reload looks up its checkpoint when Stop follows", async () => {
      const pendingLoad = deferred<LoadResult>();
      const checkpoint = deferred<string | null>();
      const stream = vi.fn((_messages: unknown, _config: unknown) => {
        const call = stream.mock.calls.length;
        return (async function* () {
          yield {
            event: "messages/complete",
            data: [{ type: "ai", id: `a-${call}`, content: `answer ${call}` }],
          };
        })();
      });
      const { result } = renderHook(() =>
        useLangGraphRuntime({
          stream:
            stream as unknown as LangGraphStreamCallback<LangChainMessage>,
          load: () => pendingLoad.promise,
          getCheckpointId: () => checkpoint.promise,
          unstable_threadListAdapter: makeThreadListAdapter(),
          unstable_allowCancellation: true,
        }),
      );
      const wrapper = wrapperFactory(result.current);
      renderHook(() => useAuiState((s) => s.thread.isRunning), { wrapper });
      await settleOutsideAct(() =>
        result.current.threads.switchToThread("lg-thread-1"),
      );
      await act(async () => {
        result.current.thread.append("question");
      });
      await waitFor(() =>
        expect(textsOf(result.current)).toContain("answer 1"),
      );
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      const answer = result.current.thread
        .getState()
        .messages.find((m) => m.role === "assistant")!;

      act(() => {
        void result.current.thread.getMessageById(answer.id).reload();
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(true),
      );
      await act(async () => {
        pendingLoad.resolve({
          messages: [{ id: "h-1", type: "human", content: "history" }],
        });
        await new Promise((resolve) => setTimeout(resolve, 20));
      });
      await act(async () => {
        result.current.thread.cancelRun();
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      await act(async () => {
        checkpoint.resolve("cp-1");
      });

      expect(stream).toHaveBeenCalledTimes(1);
      expect(textsOf(result.current)).toEqual([
        "history",
        "question",
        "answer 1",
      ]);
    });

    it("keeps an edit made while a reload looks up its checkpoint", async () => {
      const checkpoints: ReturnType<typeof deferred<string | null>>[] = [];
      const stream = vi.fn((_messages: unknown, _config: unknown) => {
        const call = stream.mock.calls.length;
        return (async function* () {
          yield {
            event: "messages/complete",
            data: [{ type: "ai", id: `a-${call}`, content: `answer ${call}` }],
          };
        })();
      });
      const { result } = renderHook(() =>
        useLangGraphRuntime({
          stream:
            stream as unknown as LangGraphStreamCallback<LangChainMessage>,
          getCheckpointId: () => {
            const checkpoint = deferred<string | null>();
            checkpoints.push(checkpoint);
            return checkpoint.promise;
          },
          unstable_threadListAdapter: makeThreadListAdapter(),
          unstable_enableMessageQueue: true,
        }),
      );
      const wrapper = wrapperFactory(result.current);
      renderHook(() => useAuiState((s) => s.thread.isRunning), { wrapper });
      await settleOutsideAct(() =>
        result.current.threads.switchToThread("lg-thread-1"),
      );
      await act(async () => {
        result.current.thread.append("question");
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      const [question, answer] = result.current.thread.getState().messages;

      act(() => {
        void result.current.thread.getMessageById(answer!.id).reload();
      });
      await waitFor(() => expect(checkpoints).toHaveLength(1));
      await act(async () => {
        result.current.thread.append({
          role: "user",
          parentId: null,
          sourceId: question!.id,
          content: [{ type: "text", text: "edited question" }],
        });
      });
      await act(async () => {
        checkpoints[0]!.resolve("cp-reload");
      });
      await waitFor(() => expect(checkpoints).toHaveLength(2));
      await act(async () => {
        checkpoints[1]!.resolve("cp-edit");
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );

      expect(stream).toHaveBeenCalledTimes(2);
      expect(stream.mock.calls[1]![1]).toMatchObject({
        checkpointId: "cp-edit",
      });
      expect(textsOf(result.current)).toEqual(["edited question", "answer 2"]);
    });

    it("runs a message queued during the checkpoint lookup after the edit", async () => {
      const checkpoint = deferred<string | null>();
      const events: string[] = [];
      const stream = vi.fn((_messages: unknown, _config: unknown) => {
        const call = stream.mock.calls.length;
        return (async function* () {
          events.push(`start ${call}`);
          yield {
            event: "messages/complete",
            data: [{ type: "ai", id: `a-${call}`, content: "answer" }],
          };
          events.push(`end ${call}`);
        })();
      });
      const { result } = renderHook(() =>
        useLangGraphRuntime({
          stream:
            stream as unknown as LangGraphStreamCallback<LangChainMessage>,
          getCheckpointId: () => checkpoint.promise,
          unstable_threadListAdapter: makeThreadListAdapter(),
          unstable_enableMessageQueue: true,
        }),
      );
      const wrapper = wrapperFactory(result.current);
      const { result: auiResult } = renderHook(() => useAui(), { wrapper });
      await settleOutsideAct(() =>
        result.current.threads.switchToThread("lg-thread-1"),
      );

      await act(async () => {
        result.current.thread.append("question");
      });
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      const original = result.current.thread
        .getState()
        .messages.find((m) => m.role === "user")!;

      await act(async () => {
        result.current.thread.append({
          role: "user",
          parentId: null,
          sourceId: original.id,
          content: [{ type: "text", text: "edited question" }],
        });
      });
      expect(result.current.thread.getState().isRunning).toBe(true);

      await act(async () => {
        auiResult.current.composer.setText("follow-up");
        auiResult.current.composer.send();
      });
      expect(stream).toHaveBeenCalledTimes(1);

      await act(async () => {
        checkpoint.resolve("cp-1");
      });
      await waitFor(() => expect(stream).toHaveBeenCalledTimes(3));
      await waitFor(() =>
        expect(result.current.thread.getState().isRunning).toBe(false),
      );
      expect(stream.mock.calls[1]![0]).toMatchObject([
        { type: "human", content: "edited question" },
      ]);
      expect(stream.mock.calls[1]![1]).toMatchObject({ checkpointId: "cp-1" });
      expect(stream.mock.calls[2]![0]).toMatchObject([
        { type: "human", content: "follow-up" },
      ]);
      expect(events).toEqual([
        "start 1",
        "end 1",
        "start 2",
        "end 2",
        "start 3",
        "end 3",
      ]);
    });
  });
});
