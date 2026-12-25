import { describe, it, expect, onTestFinished, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

import {
  useLangGraphMessages,
  useLangGraphMessagesInternal,
  type LangGraphStreamCallback,
} from "./useLangGraphMessages";
import { getServerMessageId } from "./LangGraphMessageAccumulator";
import { appendLangChainChunk } from "./appendLangChainChunk";
import type {
  LangChainMessage,
  LangChainMessageChunk,
  LangGraphTupleMetadata,
  MessageContentImageUrl,
  MessageContentText,
  UIMessage,
} from "./types";
import { mockStreamCallbackFactory } from "./testUtils";

const metadataEvent = {
  event: "metadata",
  data: {
    thread_id: "123",
    run_attempt: 1,
  },
};

describe("useLangGraphMessages", {}, () => {
  it("processes chunks correctly", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "",
            additional_kwargs: {},
            response_metadata: { model_name: "claude-sonnet-4-6" },
            type: "AIMessageChunk",
            name: null,
            tool_calls: [],
            invalid_tool_calls: [],
            tool_call_chunks: [],
          },
          {
            run_attempt: 1,
          },
        ],
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage(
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
      expect(result.current.messages.length).toEqual(2);
      expect(result.current.messages[0]!.type).toEqual("human");
      expect(result.current.messages[1]!.type).toEqual("ai");
      expect(result.current.messages[1]!.content).toEqual("");
    });
  });

  it("appends chunks w/ same id", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "",
            additional_kwargs: {},
            response_metadata: { model_name: "claude-sonnet-4-6" },
            type: "AIMessageChunk",
            name: null,
            tool_calls: [],
            invalid_tool_calls: [],
            tool_call_chunks: [],
          },
          {
            run_attempt: 1,
          },
        ],
      },
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "Hello!",
            additional_kwargs: {},
            response_metadata: { model_name: "claude-sonnet-4-6" },
            type: "AIMessageChunk",
            name: null,
            tool_calls: [],
            invalid_tool_calls: [],
            tool_call_chunks: [],
          },
          {
            run_attempt: 1,
          },
        ],
      },
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: " How may I assist you today?",
            additional_kwargs: {},
            response_metadata: { model_name: "claude-sonnet-4-6" },
            type: "AIMessageChunk",
            name: null,
            tool_calls: [],
            invalid_tool_calls: [],
            tool_call_chunks: [],
          },
          {
            run_attempt: 1,
          },
        ],
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage(
        [
          {
            type: "human",
            content: "Hello!",
          },
        ],
        {},
      );
    });

    await waitFor(() => {
      expect(result.current.messages.length).toEqual(2);
      expect(result.current.messages[0]!.type).toEqual("human");
      expect(result.current.messages[1]!.type).toEqual("ai");
      expect(
        (result.current.messages[1]!.content[0] as MessageContentText).type,
      ).toEqual("text");
      expect(
        (result.current.messages[1]!.content[0] as MessageContentText).text,
      ).toEqual("Hello! How may I assist you today?");
    });
  });

  it("separates chunks w/ different ids", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "",
            additional_kwargs: {},
            response_metadata: { model_name: "claude-sonnet-4-6" },
            type: "AIMessageChunk",
            name: null,
            tool_calls: [],
            invalid_tool_calls: [],
            tool_call_chunks: [],
          },
          {
            run_attempt: 1,
          },
        ],
      },
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "Hello!",
            additional_kwargs: {},
            response_metadata: { model_name: "claude-sonnet-4-6" },
            type: "AIMessageChunk",
            name: null,
            tool_calls: [],
            invalid_tool_calls: [],
            tool_call_chunks: [],
          },
          {
            run_attempt: 1,
          },
        ],
      },
      {
        event: "messages",
        data: [
          {
            id: "run-2",
            content: " How may I assist you today?",
            additional_kwargs: {},
            response_metadata: { model_name: "claude-sonnet-4-6" },
            type: "AIMessageChunk",
            name: null,
            tool_calls: [],
            invalid_tool_calls: [],
            tool_call_chunks: [],
          },
          {
            run_attempt: 1,
          },
        ],
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage(
        [
          {
            type: "human",
            content: "Hello!",
          },
        ],
        {},
      );
    });

    await waitFor(() => {
      expect(result.current.messages.length).toEqual(3);
      expect(result.current.messages[0]!.type).toEqual("human");
      expect(result.current.messages[1]!.type).toEqual("ai");
      expect(result.current.messages[2]!.type).toEqual("ai");
      expect(
        (result.current.messages[1]!.content[0] as MessageContentText).type,
      ).toEqual("text");
      expect(
        (result.current.messages[1]!.content[0] as MessageContentText).text,
      ).toEqual("Hello!");
      expect(result.current.messages[2]!.content as string).toEqual(
        " How may I assist you today?",
      );
    });
  });

  it("handles a mix of text and image chunks - start with text", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "",
            additional_kwargs: {},
            response_metadata: { model_name: "claude-sonnet-4-6" },
            type: "AIMessageChunk",
            name: null,
            tool_calls: [],
            invalid_tool_calls: [],
            tool_call_chunks: [],
          },
          {
            run_attempt: 1,
          },
        ],
      },
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "Hello!",
            additional_kwargs: {},
            response_metadata: { model_name: "claude-sonnet-4-6" },
            type: "AIMessageChunk",
            name: null,
            tool_calls: [],
            invalid_tool_calls: [],
            tool_call_chunks: [],
          },
          {
            run_attempt: 1,
          },
        ],
      },
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: " How may I assist you today?",
            additional_kwargs: {},
            response_metadata: { model_name: "claude-sonnet-4-6" },
            type: "AIMessageChunk",
            name: null,
            tool_calls: [],
            invalid_tool_calls: [],
            tool_call_chunks: [],
          },
          {
            run_attempt: 1,
          },
        ],
      },
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: [
              {
                type: "image_url",
                image_url: { url: "https://example.com/image.png" },
              },
            ],
            type: "AIMessageChunk",
            name: null,
            tool_calls: [],
            invalid_tool_calls: [],
            tool_call_chunks: [],
          },
          {
            run_attempt: 1,
          },
        ],
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage(
        [
          {
            type: "human",
            content: "Hello!",
          },
        ],
        {},
      );
    });

    await waitFor(() => {
      expect(result.current.messages.length).toEqual(2);
      expect(result.current.messages[0]!.type).toEqual("human");
      expect(result.current.messages[1]!.type).toEqual("ai");
      expect(
        (result.current.messages[1]!.content[0] as MessageContentText).type,
      ).toEqual("text");
      expect(
        (result.current.messages[1]!.content[0] as MessageContentText).text,
      ).toEqual("Hello! How may I assist you today?");
      expect(
        (result.current.messages[1]!.content[1] as MessageContentImageUrl).type,
      ).toEqual("image_url");
      const imageChunkContent = result.current.messages[1]!
        .content[1] as MessageContentImageUrl;
      expect(typeof imageChunkContent.image_url).toEqual("object");
      expect(
        (
          (result.current.messages[1]!.content[1] as MessageContentImageUrl)
            .image_url as { url: string }
        ).url,
      ).toEqual("https://example.com/image.png");
    });
  });

  it("handles a mix of text and image chunks - start with image", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: [
              {
                type: "image_url",
                image_url: { url: "https://example.com/image.png" },
              },
            ],
            type: "AIMessageChunk",
            name: null,
            tool_calls: [],
            invalid_tool_calls: [],
            tool_call_chunks: [],
          },
          {
            run_attempt: 1,
          },
        ],
      },
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "",
            additional_kwargs: {},
            response_metadata: { model_name: "claude-sonnet-4-6" },
            type: "AIMessageChunk",
            name: null,
            tool_calls: [],
            invalid_tool_calls: [],
            tool_call_chunks: [],
          },
          {
            run_attempt: 1,
          },
        ],
      },
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "Hello!",
            additional_kwargs: {},
            response_metadata: { model_name: "claude-sonnet-4-6" },
            type: "AIMessageChunk",
            name: null,
            tool_calls: [],
            invalid_tool_calls: [],
            tool_call_chunks: [],
          },
          {
            run_attempt: 1,
          },
        ],
      },
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: " How may I assist you today?",
            additional_kwargs: {},
            response_metadata: { model_name: "claude-sonnet-4-6" },
            type: "AIMessageChunk",
            name: null,
            tool_calls: [],
            invalid_tool_calls: [],
            tool_call_chunks: [],
          },
          {
            run_attempt: 1,
          },
        ],
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage(
        [
          {
            type: "human",
            content: "Hello!",
          },
        ],
        {},
      );
    });

    await waitFor(() => {
      expect(result.current.messages.length).toEqual(2);
      expect(result.current.messages[0]!.type).toEqual("human");
      expect(result.current.messages[1]!.type).toEqual("ai");
      expect(
        (result.current.messages[1]!.content[0] as MessageContentImageUrl).type,
      ).toEqual("image_url");
      const imageChunkContent = result.current.messages[1]!
        .content[0] as MessageContentImageUrl;
      expect(typeof imageChunkContent.image_url).toEqual("object");
      expect(
        (
          (result.current.messages[1]!.content[0] as MessageContentImageUrl)
            .image_url as { url: string }
        ).url,
      ).toEqual("https://example.com/image.png");
      expect(
        (result.current.messages[1]!.content[1] as MessageContentText).type,
      ).toEqual("text");
      expect(
        (result.current.messages[1]!.content[1] as MessageContentText).text,
      ).toEqual("Hello! How may I assist you today?");
    });
  });

  it("processes a mix of chunks and messages", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "",
            additional_kwargs: {},
            response_metadata: { model_name: "claude-sonnet-4-6" },
            type: "AIMessageChunk",
            name: null,
            tool_calls: [],
            invalid_tool_calls: [],
            tool_call_chunks: [],
          },
          {
            run_attempt: 1,
          },
        ],
      },
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "Hello!",
            additional_kwargs: {},
            response_metadata: { model_name: "claude-sonnet-4-6" },
            type: "AIMessageChunk",
            name: null,
            tool_calls: [],
            invalid_tool_calls: [],
            tool_call_chunks: [],
          },
          {
            run_attempt: 1,
          },
        ],
      },
      {
        event: "messages/complete",
        data: [
          {
            id: "run-2",
            content: [{ type: "text", text: "How may I assist you today?" }],
            additional_kwargs: {},
            response_metadata: { model_name: "claude-sonnet-4-6" },
            type: "ai",
            name: null,
            tool_calls: [],
            invalid_tool_calls: [],
            tool_call_chunks: [],
          },
        ],
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage(
        [
          {
            type: "human",
            content: "Hello!",
          },
        ],
        {},
      );
    });

    await waitFor(() => {
      expect(result.current.messages.length).toEqual(3);
      expect(result.current.messages[0]!.type).toEqual("human");
      expect(result.current.messages[1]!.type).toEqual("ai");
      expect(result.current.messages[2]!.type).toEqual("ai");
      expect(
        (result.current.messages[1]!.content[0] as MessageContentText).type,
      ).toEqual("text");
      expect(
        (result.current.messages[1]!.content[0] as MessageContentText).text,
      ).toEqual("Hello!");
      expect(
        (result.current.messages[2]!.content[0] as MessageContentText).text,
      ).toEqual("How may I assist you today?");
    });
  });

  it("updates AI message status when error event is received", async () => {
    const errorData = {
      error: "BadRequestError",
      message:
        "Error code: 400 - {'error': {'message': 'Invalid parameter...'}}",
    };

    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "ai-msg-1",
            content: "I'll help you with",
            type: "AIMessageChunk",
            tool_call_chunks: [],
          },
          { run_attempt: 1 },
        ],
      },
      {
        event: "error",
        data: errorData,
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage(
        [{ type: "human", content: "Help me with a task" }],
        {},
      );
    });

    await waitFor(() => {
      expect(result.current.messages).toHaveLength(2);

      const humanMessage = result.current.messages[0]!;
      const aiMessage = result.current.messages[1]!;

      expect(humanMessage.type).toBe("human");

      if (aiMessage.type === "ai") {
        expect(aiMessage.id).toBe("ai-msg-1");

        expect((aiMessage as Record<string, unknown>).status).toEqual({
          type: "incomplete",
          reason: "error",
          error: errorData,
        });

        expect(aiMessage.content).toBe("I'll help you with");
      } else {
        throw new Error("Expected AI message");
      }
    });
  });

  it("ensures consistent message IDs in accumulator", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([metadataEvent]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    // Test that messages without IDs get properly assigned IDs
    act(() => {
      result.current.sendMessage(
        [
          {
            type: "human" as const,
            content: "Test message without ID",
            // Note: no id field provided
          },
        ],
        {},
      );
    });

    await waitFor(() => {
      expect(result.current.messages).toHaveLength(1);
      const message = result.current.messages[0]!;
      expect(message.id).toBeDefined();
      expect(message.id).not.toHaveLength(0);
    });
  });

  it("replaces messages with full list from updates event", async () => {
    const initialHumanMessage = {
      id: "user-1",
      type: "human" as const,
      content: "initial user message",
    };

    const manuallyAddedAIMessage = {
      id: "ai-1",
      type: "ai" as const,
      content: "This is a manually added message from an Updates event",
    };

    const updatedMessagesFromBackend = [
      initialHumanMessage,
      manuallyAddedAIMessage,
    ];

    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "updates",
        data: {
          messages: updatedMessagesFromBackend,
        },
      },
      {
        event: "messages",
        data: [
          {
            id: "ai-2",
            content: "This is a streamed AI response",
            type: "AIMessageChunk",
          },
          { run_attempt: 1 },
        ],
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage([initialHumanMessage], {});
    });

    await waitFor(() => {
      expect(result.current.messages).toHaveLength(3);
      expect(result.current.messages[0]!.id).toEqual("user-1");
      expect(result.current.messages[1]!.id).toEqual("ai-1");
      expect(result.current.messages[1]!.content).toEqual(
        "This is a manually added message from an Updates event",
      );
      expect(result.current.messages[2]!.id).toEqual("ai-2");
      expect(result.current.messages[2]!.content).toEqual(
        "This is a streamed AI response",
      );
    });
  });

  it("keeps streaming after updates events with null or primitive payloads", async () => {
    const capturedUpdates: unknown[] = [];
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      { event: "updates", data: null },
      { event: "updates", data: "not-an-object" },
      {
        event: "messages",
        data: [
          {
            id: "ai-2",
            content: "This is a streamed AI response",
            type: "AIMessageChunk",
          },
          { run_attempt: 1 },
        ],
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
        eventHandlers: {
          onUpdates: (updates) => {
            capturedUpdates.push(updates);
          },
        },
      }),
    );

    act(() => {
      result.current.sendMessage(
        [{ id: "user-1", type: "human" as const, content: "hi" }],
        {},
      );
    });

    await waitFor(() => {
      expect(result.current.messages).toHaveLength(2);
      expect(result.current.messages[1]!.id).toEqual("ai-2");
    });
    expect(capturedUpdates).toEqual([null, "not-an-object"]);
  });

  it("keeps the active interrupt when a null updates payload arrives", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      { event: "updates", data: { __interrupt__: [{ value: "approve?" }] } },
      { event: "updates", data: null },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    await act(async () => {
      await result.current.sendMessage(
        [{ id: "user-1", type: "human" as const, content: "hi" }],
        {},
      );
    });

    expect(result.current.interrupt).toEqual({ value: "approve?" });
  });

  it("keeps the run's interrupt when a parallel task reports after it", async () => {
    const stream = vi.fn(async function* (
      _messages: unknown,
      config: { command?: unknown },
    ) {
      if (config.command) {
        yield { event: "updates", data: { tool: { messages: [] } } };
        return;
      }
      yield {
        event: "updates",
        data: { __interrupt__: [{ id: "int-1", value: "approve?" }] },
      };
      yield { event: "updates", data: { tool: { messages: [] } } };
    });

    const { result } = renderHook(() =>
      useLangGraphMessages({ stream, appendMessage: appendLangChainChunk }),
    );

    await act(async () => {
      await result.current.sendMessage(
        [{ id: "user-1", type: "human" as const, content: "hi" }],
        {},
      );
    });

    expect(result.current.interrupt).toEqual({
      id: "int-1",
      value: "approve?",
    });

    await act(async () => {
      await result.current.sendMessage([], { command: { resume: "yes" } });
    });

    expect(result.current.interrupt).toBeUndefined();
  });

  it("keeps streaming after messages events with null payloads", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    onTestFinished(() => warnSpy.mockRestore());
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      { event: "messages/partial", data: null },
      { event: "messages", data: null },
      {
        event: "messages",
        data: [
          {
            id: "ai-2",
            content: "This is a streamed AI response",
            type: "AIMessageChunk",
          },
          { run_attempt: 1 },
        ],
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage(
        [{ id: "user-1", type: "human" as const, content: "hi" }],
        {},
      );
    });

    await waitFor(() => {
      expect(result.current.messages).toHaveLength(2);
      expect(result.current.messages[1]!.id).toEqual("ai-2");
    });
    expect(warnSpy).toHaveBeenCalledWith(
      "Received invalid messages payload:",
      null,
    );
    expect(warnSpy).toHaveBeenCalledWith(
      "Received invalid messages tuple format:",
      null,
    );
  });

  it("keeps streamed text when a messages tuple has malformed tool lists", async () => {
    const stream = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "ai-1",
            type: "AIMessageChunk",
            content: "hello",
            tool_call_chunks: {},
            tool_calls: "bad",
          },
          {},
        ],
      },
    ]);
    const { result } = renderHook(() =>
      useLangGraphMessages({ stream, appendMessage: appendLangChainChunk }),
    );
    await act(async () => {
      await result.current.sendMessage(
        [{ id: "human-1", type: "human", content: "hi" }],
        {},
      );
    });
    expect(result.current.messages[1]).toEqual({
      id: "ai-1",
      type: "ai",
      content: "hello",
    });
  });

  it("keeps completed tool arguments when a full ai tuple has malformed chunks", async () => {
    const call = { id: "t", name: "lookup", args: { q: "weather" } };
    const stream = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "ai-1",
            type: "AIMessageChunk",
            content: "",
            tool_call_chunks: [
              { index: 0, id: "t", name: "lookup", args: '{"q":' },
            ],
          },
          {},
        ],
      },
      {
        event: "messages",
        data: [
          {
            id: "ai-1",
            type: "ai",
            content: "done",
            tool_call_chunks: {},
            tool_calls: [call],
          },
          {},
        ],
      },
    ]);
    const { result } = renderHook(() =>
      useLangGraphMessages({ stream, appendMessage: appendLangChainChunk }),
    );
    await act(async () => {
      await result.current.sendMessage(
        [{ id: "human-1", type: "human", content: "hi" }],
        {},
      );
    });
    expect(result.current.messages[1]).toMatchObject({
      content: "done",
      tool_calls: [call],
    });
  });

  it("does not latch the tuple mode on a malformed messages event", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    onTestFinished(() => warnSpy.mockRestore());
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      { event: "messages", data: null },
      {
        event: "values",
        data: {
          messages: [{ id: "ai-1", type: "ai" as const, content: "first" }],
        },
      },
      {
        event: "values",
        data: {
          messages: [
            { id: "ai-1", type: "ai" as const, content: "first second" },
          ],
        },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    await act(async () => {
      await result.current.sendMessage(
        [{ id: "user-1", type: "human" as const, content: "hi" }],
        {},
      );
    });

    expect(result.current.messages.map((m) => m.content)).toEqual([
      "first second",
    ]);
  });

  it("keeps the last valid values snapshot when a malformed one follows", async () => {
    const capturedValues: unknown[] = [];
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      { event: "values", data: null },
      { event: "values", data: { step: 1 } },
      { event: "values", data: null },
      { event: "values", data: 42 },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
        eventHandlers: {
          onValues: (values) => {
            capturedValues.push(values);
          },
        },
      }),
    );

    await act(async () => {
      await result.current.sendMessage(
        [{ id: "user-1", type: "human" as const, content: "hi" }],
        {},
      );
    });

    expect(result.current.values).toEqual({ step: 1 });
    expect(capturedValues).toEqual([null, { step: 1 }, null, 42]);
  });

  it("does not replace tuple-accumulated messages with updates snapshots", async () => {
    const initialHumanMessage = {
      id: "user-1",
      type: "human" as const,
      content: "Search now",
    };

    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "Looking that up...",
            type: "AIMessageChunk",
            tool_call_chunks: [],
          },
          { run_attempt: 1 },
        ],
      },
      {
        event: "messages",
        data: [
          {
            id: "tool-msg-1",
            type: "tool",
            content: '{"success":true}',
            name: "cached_search_web",
            tool_call_id: "tool-1",
            status: "success",
          },
          { run_attempt: 1 },
        ],
      },
      {
        event: "updates",
        data: {
          messages: [
            initialHumanMessage,
            {
              id: "run-1",
              type: "ai" as const,
              content: "Looking that up...",
            },
          ],
        },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage([initialHumanMessage], {});
    });

    await waitFor(() => {
      expect(result.current.messages).toHaveLength(3);
      const toolMessage = result.current.messages[2]!;
      expect(toolMessage.type).toBe("tool");
      if (toolMessage.type !== "tool") {
        throw new Error("Expected tool message");
      }

      expect(toolMessage.id).toBe("tool-msg-1");
      expect(toolMessage.tool_call_id).toBe("tool-1");
      expect(toolMessage.content).toBe('{"success":true}');
    });
  });

  it("fires onMessageChunk callback with chunk and metadata", async () => {
    const chunksCaptured: Array<{
      chunk: LangChainMessageChunk;
      metadata: LangGraphTupleMetadata;
    }> = [];

    const tupleMetadata = {
      langgraph_step: 1,
      langgraph_node: "agent",
      ls_model_name: "claude-sonnet-4-6",
    };

    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "Hello!",
            type: "AIMessageChunk",
            tool_call_chunks: [],
          },
          tupleMetadata,
        ],
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
        eventHandlers: {
          onMessageChunk: (chunk, metadata) => {
            chunksCaptured.push({ chunk, metadata });
          },
        },
      }),
    );

    act(() => {
      result.current.sendMessage([{ type: "human", content: "Hi" }], {});
    });

    await waitFor(() => {
      expect(chunksCaptured).toHaveLength(1);
      expect(chunksCaptured[0]!.chunk.type).toBe("AIMessageChunk");
      expect(chunksCaptured[0]!.chunk.content).toBe("Hello!");
      expect(chunksCaptured[0]!.metadata).toEqual(tupleMetadata);
    });
  });

  it("accumulates metadata per message ID across chunks", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "Hello",
            type: "AIMessageChunk",
            tool_call_chunks: [],
          },
          {
            langgraph_step: 1,
            langgraph_node: "agent",
          },
        ],
      },
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: " world!",
            type: "AIMessageChunk",
            tool_call_chunks: [],
          },
          {
            langgraph_step: 1,
            ls_model_name: "claude-sonnet-4-6",
          },
        ],
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage([{ type: "human", content: "Hi" }], {});
    });

    await waitFor(() => {
      expect(result.current.messages).toHaveLength(2);
      const metadata = result.current.messageMetadata.get("run-1");
      expect(metadata).toBeDefined();
      expect(metadata!.langgraph_step).toBe(1);
      expect(metadata!.langgraph_node).toBe("agent");
      expect(metadata!.ls_model_name).toBe("claude-sonnet-4-6");
    });
  });

  it("reports the stored tuple message for interleaved chunks and generated ids", async () => {
    const reported: LangChainMessage[] = [];
    const stream = mockStreamCallbackFactory([
      {
        event: "messages",
        data: [{ type: "ai", id: "first", content: "Hel" }],
      },
      {
        event: "messages",
        data: [{ type: "ai", content: "other" }, { step: 1 }],
      },
      {
        event: "messages",
        data: [{ type: "ai", id: "first", content: "lo" }, {}],
      },
    ]);
    const { result } = renderHook(() =>
      useLangGraphMessagesInternal<LangChainMessage>({
        stream,
        appendMessage: appendLangChainChunk,
        onMessages: (messages) => reported.push(...messages),
      }),
    );

    await act(() => result.current.sendMessage([], {}));

    const [first, other] = result.current.messages;
    expect(first).toMatchObject({
      id: "first",
      content: [{ type: "text", text: "Hello" }],
    });
    expect(reported[2]).toBe(first);
    expect(other).toMatchObject({
      id: expect.any(String),
      type: "ai",
      content: "other",
    });
    expect(reported[1]).toBe(other);
    expect(getServerMessageId(other!)).toBeUndefined();
    expect(result.current.messageMetadata.get(other!.id!)).toEqual({ step: 1 });
  });

  it("keeps the published metadata map across unchanged tuples and final reconciliation", async () => {
    let resume!: () => void;
    const gate = new Promise<void>((resolve) => {
      resume = resolve;
    });
    const stream = async function* () {
      const chunk = { type: "ai", id: "ai-1", content: "a" };
      yield { event: "messages", data: [chunk, { step: 1, tags: ["agent"] }] };
      await gate;
      yield { event: "messages", data: [chunk, { tags: ["agent"] }] };
      yield { event: "messages", data: [chunk] };
      yield {
        event: "values",
        data: { messages: [{ ...chunk, content: "aaa" }] },
      };
    };
    const { result } = renderHook(() =>
      useLangGraphMessages({ stream, appendMessage: appendLangChainChunk }),
    );
    let run!: Promise<void>;
    act(() => {
      run = result.current.sendMessage([], {});
    });
    await waitFor(() =>
      expect(result.current.messageMetadata.get("ai-1")).toEqual({
        step: 1,
        tags: ["agent"],
      }),
    );
    const metadata = result.current.messageMetadata;
    await act(async () => {
      resume();
      await run;
    });

    expect(result.current.messageMetadata).toBe(metadata);
    expect(result.current.messages[0]?.content).toBe("aaa");
  });

  it("fires onUpdates callback", async () => {
    let capturedUpdates: unknown;

    const updatesData = {
      messages: [
        { id: "user-1", type: "human" as const, content: "hi" },
        { id: "ai-1", type: "ai" as const, content: "hello" },
      ],
    };

    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "updates",
        data: updatesData,
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
        eventHandlers: {
          onUpdates: (data) => {
            capturedUpdates = data;
          },
        },
      }),
    );

    act(() => {
      result.current.sendMessage([{ type: "human", content: "hi" }], {});
    });

    await waitFor(() => {
      expect(capturedUpdates).toEqual(updatesData);
    });
  });

  it("fires onValues callback", async () => {
    let capturedValues: unknown;

    const valuesData = {
      messages: [{ id: "ai-1", type: "ai", content: "result" }],
    };

    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "values",
        data: valuesData,
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
        eventHandlers: {
          onValues: (data) => {
            capturedValues = data;
          },
        },
      }),
    );

    act(() => {
      result.current.sendMessage([{ type: "human", content: "hi" }], {});
    });

    await waitFor(() => {
      expect(capturedValues).toEqual(valuesData);
    });
  });

  it("passes checkpointId through to stream callback", async () => {
    const streamSpy = vi
      .fn()
      .mockImplementation(mockStreamCallbackFactory([metadataEvent]));

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: streamSpy,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage(
        [{ type: "human", content: "edited message" }],
        { checkpointId: "cp-123" },
      );
    });

    await waitFor(() => {
      expect(streamSpy).toHaveBeenCalledTimes(1);
      const config = streamSpy.mock.calls[0]![1];
      expect(config.checkpointId).toBe("cp-123");
    });
  });

  it("uses fresh messages after setMessages", async () => {
    const streamSpy = vi
      .fn()
      .mockImplementation(mockStreamCallbackFactory([metadataEvent]));

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: streamSpy,
        appendMessage: appendLangChainChunk,
      }),
    );

    // First: send a message to populate state
    act(() => {
      result.current.sendMessage(
        [{ id: "h1", type: "human", content: "first" }],
        {},
      );
    });

    await waitFor(() => {
      expect(result.current.messages).toHaveLength(1);
      expect(result.current.messages[0]!.id).toBe("h1");
    });

    // Simulate truncation (like onEdit does) then immediately send
    act(() => {
      result.current.setMessages([]);
      result.current.sendMessage(
        [{ id: "h2", type: "human", content: "edited" }],
        {},
      );
    });

    await waitFor(() => {
      // After truncation + send, should only have the new message
      expect(result.current.messages).toHaveLength(1);
      expect(result.current.messages[0]!.id).toBe("h2");
      expect(result.current.messages[0]!.content).toBe("edited");
    });
  });

  it("passes checkpointId alongside other config fields", async () => {
    const streamSpy = vi
      .fn()
      .mockImplementation(mockStreamCallbackFactory([metadataEvent]));

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: streamSpy,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage([{ type: "human", content: "test" }], {
        checkpointId: "cp-456",
        command: { resume: "yes" },
        runConfig: { model: "gpt-6-luna" },
      });
    });

    await waitFor(() => {
      expect(streamSpy).toHaveBeenCalledTimes(1);
      const config = streamSpy.mock.calls[0]![1];
      expect(config.checkpointId).toBe("cp-456");
      expect(config.command).toEqual({ resume: "yes" });
      expect(config.runConfig).toEqual({ model: "gpt-6-luna" });
      expect(config.abortSignal).toBeInstanceOf(AbortSignal);
      expect(typeof config.initialize).toBe("function");
    });
  });

  it("aborts the active stream when the hook unmounts", async () => {
    let runSignal: AbortSignal | undefined;
    let resolveStarted!: () => void;
    const started = new Promise<void>((resolve) => {
      resolveStarted = resolve;
    });
    const streamSpy = vi.fn().mockImplementation(async (_messages, config) => {
      runSignal = config.abortSignal;
      resolveStarted();
      async function* streamResponse() {
        await new Promise<void>((resolve) => {
          config.abortSignal.addEventListener("abort", resolve, {
            once: true,
          });
        });
      }
      return streamResponse();
    });

    const { result, unmount } = renderHook(() =>
      useLangGraphMessages({
        stream: streamSpy,
        appendMessage: appendLangChainChunk,
      }),
    );

    let sendMessagePromise!: Promise<void>;
    act(() => {
      sendMessagePromise = result.current.sendMessage(
        [{ type: "human", content: "unmount me" }],
        {},
      );
    });
    await started;

    unmount();
    await act(async () => {});

    expect(runSignal?.aborted).toBe(true);
    await expect(sendMessagePromise).resolves.toBeUndefined();
  });

  it("swallows AbortError when stream is cancelled", async () => {
    const streamSpy = vi.fn().mockImplementation(async (_messages, config) => {
      async function* streamResponse() {
        await new Promise<void>((_resolve, reject) => {
          const onAbort = () => {
            const abortError = new Error("The operation was aborted.");
            abortError.name = "AbortError";
            reject(abortError);
          };

          if (config.abortSignal.aborted) {
            onAbort();
            return;
          }

          config.abortSignal.addEventListener("abort", onAbort, {
            once: true,
          });
        });
      }

      return streamResponse();
    });

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: streamSpy,
        appendMessage: appendLangChainChunk,
      }),
    );

    let sendMessagePromise!: Promise<void>;
    act(() => {
      sendMessagePromise = result.current.sendMessage(
        [{ type: "human", content: "cancel me" }],
        {},
      );
    });

    await waitFor(() => {
      expect(streamSpy).toHaveBeenCalledTimes(1);
    });

    act(() => {
      result.current.cancel();
    });

    await expect(sendMessagePromise).resolves.toBeUndefined();
  });

  it("rethrows non-AbortError stream failures", async () => {
    const streamError = new Error("stream failed");
    const streamSpy = vi.fn().mockImplementation(async () => {
      async function* streamResponse() {
        yield metadataEvent;
        throw streamError;
      }

      return streamResponse();
    });

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: streamSpy,
        appendMessage: appendLangChainChunk,
      }),
    );

    let sendMessagePromise!: Promise<void>;
    act(() => {
      sendMessagePromise = result.current.sendMessage(
        [{ type: "human", content: "trigger error" }],
        {},
      );
    });

    await expect(sendMessagePromise).rejects.toBe(streamError);
    expect(result.current.messages).toHaveLength(1);
    expect(result.current.messages[0]?.content).toBe("trigger error");
  });

  it("restores the earlier message when a synchronous stream failure reuses its id", async () => {
    const streamError = new Error("stream failed before the first event");
    const streamSpy = vi.fn().mockImplementation(() => {
      throw streamError;
    });

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: streamSpy,
        appendMessage: appendLangChainChunk,
      }),
    );
    const previousMessage = {
      id: "previous-message",
      type: "human" as const,
      content: "Earlier turn",
    };
    act(() => result.current.setMessages([previousMessage]));

    let sendMessagePromise!: Promise<void>;
    act(() => {
      sendMessagePromise = result.current.sendMessage(
        [{ ...previousMessage, content: "Failed turn" }],
        {},
      );
    });

    await expect(sendMessagePromise).rejects.toBe(streamError);
    expect(result.current.messages).toEqual([previousMessage]);
  });

  it("removes a fresh submitted message when the stream throws synchronously", async () => {
    const streamError = new Error("stream failed before the first event");
    const streamSpy = vi.fn().mockImplementation(() => {
      throw streamError;
    });
    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: streamSpy,
        appendMessage: appendLangChainChunk,
      }),
    );
    const previousMessage = {
      id: "previous-message",
      type: "human" as const,
      content: "Earlier turn",
    };
    act(() => result.current.setMessages([previousMessage]));

    let sendMessagePromise!: Promise<void>;
    act(() => {
      sendMessagePromise = result.current.sendMessage(
        [{ id: "failed-message", type: "human", content: "Failed turn" }],
        {},
      );
    });

    await expect(sendMessagePromise).rejects.toBe(streamError);
    expect(result.current.messages).toEqual([previousMessage]);
  });

  it("removes submitted messages when the stream fails before its first event", async () => {
    const streamError = new Error("stream failed before the first event");
    const streamSpy = vi.fn().mockImplementation(async () => {
      async function* streamResponse() {
        throw streamError;
      }

      return streamResponse();
    });

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: streamSpy,
        appendMessage: appendLangChainChunk,
      }),
    );
    const previousMessage = {
      id: "previous-message",
      type: "human" as const,
      content: "Earlier turn",
    };
    act(() => result.current.setMessages([previousMessage]));

    let sendMessagePromise!: Promise<void>;
    act(() => {
      sendMessagePromise = result.current.sendMessage(
        [{ id: "failed-message", type: "human", content: "Failed turn" }],
        {},
      );
    });

    await act(async () => {
      await expect(sendMessagePromise).rejects.toBe(streamError);
    });
    expect(result.current.messages).toEqual([previousMessage]);
  });

  it("restores an explicitly removed message when the stream fails before its first event", async () => {
    const streamError = new Error("stream failed before the first event");
    const streamSpy = vi.fn(async function* () {
      throw streamError;
    });
    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: streamSpy,
        appendMessage: appendLangChainChunk,
      }),
    );
    const earlier = { id: "earlier", type: "human" as const, content: "First" };
    const later = { id: "later", type: "human" as const, content: "Second" };
    act(() => result.current.setMessages([earlier, later]));

    let sendMessagePromise!: Promise<void>;
    act(() => {
      sendMessagePromise = result.current.sendMessage(
        [
          { id: "earlier", type: "remove", content: [] },
          { id: "failed", type: "human", content: "Failed turn" },
        ],
        {},
      );
    });

    await act(async () => {
      await expect(sendMessagePromise).rejects.toBe(streamError);
    });
    expect(result.current.messages).toEqual([earlier, later]);
  });

  it("restores all removed messages when the stream fails before its first event", async () => {
    const streamError = new Error("stream failed before the first event");
    const streamSpy = vi.fn(async function* () {
      throw streamError;
    });
    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: streamSpy,
        appendMessage: appendLangChainChunk,
      }),
    );
    const earlier = { id: "earlier", type: "human" as const, content: "First" };
    const later = { id: "later", type: "human" as const, content: "Second" };
    act(() => result.current.setMessages([earlier, later]));

    let sendMessagePromise!: Promise<void>;
    act(() => {
      sendMessagePromise = result.current.sendMessage(
        [
          { id: "__remove_all__", type: "remove", content: [] },
          { id: "failed", type: "human", content: "Failed turn" },
        ],
        {},
      );
    });

    await act(async () => {
      await expect(sendMessagePromise).rejects.toBe(streamError);
    });
    expect(result.current.messages).toEqual([earlier, later]);
  });

  it("keeps a staged message after restoring removed messages on a pre-event failure", async () => {
    const streamError = new Error("stream failed before the first event");
    let fail!: () => void;
    const gate = new Promise<void>((resolve) => {
      fail = resolve;
    });
    const streamSpy = vi.fn(async function* () {
      await gate;
      throw streamError;
    });
    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: streamSpy,
        appendMessage: appendLangChainChunk,
      }),
    );
    const earlier = { id: "earlier", type: "human" as const, content: "First" };
    const later = { id: "later", type: "human" as const, content: "Second" };
    act(() => result.current.setMessages([earlier, later]));

    let sendMessagePromise!: Promise<void>;
    act(() => {
      sendMessagePromise = result.current.sendMessage(
        [
          { id: "__remove_all__", type: "remove", content: [] },
          { id: "failed", type: "human", content: "Failed turn" },
        ],
        {},
      );
    });
    await waitFor(() => expect(streamSpy).toHaveBeenCalledOnce());
    const staged = {
      id: "staged",
      type: "human" as const,
      content: "Later turn",
    };
    act(() => result.current.setMessages([...result.current.messages, staged]));

    await act(async () => {
      fail();
      await expect(sendMessagePromise).rejects.toBe(streamError);
    });
    expect(result.current.messages).toEqual([earlier, later, staged]);
  });

  it("keeps a message staged while a run waits for its first event", async () => {
    const streamError = new Error("stream failed before the first event");
    let fail!: () => void;
    const gate = new Promise<void>((resolve) => {
      fail = resolve;
    });
    const streamSpy = vi.fn(async function* () {
      await gate;
      throw streamError;
    });
    const onComplete = vi.fn();
    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: streamSpy,
        appendMessage: appendLangChainChunk,
      }),
    );
    const previousMessage = {
      id: "previous-message",
      type: "human" as const,
      content: "Earlier turn",
    };
    act(() => result.current.setMessages([previousMessage]));

    let sendMessagePromise!: Promise<void>;
    act(() => {
      sendMessagePromise = result.current.sendMessage(
        [{ id: "failed-message", type: "human", content: "Failed turn" }],
        {},
        onComplete,
      );
    });
    await waitFor(() => expect(streamSpy).toHaveBeenCalledOnce());
    const staged = {
      id: "staged",
      type: "human" as const,
      content: "Later turn",
    };
    act(() => {
      result.current.setMessages([...result.current.messages, staged]);
    });

    await act(async () => {
      fail();
      await expect(sendMessagePromise).rejects.toBe(streamError);
    });

    expect(result.current.messages).toEqual([previousMessage, staged]);
    expect(onComplete).toHaveBeenCalledWith([previousMessage, staged]);
  });

  it("keeps the optimistic message when a run aborts before its first event", async () => {
    let ready!: () => void;
    const started = new Promise<void>((resolve) => {
      ready = resolve;
    });
    const streamSpy = vi.fn().mockImplementation(async (_messages, config) => {
      async function* streamResponse() {
        await new Promise<void>((resolve) => {
          config.abortSignal.addEventListener("abort", resolve, {
            once: true,
          });
          ready();
        });
      }
      return streamResponse();
    });
    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: streamSpy,
        appendMessage: appendLangChainChunk,
      }),
    );
    const message = {
      id: "running",
      type: "human" as const,
      content: "Keep me",
    };
    let sendMessagePromise!: Promise<void>;
    act(() => {
      sendMessagePromise = result.current.sendMessage([message], {});
    });
    await started;

    act(() => result.current.cancel());
    await act(async () => {
      await expect(sendMessagePromise).resolves.toBeUndefined();
    });

    expect(result.current.messages).toEqual([message]);
  });

  it("keeps the optimistic message when handling the first chunk throws", async () => {
    const chunkError = new Error("failed to append the first chunk");
    const streamSpy = vi.fn(async function* () {
      yield {
        event: "messages",
        data: [
          { id: "answer", type: "AIMessageChunk", content: "partial" },
          { run_attempt: 1 },
        ],
      };
    });
    const appendMessage: typeof appendLangChainChunk = (previous, current) => {
      if (current.id === "answer") throw chunkError;
      return appendLangChainChunk(previous, current);
    };
    const { result } = renderHook(() =>
      useLangGraphMessages({ stream: streamSpy, appendMessage }),
    );
    const message = {
      id: "running",
      type: "human" as const,
      content: "Keep me",
    };
    let sendMessagePromise!: Promise<void>;
    await act(async () => {
      sendMessagePromise = result.current.sendMessage([message], {});
      await expect(sendMessagePromise).rejects.toBe(chunkError);
    });

    expect(result.current.messages).toEqual([message]);
  });

  it("normalizes python tool_call_chunks args_json in messages tuple streams", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "",
            type: "AIMessageChunk",
            tool_call_chunks: [
              {
                id: "tool-1",
                index: 1,
                name: "fetch_page_content",
                args_json: "",
              },
            ],
          },
          { run_attempt: 1 },
        ],
      },
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "",
            type: "AIMessageChunk",
            tool_call_chunks: [
              {
                id: "tool-1",
                index: 1,
                name: "fetch_page_content",
                args_json: '{"url":"https://',
              },
            ],
          },
          { run_attempt: 1 },
        ],
      },
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "",
            type: "AIMessageChunk",
            tool_call_chunks: [
              {
                id: "tool-1",
                index: 1,
                name: "fetch_page_content",
                args_json: 'example.com"}',
              },
            ],
          },
          { run_attempt: 1 },
        ],
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage([{ type: "human", content: "Go" }], {});
    });

    await waitFor(() => {
      expect(result.current.messages).toHaveLength(2);
      const aiMessage = result.current.messages[1]!;
      expect(aiMessage.type).toBe("ai");
      if (aiMessage.type !== "ai") {
        throw new Error("Expected AI message");
      }

      expect(aiMessage.tool_calls).toHaveLength(1);
      expect(aiMessage.tool_calls?.[0]?.partial_json).toBe(
        '{"url":"https://example.com"}',
      );
      expect(aiMessage.tool_calls?.[0]?.partial_json).not.toContain(
        "undefined",
      );
      expect(aiMessage.tool_calls?.[0]?.args).toMatchObject({
        url: "https://example.com",
      });
    });
  });

  it("handles tool_call_chunks with index 0 (tool_use as first content block)", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "",
            type: "AIMessageChunk",
            tool_call_chunks: [
              {
                id: "toolu_xxx",
                index: 0,
                name: "explore_schema",
                args: "",
              },
            ],
          },
          { run_attempt: 1 },
        ],
      },
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "",
            type: "AIMessageChunk",
            tool_call_chunks: [
              {
                id: "toolu_xxx",
                index: 0,
                name: "explore_schema",
                args: '{"q":"hello"}',
              },
            ],
          },
          { run_attempt: 1 },
        ],
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage([{ type: "human", content: "Go" }], {});
    });

    await waitFor(() => {
      expect(result.current.messages).toHaveLength(2);
      const aiMessage = result.current.messages[1]!;
      expect(aiMessage.type).toBe("ai");
      if (aiMessage.type !== "ai") {
        throw new Error("Expected AI message");
      }

      expect(aiMessage.tool_calls).toHaveLength(1);
      expect(aiMessage.tool_calls?.[0]?.id).toBe("toolu_xxx");
      expect(aiMessage.tool_calls?.[0]?.name).toBe("explore_schema");
      expect(aiMessage.tool_calls?.[0]?.args).toMatchObject({ q: "hello" });
    });
  });

  it("handles Bedrock tool_call_chunks with null id/name on continuation chunks", async () => {
    // Bedrock only sends id and name on the first chunk.
    // Subsequent chunks carry the args but have id: null, name: null.
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "",
            type: "AIMessageChunk",
            tool_call_chunks: [
              {
                id: "tooluse_abc123",
                index: 1,
                name: "read_file",
                args: null,
              },
            ],
          },
          { run_attempt: 1 },
        ],
      },
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "",
            type: "AIMessageChunk",
            tool_call_chunks: [
              {
                id: null,
                index: 1,
                name: null,
                args: '{"file_path"',
              },
            ],
          },
          { run_attempt: 1 },
        ],
      },
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "",
            type: "AIMessageChunk",
            tool_call_chunks: [
              {
                id: null,
                index: 1,
                name: null,
                args: ': "/foo/bar"}',
              },
            ],
          },
          { run_attempt: 1 },
        ],
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage([{ type: "human", content: "Go" }], {});
    });

    await waitFor(() => {
      expect(result.current.messages).toHaveLength(2);
      const aiMessage = result.current.messages[1]!;
      expect(aiMessage.type).toBe("ai");
      if (aiMessage.type !== "ai") {
        throw new Error("Expected AI message");
      }

      expect(aiMessage.tool_calls).toHaveLength(1);
      expect(aiMessage.tool_calls?.[0]?.id).toBe("tooluse_abc123");
      expect(aiMessage.tool_calls?.[0]?.name).toBe("read_file");
      expect(aiMessage.tool_calls?.[0]?.partial_json).toBe(
        '{"file_path": "/foo/bar"}',
      );
      expect(aiMessage.tool_calls?.[0]?.partial_json).not.toContain(
        "undefined",
      );
      expect(aiMessage.tool_calls?.[0]?.args).toMatchObject({
        file_path: "/foo/bar",
      });
    });
  });

  it("handles multiple Bedrock tool calls with null id/name matched by index", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      // First chunks for two tool calls — these carry id and name
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "",
            type: "AIMessageChunk",
            tool_call_chunks: [
              { id: "tool_a", index: 0, name: "search", args: null },
            ],
          },
          { run_attempt: 1 },
        ],
      },
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "",
            type: "AIMessageChunk",
            tool_call_chunks: [
              { id: "tool_b", index: 1, name: "read_file", args: null },
            ],
          },
          { run_attempt: 1 },
        ],
      },
      // Continuation chunks — null id/name, must match by index
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "",
            type: "AIMessageChunk",
            tool_call_chunks: [
              { id: null, index: 0, name: null, args: '{"q":"he' },
            ],
          },
          { run_attempt: 1 },
        ],
      },
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "",
            type: "AIMessageChunk",
            tool_call_chunks: [
              { id: null, index: 1, name: null, args: '{"path":"/a' },
            ],
          },
          { run_attempt: 1 },
        ],
      },
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "",
            type: "AIMessageChunk",
            tool_call_chunks: [
              { id: null, index: 0, name: null, args: 'llo"}' },
            ],
          },
          { run_attempt: 1 },
        ],
      },
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "",
            type: "AIMessageChunk",
            tool_call_chunks: [
              { id: null, index: 1, name: null, args: '/b"}' },
            ],
          },
          { run_attempt: 1 },
        ],
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage([{ type: "human", content: "Go" }], {});
    });

    await waitFor(() => {
      expect(result.current.messages).toHaveLength(2);
      const aiMessage = result.current.messages[1]!;
      expect(aiMessage.type).toBe("ai");
      if (aiMessage.type !== "ai") throw new Error("Expected AI message");

      expect(aiMessage.tool_calls).toHaveLength(2);

      // First tool call (index 0) — args must not cross-wire with index 1
      expect(aiMessage.tool_calls?.[0]?.id).toBe("tool_a");
      expect(aiMessage.tool_calls?.[0]?.name).toBe("search");
      expect(aiMessage.tool_calls?.[0]?.args).toMatchObject({ q: "hello" });

      // Second tool call (index 1)
      expect(aiMessage.tool_calls?.[1]?.id).toBe("tool_b");
      expect(aiMessage.tool_calls?.[1]?.name).toBe("read_file");
      expect(aiMessage.tool_calls?.[1]?.args).toMatchObject({ path: "/a/b" });
    });
  });

  it("accepts tool messages from messages tuple streams", async () => {
    const onMessageChunk = vi.fn();
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "run-1",
            content: "Looking that up...",
            type: "AIMessageChunk",
            tool_call_chunks: [],
          },
          { run_attempt: 1 },
        ],
      },
      {
        event: "messages",
        data: [
          {
            id: "tool-msg-1",
            type: "tool",
            content: '{"success":true}',
            name: "cached_search_web",
            tool_call_id: "tool-1",
            status: "success",
          },
          { run_attempt: 1 },
        ],
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
        eventHandlers: {
          onMessageChunk,
        },
      }),
    );

    act(() => {
      result.current.sendMessage(
        [{ type: "human", content: "Search now" }],
        {},
      );
    });

    await waitFor(() => {
      expect(result.current.messages).toHaveLength(3);
      const toolMessage = result.current.messages[2]!;
      expect(toolMessage.type).toBe("tool");
      if (toolMessage.type !== "tool") {
        throw new Error("Expected tool message");
      }

      expect(toolMessage.id).toBe("tool-msg-1");
      expect(toolMessage.name).toBe("cached_search_web");
      expect(toolMessage.tool_call_id).toBe("tool-1");
      expect(toolMessage.status).toBe("success");
      expect(toolMessage.content).toBe('{"success":true}');
      expect(onMessageChunk).toHaveBeenCalledTimes(1);
    });
  });

  it("extracts messages from node-keyed updates shape", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "updates",
        data: {
          validate_input: {
            messages: [
              { id: "ai-1", type: "ai" as const, content: "Validated input" },
            ],
          },
        },
      },
      {
        event: "updates",
        data: {
          generate_plan: {
            messages: [
              {
                id: "ai-2",
                type: "ai" as const,
                content: "Here is your plan",
              },
            ],
          },
        },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage(
        [{ id: "user-1", type: "human", content: "Plan a trip" }],
        {},
      );
    });

    await waitFor(() => {
      expect(result.current.messages).toHaveLength(3);
      expect(result.current.messages[0]!.id).toEqual("user-1");
      expect(result.current.messages[1]!.id).toEqual("ai-1");
      expect(result.current.messages[1]!.content).toEqual("Validated input");
      expect(result.current.messages[2]!.id).toEqual("ai-2");
      expect(result.current.messages[2]!.content).toEqual("Here is your plan");
    });
  });

  it("normalizes role-based dict messages from updates to type-based", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "updates",
        data: {
          generate_plan: {
            messages: [
              {
                id: "ai-1",
                role: "assistant",
                content: "Here is your plan",
              },
            ],
          },
        },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage(
        [{ id: "user-1", type: "human", content: "Plan a trip" }],
        {},
      );
    });

    await waitFor(() => {
      expect(result.current.messages).toHaveLength(2);
      const aiMessage = result.current.messages[1]!;
      expect(aiMessage.id).toEqual("ai-1");
      // role: "assistant" should be normalized to type: "ai"
      expect(aiMessage.type).toEqual("ai");
      expect(aiMessage.content).toEqual("Here is your plan");
    });
  });

  it("keeps non-JSON tuple values by identity, including nested dates", async () => {
    const original = new Date(0);
    const next = new Date(1000);
    const message = { type: "ai", id: "one", content: "a" };
    const stream = mockStreamCallbackFactory(
      [original, next].map((timestamp) => ({
        event: "messages" as const,
        data: [message, { timestamp, nested: { at: timestamp } }],
      })),
    );
    const { result } = renderHook(() =>
      useLangGraphMessages({ stream, appendMessage: appendLangChainChunk }),
    );
    await act(() => result.current.sendMessage([], {}));
    const metadata = result.current.messageMetadata.get("one");
    expect(metadata?.timestamp).toBe(next);
    expect((metadata?.nested as { at: Date } | undefined)?.at).toBe(next);
  });

  const seeded = () =>
    mockStreamCallbackFactory(
      ["first", "second"].map((id) => ({
        event: "messages" as const,
        data: [{ id, type: "ai", content: "a" }, { step: id }],
      })),
    );

  it("publishes a submitted removal even if there are no stream events", async () => {
    const { result, rerender } = renderHook(
      (stream) =>
        useLangGraphMessages({ stream, appendMessage: appendLangChainChunk }),
      { initialProps: seeded() },
    );
    await act(() => result.current.sendMessage([], {}));
    rerender(mockStreamCallbackFactory([]));
    await act(() =>
      result.current.sendMessage(
        [{ type: "remove", id: "first", content: [] }],
        {},
      ),
    );
    expect([...result.current.messageMetadata.keys()]).toEqual(["second"]);
  });

  it("restores submitted metadata when a removal rolls back", async () => {
    const { result, rerender } = renderHook(
      (stream) =>
        useLangGraphMessages({ stream, appendMessage: appendLangChainChunk }),
      { initialProps: seeded() },
    );
    await act(() => result.current.sendMessage([], {}));
    rerender(async function* () {
      throw new Error("offline");
    });
    await act(async () => {
      await expect(
        result.current.sendMessage(
          [{ type: "remove", id: "first", content: [] }],
          {},
        ),
      ).rejects.toThrow("offline");
    });
    expect(result.current.messageMetadata.get("first")).toEqual({
      step: "first",
    });
  });

  it("carries only surviving metadata into a values-only turn", async () => {
    const { result, rerender } = renderHook(
      (stream) =>
        useLangGraphMessages({ stream, appendMessage: appendLangChainChunk }),
      { initialProps: seeded() },
    );
    await act(() => result.current.sendMessage([], {}));
    rerender(
      mockStreamCallbackFactory([
        {
          event: "values",
          data: { messages: [{ id: "second", type: "ai", content: "b" }] },
        },
      ]),
    );
    await act(() => result.current.sendMessage([], {}));
    expect([...result.current.messageMetadata]).toEqual([
      ["second", { step: "second" }],
    ]);
  });

  it.each(["first", "__remove_all__"])(
    "drops old metadata when a partial history load reuses an id after %s",
    async (id) => {
      const { result } = renderHook(() =>
        useLangGraphMessages({
          stream: seeded(),
          appendMessage: appendLangChainChunk,
        }),
      );
      await act(() => result.current.sendMessage([], {}));
      const baseline = result.current.messages;
      const replacement: LangChainMessage = {
        id: "first",
        type: "ai",
        content: "replacement",
      };
      act(() =>
        result.current.reconcileMessages(
          [{ id, type: "remove", content: [] }, replacement],
          baseline,
          { snapshotIsComplete: false },
        ),
      );
      expect(result.current.messages).toContainEqual(replacement);
      expect([...result.current.messageMetadata.keys()]).toEqual(
        id === "first" ? ["second"] : [],
      );
    },
  );

  it.each([false, true])(
    "restores metadata for a truncated message during a partial reload with an unrelated removal: %s",
    async (removeFirst) => {
      const { result } = renderHook(() =>
        useLangGraphMessages({
          stream: seeded(),
          appendMessage: appendLangChainChunk,
        }),
      );
      await act(() => result.current.sendMessage([], {}));
      const [first, second] = result.current.messages;
      const baseline = [first!];
      const history: LangChainMessage[] = removeFirst
        ? [{ type: "remove", id: "first", content: [] }, second!]
        : [first!, second!];
      act(() => {
        result.current.setMessages(baseline);
        result.current.reconcileMessages(history, baseline, {
          snapshotIsComplete: false,
        });
      });
      expect(result.current.messages).toEqual(
        removeFirst ? [second] : [first, second],
      );
      expect(result.current.messageMetadata.get("second")).toEqual({
        step: "second",
      });
      expect(result.current.messageMetadata.has("first")).toBe(!removeFirst);
    },
  );

  it("keeps messages and metadata received since a history clear began loading", async () => {
    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: seeded(),
        appendMessage: appendLangChainChunk,
      }),
    );
    const baseline = result.current.messages;
    await act(() => result.current.sendMessage([], {}));
    act(() =>
      result.current.reconcileMessages(
        [
          { type: "ai", id: "first", content: "outdated" },
          { type: "remove", id: "__remove_all__", content: [] },
        ],
        baseline,
        { snapshotIsComplete: false },
      ),
    );
    expect(result.current.messages).toMatchObject([
      { id: "first", content: "a" },
      { id: "second", content: "a" },
    ]);
    expect([...result.current.messageMetadata]).toEqual([
      ["first", { step: "first" }],
      ["second", { step: "second" }],
    ]);
  });

  it("preserves tuple metadata through a partial reload during a send", async () => {
    let finish!: () => void;
    const done = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const stream = async function* () {
      yield {
        event: "messages",
        data: [{ id: "first", type: "ai", content: "a" }, { step: 1 }],
      };
      await done;
    };
    const { result } = renderHook(() =>
      useLangGraphMessages({ stream, appendMessage: appendLangChainChunk }),
    );
    let send!: Promise<void>;
    act(() => {
      send = result.current.sendMessage([], {});
    });
    await waitFor(() =>
      expect(result.current.messageMetadata.get("first")).toEqual({ step: 1 }),
    );
    act(() =>
      result.current.reconcileMessages([], result.current.messages, {
        snapshotIsComplete: false,
      }),
    );
    await act(async () => {
      finish();
      await send;
    });
    expect(result.current.messageMetadata.get("first")).toEqual({ step: 1 });
  });

  it.each(["during", "after"])(
    "keeps only the newer metadata when a complete load finishes %s a send",
    async (when) => {
      const { result, rerender } = renderHook(
        (stream) =>
          useLangGraphMessages({ stream, appendMessage: appendLangChainChunk }),
        { initialProps: seeded() },
      );
      await act(() => result.current.sendMessage([], {}));
      const atLoad = result.current.messages;
      let finish!: () => void;
      const gate = new Promise<void>((resolve) => {
        finish = resolve;
      });
      rerender(async function* () {
        yield {
          event: "messages" as const,
          data: [{ id: "live", type: "ai", content: "new" }, { step: 3 }],
        };
        await gate;
      });
      let run!: Promise<void>;
      act(() => {
        run = result.current.sendMessage([], {});
      });
      await waitFor(() =>
        expect(result.current.messageMetadata.has("live")).toBe(true),
      );
      const settle = () =>
        act(async () => {
          finish();
          await run;
        });
      if (when === "after") await settle();
      act(() =>
        result.current.reconcileMessages(
          [
            { id: "first", type: "ai", content: "other thread" },
            { id: "live", type: "ai", content: "old" },
          ],
          atLoad,
          { snapshotIsComplete: true },
        ),
      );
      if (when === "during") await settle();
      expect(result.current.messages).toMatchObject([
        { id: "first", type: "ai", content: "other thread" },
        { id: "live", type: "ai", content: "new" },
      ]);
      expect([...result.current.messageMetadata]).toEqual([
        ["live", { step: 3 }],
      ]);
    },
  );

  it("keeps tuple metadata across sends but not across a complete thread load with reused ids", async () => {
    const stream = (id: string) =>
      mockStreamCallbackFactory([
        {
          event: "messages",
          data: [{ type: "ai", id, content: "reply" }, { step: id }],
        },
      ]);
    const { result, rerender } = renderHook(
      (stream) =>
        useLangGraphMessages({ stream, appendMessage: appendLangChainChunk }),
      { initialProps: stream("first") },
    );
    await act(() => result.current.sendMessage([], {}));
    rerender(stream("second"));
    await act(() => result.current.sendMessage([], {}));
    expect(result.current.messageMetadata.get("first")).toEqual({
      step: "first",
    });
    expect(result.current.messageMetadata.get("second")).toEqual({
      step: "second",
    });
    act(() =>
      result.current.reconcileMessages(
        [{ id: "first", type: "ai", content: "new thread" }],
        result.current.messages,
        { snapshotIsComplete: true },
      ),
    );
    expect(result.current.messageMetadata.size).toBe(0);
    rerender(stream("third"));
    await act(() => result.current.sendMessage([], {}));
    expect([...result.current.messageMetadata.keys()]).toEqual(["third"]);
  });

  it("removes only the deleted message's metadata in a later run without tuples", async () => {
    const first = mockStreamCallbackFactory([
      {
        event: "messages",
        data: [{ type: "ai", id: "ai-1", content: "remove" }, { step: 1 }],
      },
      {
        event: "messages",
        data: [{ type: "ai", id: "ai-2", content: "keep" }, { step: 2 }],
      },
    ]);
    const second = mockStreamCallbackFactory([
      {
        event: "updates",
        data: { messages: [{ type: "remove", id: "ai-1" }] },
      },
    ]);
    const { result, rerender } = renderHook(
      (stream) =>
        useLangGraphMessages({ stream, appendMessage: appendLangChainChunk }),
      { initialProps: first },
    );
    await act(() => result.current.sendMessage([], {}));
    const previous = result.current.messageMetadata;
    expect(previous.size).toBe(2);
    rerender(second);
    await act(() => result.current.sendMessage([], {}));
    expect(result.current.messages.map((m) => m.id)).toEqual(["ai-2"]);
    expect([...result.current.messageMetadata]).toEqual([
      ["ai-2", { step: 2 }],
    ]);
    expect(previous.size).toBe(2);
  });

  it("removes the referenced message when an updates event carries a RemoveMessage", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "ai-1",
            content: "I will be pruned",
            type: "AIMessageChunk",
            tool_call_chunks: [],
          },
          { run_attempt: 1 },
        ],
      },
      {
        event: "updates",
        data: {
          messages: [
            {
              type: "remove",
              id: "ai-1",
              content: [],
              additional_kwargs: {},
              response_metadata: {},
            },
          ],
        },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    await act(async () => {
      await result.current.sendMessage([{ type: "human", content: "hi" }], {});
    });

    expect(result.current.messages).toHaveLength(1);
    expect(result.current.messages[0]!.type).toEqual("human");
    expect(result.current.messageMetadata.has("ai-1")).toBe(false);
    expect(
      result.current.messages.find((m) => m.id === "ai-1"),
    ).toBeUndefined();
  });

  it("removes the referenced message from a node-keyed updates event", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "ai-1",
            content: "I will be pruned",
            type: "AIMessageChunk",
            tool_call_chunks: [],
          },
          { run_attempt: 1 },
        ],
      },
      {
        event: "updates",
        data: {
          repair_history: {
            messages: [
              {
                type: "remove",
                id: "ai-1",
                content: [],
                additional_kwargs: {},
                response_metadata: {},
              },
            ],
          },
        },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    await act(async () => {
      await result.current.sendMessage([{ type: "human", content: "hi" }], {});
    });

    expect(result.current.messages).toHaveLength(1);
    expect(result.current.messages[0]!.type).toEqual("human");
    expect(result.current.messageMetadata.has("ai-1")).toBe(false);
    expect(
      result.current.messages.find((m) => m.id === "ai-1"),
    ).toBeUndefined();
  });

  it("clears all messages when an updates event carries the REMOVE_ALL_MESSAGES sentinel", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "ai-1",
            content: "long history to be summarized",
            type: "AIMessageChunk",
            tool_call_chunks: [],
          },
          { run_attempt: 1 },
        ],
      },
      {
        event: "updates",
        data: {
          summarize: {
            messages: [
              {
                type: "remove",
                id: "__remove_all__",
                content: [],
                additional_kwargs: {},
                response_metadata: {},
              },
              {
                type: "ai",
                id: "sum-1",
                content: "summary of the conversation",
              },
            ],
          },
        },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    await act(async () => {
      await result.current.sendMessage([{ type: "human", content: "hi" }], {});
    });

    expect(result.current.messages.map((m) => m.id)).toEqual(["sum-1"]);
    expect(result.current.messageMetadata.size).toBe(0);
  });

  it("removes the referenced message when a messages tuple event carries a RemoveMessage", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "ai-1",
            content: "I will be pruned",
            type: "AIMessageChunk",
            tool_call_chunks: [],
          },
          { run_attempt: 1 },
        ],
      },
      {
        event: "messages",
        data: [
          {
            type: "remove",
            id: "ai-1",
            content: [],
            additional_kwargs: {},
            response_metadata: {},
          },
          { run_attempt: 1 },
        ],
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    await act(async () => {
      await result.current.sendMessage([{ type: "human", content: "hi" }], {});
    });

    expect(result.current.messages).toHaveLength(1);
    expect(result.current.messages[0]!.type).toEqual("human");
    expect(result.current.messageMetadata.has("ai-1")).toBe(false);
    expect(
      result.current.messages.find((m) => m.id === "ai-1"),
    ).toBeUndefined();
  });

  it("clears all messages when a messages tuple event carries the REMOVE_ALL_MESSAGES sentinel", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "ai-1",
            content: "long history to be summarized",
            type: "AIMessageChunk",
            tool_call_chunks: [],
          },
          { run_attempt: 1 },
        ],
      },
      {
        event: "messages",
        data: [
          {
            type: "remove",
            id: "__remove_all__",
            content: [],
            additional_kwargs: {},
            response_metadata: {},
          },
          { run_attempt: 1 },
        ],
      },
      {
        event: "messages",
        data: [
          {
            id: "sum-1",
            content: "summary of the conversation",
            type: "AIMessageChunk",
            tool_call_chunks: [],
          },
          { run_attempt: 1 },
        ],
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    await act(async () => {
      await result.current.sendMessage([{ type: "human", content: "hi" }], {});
    });

    expect(result.current.messages.map((m) => m.id)).toEqual(["sum-1"]);
    expect([...result.current.messageMetadata.keys()]).toEqual(["sum-1"]);
  });

  it("syncs messages from values event when no tuple events", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "values",
        data: {
          messages: [
            { id: "user-1", type: "human" as const, content: "hi" },
            { id: "ai-1", type: "ai" as const, content: "hello" },
          ],
        },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage(
        [{ id: "user-1", type: "human", content: "hi" }],
        {},
      );
    });

    await waitFor(() => {
      expect(result.current.messages).toHaveLength(2);
      expect(result.current.messages[0]!.id).toEqual("user-1");
      expect(result.current.messages[1]!.id).toEqual("ai-1");
      expect(result.current.messages[1]!.content).toEqual("hello");
    });
  });

  it("shows messages from pure node after LLM node (mixed tuple + values)", async () => {
    // Node A (validate_input) has LLM → produces messages-tuple events
    // Node B (generate_plan) is pure Python → only produces values events
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      // Node A: LLM node produces tuple events
      {
        event: "messages",
        data: [
          {
            id: "ai-1",
            content: "Input validated.",
            type: "AIMessageChunk",
            tool_call_chunks: [],
          },
          { run_attempt: 1, langgraph_node: "validate_input" },
        ],
      },
      // Node B: pure node, no LLM → only appears in values
      {
        event: "values",
        data: {
          messages: [
            { id: "user-1", type: "human" as const, content: "Plan a trip" },
            { id: "ai-1", type: "ai" as const, content: "Input validated." },
            {
              id: "ai-2",
              type: "ai" as const,
              content: "Here is your plan: ...",
            },
          ],
        },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage(
        [{ id: "user-1", type: "human", content: "Plan a trip" }],
        {},
      );
    });

    await waitFor(() => {
      expect(result.current.messages).toHaveLength(3);
      expect(result.current.messages[2]!.id).toEqual("ai-2");
      expect(result.current.messages[2]!.content).toEqual(
        "Here is your plan: ...",
      );
    });
  });

  it("shows messages from pure node after LLM node (mixed tuple + updates)", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      // Node A: LLM node produces tuple events
      {
        event: "messages",
        data: [
          {
            id: "ai-1",
            content: "Validated.",
            type: "AIMessageChunk",
            tool_call_chunks: [],
          },
          { run_attempt: 1, langgraph_node: "validate_input" },
        ],
      },
      // Node B: pure node → only appears in updates
      {
        event: "updates",
        data: {
          generate_plan: {
            messages: [
              {
                id: "ai-2",
                type: "ai" as const,
                content: "Here is the plan",
              },
            ],
          },
        },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage(
        [{ id: "user-1", type: "human", content: "Plan" }],
        {},
      );
    });

    await waitFor(() => {
      expect(result.current.messages).toHaveLength(3);
      expect(result.current.messages[2]!.id).toEqual("ai-2");
      expect(result.current.messages[2]!.content).toEqual("Here is the plan");
    });
  });

  it("keeps updates and deletions that follow a values snapshot", async () => {
    const stream = mockStreamCallbackFactory([
      {
        event: "values",
        data: {
          messages: [
            { id: "first", type: "ai", content: "old" },
            { id: "second", type: "ai", content: "obsolete" },
          ],
        },
      },
      {
        event: "updates",
        data: {
          node: {
            messages: [
              { id: "first", type: "ai", content: "edited" },
              { id: "second", type: "remove", content: [] },
              { id: "third", type: "ai", content: "new" },
            ],
          },
        },
      },
    ]);
    const { result } = renderHook(() => useLangGraphMessages({ stream }));
    const complete = vi.fn();
    await act(() => result.current.sendMessage([], {}, complete));
    const expected = [
      { id: "first", type: "ai", content: "edited" },
      { id: "third", type: "ai", content: "new" },
    ];
    expect(result.current.messages).toEqual(expected);
    expect(complete).toHaveBeenCalledWith(expected);
  });

  it("finishes untouched tuples from values without replaying over later events", async () => {
    const stream = mockStreamCallbackFactory([
      {
        event: "messages",
        data: [{ id: "a", type: "ai", content: "partial" }, { step: 1 }],
      },
      {
        event: "messages",
        data: [{ id: "b", type: "ai", content: "remove" }, { step: 2 }],
      },
      {
        event: "values",
        data: {
          messages: [
            { id: "a", type: "ai", content: "final" },
            { id: "b", type: "ai", content: "old" },
            { id: "c", type: "ai", content: "start" },
            { id: "d", type: "ai", content: "old" },
          ],
        },
      },
      {
        event: "messages",
        data: [{ id: "a", type: "ai", content: "" }, { step: 3 }],
      },
      {
        event: "messages",
        data: [
          {
            id: "a",
            type: "ai",
            content: [
              { type: "text", text: "" },
              { type: "input_json_delta" },
              { type: "tool_use" },
            ],
          },
          {},
        ],
      },
      {
        event: "messages",
        data: [{ id: "b", type: "remove", content: [] }, {}],
      },
      {
        event: "messages",
        data: [{ id: "c", type: "ai", content: " end" }, {}],
      },
      {
        event: "messages/complete",
        data: [{ id: "d", type: "ai", content: "done" }],
      },
    ]);
    const { result } = renderHook(() =>
      useLangGraphMessages({ stream, appendMessage: appendLangChainChunk }),
    );
    await act(() => result.current.sendMessage([], {}));
    expect(result.current.messages.map((m) => [m.id, m.content])).toEqual([
      ["a", "final"],
      ["c", [{ type: "text", text: "start end" }]],
      ["d", "done"],
    ]);
    expect(result.current.messageMetadata.has("b")).toBe(false);
    expect(result.current.messageMetadata.get("a")).toEqual({ step: 3 });
  });

  it("drops a pending values snapshot when an update clears history", async () => {
    const stream = mockStreamCallbackFactory([
      {
        event: "messages",
        data: [{ id: "a", type: "ai", content: "draft" }, {}],
      },
      {
        event: "values",
        data: {
          messages: [
            { id: "a", type: "ai", content: "old" },
            { id: "b", type: "ai", content: "old" },
          ],
        },
      },
      {
        event: "updates",
        data: {
          messages: [
            { id: "__remove_all__", type: "remove", content: [] },
            { id: "a", type: "ai", content: "replacement" },
          ],
        },
      },
    ]);
    const { result } = renderHook(() => useLangGraphMessages({ stream }));
    await act(() => result.current.sendMessage([], {}));
    expect(result.current.messages).toEqual([
      { id: "a", type: "ai", content: "replacement" },
    ]);
    expect(result.current.messageMetadata.size).toBe(0);
  });

  it("reconciles with final values snapshot after stream ends", async () => {
    // During streaming, tuple accumulates partial content for ai-1.
    // The final values snapshot has the complete ai-1 content.
    // After the stream ends, the final values should become authoritative.
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "ai-1",
            content: "Partial strea",
            type: "AIMessageChunk",
            tool_call_chunks: [],
          },
          { run_attempt: 1 },
        ],
      },
      {
        event: "messages",
        data: [
          {
            id: "ai-1",
            content: "ming content",
            type: "AIMessageChunk",
            tool_call_chunks: [],
          },
          { run_attempt: 1 },
        ],
      },
      // Final values snapshot: complete state from server
      {
        event: "values",
        data: {
          messages: [
            { id: "user-1", type: "human" as const, content: "hi" },
            {
              id: "ai-1",
              type: "ai" as const,
              content: "Partial streaming content — complete version",
            },
          ],
        },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage(
        [{ id: "user-1", type: "human", content: "hi" }],
        {},
      );
    });

    await waitFor(() => {
      expect(result.current.messages).toHaveLength(2);
      const aiMessage = result.current.messages[1]!;
      expect(aiMessage.id).toBe("ai-1");
      // After stream ends, should reconcile to the final values content
      expect(aiMessage.content).toEqual(
        "Partial streaming content — complete version",
      );
    });
  });

  it("does not reconcile if stream is aborted", async () => {
    const streamSpy = vi.fn().mockImplementation(async (_messages, config) => {
      async function* gen() {
        yield metadataEvent;
        yield {
          event: "messages" as const,
          data: [
            {
              id: "ai-1",
              content: "Streaming...",
              type: "AIMessageChunk",
              tool_call_chunks: [],
            },
            { run_attempt: 1 },
          ],
        };
        yield {
          event: "values" as const,
          data: {
            messages: [
              { id: "user-1", type: "human", content: "hi" },
              { id: "ai-1", type: "ai", content: "Values snapshot" },
            ],
          },
        };
        // Block until abort, then throw AbortError like the real SDK
        await new Promise<void>((_resolve, reject) => {
          const onAbort = () => {
            const err = new Error("The operation was aborted.");
            err.name = "AbortError";
            reject(err);
          };

          if (config.abortSignal.aborted) {
            onAbort();
            return;
          }

          config.abortSignal.addEventListener("abort", onAbort, {
            once: true,
          });
        });
      }
      return gen();
    });

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: streamSpy as any,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage(
        [{ id: "user-1", type: "human", content: "hi" }],
        {},
      );
    });

    await waitFor(() => {
      expect(result.current.messages).toHaveLength(2);
      expect(result.current.messages[1]!.content).toEqual("Streaming...");
    });

    act(() => {
      result.current.cancel();
    });

    await waitFor(() => {
      const aiMessage = result.current.messages[1]!;
      // Should keep tuple-accumulated content, NOT the values snapshot
      expect(aiMessage.content).not.toEqual("Values snapshot");
    });
  });

  it("accumulates UI messages from custom events", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "ai-1",
            content: "Here's a chart.",
            type: "AIMessageChunk",
          },
          { run_attempt: 1 },
        ],
      },
      {
        event: "custom",
        data: {
          type: "ui",
          id: "ui-1",
          name: "chart",
          props: { series: [1, 2, 3] },
          metadata: { message_id: "ai-1" },
        },
      },
      {
        event: "custom",
        data: {
          type: "ui",
          id: "ui-2",
          name: "table",
          props: { rows: 10 },
          metadata: { message_id: "ai-1" },
        },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage(
        [{ type: "human", content: "Show me a chart" }],
        {},
      );
    });

    await waitFor(() => {
      expect(result.current.uiMessages).toHaveLength(2);
      expect(result.current.uiMessages[0]!.name).toEqual("chart");
      expect(result.current.uiMessages[1]!.name).toEqual("table");
      expect(result.current.uiMessages[0]!.metadata?.message_id).toEqual(
        "ai-1",
      );
    });
  });

  it("merges UI props when metadata.merge is true", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "custom",
        data: {
          type: "ui",
          id: "ui-1",
          name: "chart",
          props: { a: 1, b: 2 },
          metadata: { message_id: "ai-1" },
        },
      },
      {
        event: "custom",
        data: {
          type: "ui",
          id: "ui-1",
          name: "chart",
          props: { b: 99, c: 3 },
          metadata: { message_id: "ai-1", merge: true },
        },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage(
        [{ type: "human", content: "merge test" }],
        {},
      );
    });

    await waitFor(() => {
      expect(result.current.uiMessages).toHaveLength(1);
      expect(result.current.uiMessages[0]!.props).toEqual({
        a: 1,
        b: 99,
        c: 3,
      });
    });
  });

  it("removes a UI message on remove-ui", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "custom",
        data: {
          type: "ui",
          id: "ui-1",
          name: "chart",
          props: {},
          metadata: { message_id: "ai-1" },
        },
      },
      {
        event: "custom",
        data: {
          type: "ui",
          id: "ui-2",
          name: "table",
          props: {},
          metadata: { message_id: "ai-1" },
        },
      },
      {
        event: "custom",
        data: { type: "remove-ui", id: "ui-1" },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage(
        [{ type: "human", content: "remove test" }],
        {},
      );
    });

    await waitFor(() => {
      expect(result.current.uiMessages).toHaveLength(1);
      expect(result.current.uiMessages[0]!.id).toEqual("ui-2");
    });
  });

  it("extracts UI messages from the values event state snapshot", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "values",
        data: {
          messages: [
            { id: "ai-1", type: "ai" as const, content: "Here's a chart" },
          ],
          ui: [
            null,
            { type: "remove-ui", id: "ui-1" },
            { type: "ui", id: "ui-1", name: "chart", props: [] },
            {
              type: "ui",
              id: "ui-1",
              name: "chart",
              props: { from: "values" },
              metadata: { message_id: "ai-1" },
            },
          ],
        },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage(
        [{ type: "human", content: "values path" }],
        {},
      );
    });

    await waitFor(() => {
      expect(result.current.uiMessages).toHaveLength(1);
      expect(result.current.uiMessages[0]!.props).toEqual({ from: "values" });
    });
  });

  it("does not route UI updates through onCustomEvent", async () => {
    const onCustomEvent = vi.fn();
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "custom",
        data: {
          type: "ui",
          id: "ui-1",
          name: "chart",
          props: {},
          metadata: { message_id: "ai-1" },
        },
      },
      {
        event: "custom",
        data: { unrelated: true },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
        eventHandlers: { onCustomEvent },
      }),
    );

    act(() => {
      result.current.sendMessage(
        [{ type: "human", content: "filter test" }],
        {},
      );
    });

    await waitFor(() => {
      expect(result.current.uiMessages).toHaveLength(1);
    });

    // UI updates are swallowed; only the non-UI custom event reaches the handler
    expect(onCustomEvent).toHaveBeenCalledTimes(1);
    expect(onCustomEvent).toHaveBeenCalledWith("custom", { unrelated: true });
  });

  it("reads UI messages from a custom uiStateKey", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "values",
        data: {
          messages: [
            { id: "ai-1", type: "ai" as const, content: "Here's a chart" },
          ],
          gen_ui: [
            {
              type: "ui",
              id: "ui-1",
              name: "chart",
              props: { from: "custom-key" },
              metadata: { message_id: "ai-1" },
            },
          ],
        },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
        uiStateKey: "gen_ui",
      }),
    );

    act(() => {
      result.current.sendMessage(
        [{ type: "human", content: "custom key" }],
        {},
      );
    });

    await waitFor(() => {
      expect(result.current.uiMessages).toHaveLength(1);
      expect(result.current.uiMessages[0]!.props).toEqual({
        from: "custom-key",
      });
    });
  });

  it("keeps UI changes received after the last values snapshot", async () => {
    const progress = {
      type: "ui",
      id: "a",
      name: "progress",
      props: { pct: 10, label: "upload" },
    };
    const done = { type: "ui", id: "c", name: "result", props: { ok: true } };
    const stream = mockStreamCallbackFactory([
      { event: "values", data: { ui: [progress, { ...progress, id: "b" }] } },
      {
        event: "custom",
        data: [
          { ...progress, props: { pct: 60 }, metadata: { merge: true } },
          { type: "remove-ui", id: "b" },
          done,
        ],
      },
      { event: "values", data: { messages: [] } },
    ]);
    const { result } = renderHook(() => useLangGraphMessages({ stream }));
    await act(() => result.current.sendMessage([], {}));

    expect(result.current.uiMessages).toEqual([
      {
        ...progress,
        props: { pct: 60, label: "upload" },
        metadata: { merge: true },
      },
      done,
    ]);
  });

  it("replaces live UI when a newer values snapshot arrives", async () => {
    const progress = {
      type: "ui",
      id: "a",
      name: "progress",
      props: { pct: 10 },
    };
    const final = { ...progress, props: { pct: 100 } };
    const stream = mockStreamCallbackFactory([
      { event: "values", data: { ui: [progress] } },
      {
        event: "custom",
        data: { ...progress, props: { pct: 50 }, metadata: { merge: true } },
      },
      { event: "values", data: { ui: [final] } },
    ]);
    const { result } = renderHook(() => useLangGraphMessages({ stream }));
    await act(() => result.current.sendMessage([], {}));
    expect(result.current.uiMessages).toEqual([final]);
  });

  it("keeps UI messages accessible when the parent AI message arrives later", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      // UI message arrives BEFORE the parent ai-1
      {
        event: "custom",
        data: {
          type: "ui",
          id: "ui-1",
          name: "chart",
          props: { early: true },
          metadata: { message_id: "ai-1" },
        },
      },
      // Parent AI message arrives after
      {
        event: "messages",
        data: [
          { id: "ai-1", content: "chart incoming", type: "AIMessageChunk" },
          { run_attempt: 1 },
        ],
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage(
        [{ type: "human", content: "show chart" }],
        {},
      );
    });

    await waitFor(() => {
      expect(result.current.uiMessages).toHaveLength(1);
      expect(result.current.uiMessages[0]!.metadata?.message_id).toEqual(
        "ai-1",
      );
      // Parent message also landed
      expect(result.current.messages.some((m) => m.id === "ai-1")).toBe(true);
    });
  });

  it("persists UI state across separate sendMessage calls", async () => {
    const firstCall = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "custom",
        data: {
          type: "ui",
          id: "ui-1",
          name: "chart",
          props: { turn: 1 },
          metadata: { message_id: "ai-1" },
        },
      },
    ]);

    // Mutable stream so we can swap the impl between calls
    const streamMock = vi.fn().mockImplementation(firstCall);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: streamMock,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage([{ type: "human", content: "first" }], {});
    });

    await waitFor(() => {
      expect(result.current.uiMessages).toHaveLength(1);
    });

    // Second call merges into the UI state from call 1
    const secondCall = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "custom",
        data: {
          type: "ui",
          id: "ui-1",
          name: "chart",
          props: { turn: 2 },
          metadata: { message_id: "ai-1", merge: true },
        },
      },
    ]);
    streamMock.mockImplementation(secondCall);

    act(() => {
      result.current.sendMessage([{ type: "human", content: "second" }], {});
    });

    await waitFor(() => {
      expect(result.current.uiMessages).toHaveLength(1);
      // Merge preserves turn:1 and adds turn:2 — but since same key, turn:2 wins
      expect(result.current.uiMessages[0]!.props).toEqual({ turn: 2 });
    });
  });

  it("clears UI state when setUIMessages is called directly", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "custom",
        data: {
          type: "ui",
          id: "ui-1",
          name: "chart",
          props: {},
          metadata: { message_id: "ai-1" },
        },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage([{ type: "human", content: "setup" }], {});
    });

    await waitFor(() => {
      expect(result.current.uiMessages).toHaveLength(1);
    });

    act(() => {
      result.current.setUIMessages([]);
    });

    expect(result.current.uiMessages).toHaveLength(0);
  });

  it("rejects malformed UI payloads without a string id", async () => {
    const onCustomEvent = vi.fn();
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "custom",
        data: {
          type: "ui",
          name: "chart",
          props: {},
          metadata: { message_id: "ai-1" },
        },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
        eventHandlers: { onCustomEvent },
      }),
    );

    act(() => {
      result.current.sendMessage([{ type: "human", content: "malformed" }], {});
    });

    await waitFor(() => {
      expect(onCustomEvent).toHaveBeenCalledTimes(1);
    });
    expect(result.current.uiMessages).toHaveLength(0);
  });

  it("passes malformed custom updates through without replacing valid UI of the same id", async () => {
    const card = { type: "ui", id: "card", name: "chart", props: { value: 1 } };
    const malformed = [
      { type: "ui", id: card.id },
      { ...card, props: [] },
      [
        { type: "remove-ui", id: card.id },
        { ...card, name: null },
      ],
      [],
    ];
    const onCustomEvent = vi.fn();
    const stream = mockStreamCallbackFactory(
      [card, ...malformed].map((data) => ({ event: "custom", data })),
    );
    const { result } = renderHook(() =>
      useLangGraphMessages({ stream, eventHandlers: { onCustomEvent } }),
    );

    await act(() => result.current.sendMessage([], {}));

    expect(result.current.uiMessages).toEqual([card]);
    expect(onCustomEvent.mock.calls).toEqual(
      malformed.map((data) => ["custom", data]),
    );
  });

  it("accepts an array payload of UI updates on the custom channel", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "custom",
        data: [
          {
            type: "ui",
            id: "ui-1",
            name: "chart",
            props: { a: 1 },
            metadata: { message_id: "ai-1" },
          },
          {
            type: "ui",
            id: "ui-2",
            name: "table",
            props: { rows: 3 },
            metadata: { message_id: "ai-1" },
          },
        ],
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage([{ type: "human", content: "batch" }], {});
    });

    await waitFor(() => {
      expect(result.current.uiMessages.map((u) => u.id)).toEqual([
        "ui-1",
        "ui-2",
      ]);
    });
  });

  it("does not intercept type:ui data on non-custom event channels", async () => {
    const onCustomEvent = vi.fn();
    // payload shaped like a UIMessage but on a different channel must forward
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "not-a-known-channel",
        data: {
          type: "ui",
          id: "ui-1",
          name: "chart",
          props: {},
          metadata: { message_id: "ai-1" },
        },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
        eventHandlers: { onCustomEvent },
      }),
    );

    act(() => {
      result.current.sendMessage(
        [{ type: "human", content: "foreign channel" }],
        {},
      );
    });

    await waitFor(() => {
      expect(onCustomEvent).toHaveBeenCalledWith(
        "not-a-known-channel",
        expect.objectContaining({ type: "ui", id: "ui-1" }),
      );
    });
    expect(result.current.uiMessages).toHaveLength(0);
  });

  it.each(["first", "__remove_all__"])(
    "invalidates metadata on values replacement after %s",
    async (id) => {
      const { result, rerender } = renderHook(
        (stream) =>
          useLangGraphMessages({ stream, appendMessage: appendLangChainChunk }),
        { initialProps: seeded() },
      );
      await act(() => result.current.sendMessage([], {}));
      rerender(
        mockStreamCallbackFactory([
          {
            event: "values",
            data: {
              messages: [
                { id, type: "remove", content: [] },
                { id: "first", type: "ai", content: "new" },
                { id: "second", type: "ai", content: "keep" },
              ],
            },
          },
        ]),
      );
      await act(() => result.current.sendMessage([], {}));
      expect(result.current.messages.map((message) => message.content)).toEqual(
        ["new", "keep"],
      );
      expect([...result.current.messageMetadata.keys()]).toEqual(
        id === "first" ? ["second"] : [],
      );
    },
  );

  it.each(["ai-1", "__remove_all__"])(
    "does not replay %s over a later tuple reply",
    async (removedId) => {
      const stream = mockStreamCallbackFactory([
        {
          event: "messages",
          data: [
            {
              id: "ai-1",
              type: "AIMessageChunk",
              content: "early",
              tool_call_chunks: [],
            },
            { langgraph_node: "early" },
          ],
        },
        {
          event: "values",
          data: {
            messages: [
              {
                id: removedId,
                type: "remove",
                content: [],
              },
              { id: "summary", type: "ai", content: "summary" },
            ],
          },
        },
        {
          event: "messages",
          data: [
            {
              id: "ai-1",
              type: "AIMessageChunk",
              content: "late",
              tool_call_chunks: [],
            },
            { langgraph_node: "late" },
          ],
        },
      ]);
      const { result } = renderHook(() =>
        useLangGraphMessages({ stream, appendMessage: appendLangChainChunk }),
      );

      await act(async () => {
        await result.current.sendMessage([], {});
      });

      expect(result.current.messages.map((message) => message.id)).toEqual([
        "summary",
        "ai-1",
      ]);
      expect(result.current.messages[1]!.content).toBe("late");
      expect(result.current.messageMetadata.get("ai-1")).toMatchObject({
        langgraph_node: "late",
      });
    },
  );

  it("preserves metadata through final values reconcile when tuple events present", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "ai-1",
            content: "Hello",
            type: "AIMessageChunk",
            tool_call_chunks: [],
          },
          {
            langgraph_step: 1,
            langgraph_node: "agent",
            ls_model_name: "claude-sonnet-4-6",
          } satisfies LangGraphTupleMetadata,
        ],
      },
      {
        event: "values",
        data: {
          messages: [
            { id: "user-1", type: "human" as const, content: "hi" },
            { id: "ai-1", type: "ai" as const, content: "Hello world" },
          ],
        },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage(
        [{ id: "user-1", type: "human", content: "hi" }],
        {},
      );
    });

    await waitFor(() => {
      expect(result.current.messages).toHaveLength(2);
      const aiMessage = result.current.messages[1]!;
      expect(aiMessage.content).toEqual("Hello world");
      const metadata = result.current.messageMetadata.get("ai-1");
      expect(metadata).toBeDefined();
      expect(metadata!.langgraph_node).toBe("agent");
      expect(metadata!.ls_model_name).toBe("claude-sonnet-4-6");
    });
  });

  it("does not drop tuple-only messages during final reconcile", async () => {
    // subgraph scenario: tool result arrives via tuple after values snapshot was captured
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "ai-1",
            content: "Let me search",
            type: "AIMessageChunk",
            tool_call_chunks: [
              { id: "tc-1", name: "search", args: '{"q":"test"}', index: 0 },
            ],
          },
          { langgraph_node: "agent" } satisfies LangGraphTupleMetadata,
        ],
      },
      // Values snapshot captured BEFORE tool result arrived
      {
        event: "values",
        data: {
          messages: [
            { id: "user-1", type: "human" as const, content: "search test" },
            {
              id: "ai-1",
              type: "ai" as const,
              content: "Let me search",
              tool_calls: [{ id: "tc-1", name: "search", args: { q: "test" } }],
            },
          ],
        },
      },
      // Tool result arrives via tuple AFTER the values snapshot
      {
        event: "messages",
        data: [
          {
            id: "tool-1",
            type: "tool",
            content: '{"results": ["found"]}',
            tool_call_id: "tc-1",
            name: "search",
          },
          { langgraph_node: "tools" } satisfies LangGraphTupleMetadata,
        ],
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage(
        [{ id: "user-1", type: "human", content: "search test" }],
        {},
      );
    });

    await waitFor(() => {
      // The values snapshot only has 2 messages (user + ai), but the tool
      // result from the tuple event should NOT be dropped by reconcileMessages.
      // All 3 messages should be present: user, ai, tool.
      expect(result.current.messages).toHaveLength(3);
      expect(result.current.messages[2]!.id).toBe("tool-1");
      expect(result.current.messages[2]!.type).toBe("tool");
      // Metadata should still be available for ai-1
      const metadata = result.current.messageMetadata.get("ai-1");
      expect(metadata).toBeDefined();
      expect(metadata!.langgraph_node).toBe("agent");
    });
  });

  it("handles pipe-separated subgraph event names", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      // Parent AI message via tuple
      {
        event: "messages",
        data: [
          {
            id: "ai-1",
            content: "Processing",
            type: "AIMessageChunk",
            tool_call_chunks: [],
          },
          { langgraph_node: "agent" } satisfies LangGraphTupleMetadata,
        ],
      },
      // Subgraph tuple event with pipe-separated namespace
      {
        event: "messages|tools:tc-1",
        data: [
          {
            id: "sub-ai-1",
            content: "Subgraph thinking",
            type: "AIMessageChunk",
            tool_call_chunks: [],
          },
          {
            langgraph_node: "sub_agent",
            langgraph_checkpoint_ns: "tools:tc-1",
          } satisfies LangGraphTupleMetadata,
        ],
      },
      // Parent values event
      {
        event: "values",
        data: {
          messages: [
            { id: "user-1", type: "human" as const, content: "hi" },
            { id: "ai-1", type: "ai" as const, content: "Processing done" },
          ],
        },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage(
        [{ id: "user-1", type: "human", content: "hi" }],
        {},
      );
    });

    await waitFor(() => {
      // Both parent and subgraph messages should be processed
      expect(result.current.messages.length).toBeGreaterThanOrEqual(2);
      // Parent AI message should have reconciled content
      const parentAi = result.current.messages.find((m) => m.id === "ai-1");
      expect(parentAi).toBeDefined();
      expect(parentAi!.content).toEqual("Processing done");
      // Subgraph message should also be present (accumulated from tuple)
      const subAi = result.current.messages.find((m) => m.id === "sub-ai-1");
      expect(subAi).toBeDefined();
    });
  });

  it("does not mark parent message incomplete on subgraph error event", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "ai-1",
            content: "Working on it",
            type: "AIMessageChunk",
            tool_call_chunks: [],
          },
          { langgraph_node: "agent" } satisfies LangGraphTupleMetadata,
        ],
      },
      // Subgraph error event (pipe-separated namespace indicates subgraph)
      {
        event: "error|tools:tc-1|sub_agent",
        data: {
          error: "SubgraphError",
          message: "Subgraph failed but parent handles it",
        },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage([{ type: "human", content: "do it" }], {});
    });

    await waitFor(() => {
      expect(result.current.messages).toHaveLength(2);
      const aiMessage = result.current.messages[1]! as Record<string, unknown>;
      // Should NOT have incomplete status since error is from a subgraph
      expect(aiMessage.status).toBeUndefined();
    });
  });

  it("still marks parent message incomplete on root-level error event", async () => {
    const errorData = {
      error: "ServerError",
      message: "Top-level error",
    };

    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "ai-1",
            content: "Starting",
            type: "AIMessageChunk",
            tool_call_chunks: [],
          },
          { run_attempt: 1 },
        ],
      },
      {
        event: "values",
        data: {
          messages: [{ id: "ai-1", type: "ai", content: "Full response" }],
        },
      },
      {
        event: "error",
        data: errorData,
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    const complete = vi.fn();
    await act(() =>
      result.current.sendMessage(
        [{ type: "human", content: "go" }],
        {},
        complete,
      ),
    );

    expect(result.current.messages).toHaveLength(2);
    expect(result.current.messages[1]).toMatchObject({
      id: "ai-1",
      content: "Full response",
      status: { type: "incomplete", reason: "error", error: errorData },
    });
    expect(complete).toHaveBeenCalledWith(result.current.messages);
  });

  it("leaves the previous turn's reply intact when a run errors before any AI output", async () => {
    const errorData = {
      error: "RateLimitError",
      message: "Error code: 429 - Rate limit reached",
    };
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      { event: "error", data: errorData },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() =>
      result.current.setMessages([
        { id: "h-0", type: "human", content: "hi" },
        { id: "ai-0", type: "ai", content: "Hello! How can I help?" },
      ]),
    );
    await act(() =>
      result.current.sendMessage(
        [{ id: "h-1", type: "human", content: "summarize this" }],
        {},
      ),
    );

    expect(result.current.messages).toEqual([
      { id: "h-0", type: "human", content: "hi" },
      { id: "ai-0", type: "ai", content: "Hello! How can I help?" },
      { id: "h-1", type: "human", content: "summarize this" },
    ]);
  });

  it("marks the tool-calling reply a tool result continues when that run errors", async () => {
    const errorData = { error: "ServerError", message: "Graph failed" };
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      { event: "error", data: errorData },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    const toolCall = { id: "call-1", name: "get_weather", args: {} };
    act(() =>
      result.current.setMessages([
        { id: "h-0", type: "human", content: "weather?" },
        { id: "ai-0", type: "ai", content: "", tool_calls: [toolCall] },
      ]),
    );
    await act(() =>
      result.current.sendMessage(
        [
          {
            id: "tool-0",
            type: "tool",
            content: "sunny",
            tool_call_id: "call-1",
            name: "get_weather",
            status: "success",
          },
        ],
        {},
      ),
    );

    expect(
      result.current.messages.map((m) => [
        m.id,
        (m as Record<string, unknown>).status,
      ]),
    ).toEqual([
      ["h-0", undefined],
      ["ai-0", { type: "incomplete", reason: "error", error: errorData }],
      ["tool-0", "success"],
    ]);
  });

  it("invokes onComplete on success path", async () => {
    const onComplete = vi.fn();
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "ai-1",
            content: "Done",
            type: "AIMessageChunk",
            tool_call_chunks: [],
          },
          { run_attempt: 1 },
        ],
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    await act(async () => {
      await result.current.sendMessage(
        [{ type: "human", content: "hi" }],
        {},
        onComplete,
      );
    });

    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("invokes onComplete on abort path", async () => {
    const onComplete = vi.fn();
    const streamSpy = vi.fn().mockImplementation(async (_messages, config) => {
      async function* gen() {
        yield metadataEvent;
        await new Promise<void>((_resolve, reject) => {
          const onAbort = () => {
            const err = new Error("The operation was aborted.");
            err.name = "AbortError";
            reject(err);
          };
          if (config.abortSignal.aborted) {
            onAbort();
            return;
          }
          config.abortSignal.addEventListener("abort", onAbort, { once: true });
        });
      }
      return gen();
    });

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: streamSpy as any,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage(
        [{ type: "human", content: "hi" }],
        {},
        onComplete,
      );
    });

    act(() => {
      result.current.cancel();
    });

    await waitFor(() => {
      expect(onComplete).toHaveBeenCalledTimes(1);
    });
  });

  it("ignores subgraph values events (namespaced)", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "ai-1",
            content: "Parent msg",
            type: "AIMessageChunk",
            tool_call_chunks: [],
          },
          { langgraph_node: "agent" } satisfies LangGraphTupleMetadata,
        ],
      },
      // subgraph values event — must not overwrite lastValuesMessages
      {
        event: "values|tools:tc-1",
        data: {
          messages: [
            {
              id: "sub-internal",
              type: "ai" as const,
              content: "subgraph-only state",
            },
          ],
        },
      },
      // parent values event with authoritative state
      {
        event: "values",
        data: {
          messages: [
            { id: "user-1", type: "human" as const, content: "hi" },
            { id: "ai-1", type: "ai" as const, content: "Parent final" },
          ],
        },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage(
        [{ id: "user-1", type: "human", content: "hi" }],
        {},
      );
    });

    await waitFor(() => {
      const parentAi = result.current.messages.find((m) => m.id === "ai-1");
      expect(parentAi).toBeDefined();
      expect(parentAi!.content).toEqual("Parent final");
      // subgraph values event did not leak into parent reconcile
      const subInternal = result.current.messages.find(
        (m) => m.id === "sub-internal",
      );
      expect(subInternal).toBeUndefined();
    });
  });

  it("routes namespaced updates to onSubgraphUpdates, not onUpdates", async () => {
    const onUpdates = vi.fn();
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "updates|tools:tc-1",
        data: { some_subgraph_node: { messages: [] } },
      },
      {
        event: "updates",
        data: { agent: { messages: [] } },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
        eventHandlers: { onUpdates },
      }),
    );

    act(() => {
      result.current.sendMessage([{ type: "human", content: "hi" }], {});
    });

    await waitFor(() => {
      expect(onUpdates).toHaveBeenCalledTimes(1);
    });
  });

  it("passes stripped event type to onCustomEvent for namespaced events", async () => {
    const onCustomEvent = vi.fn();
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "my-channel|subgraph:xyz",
        data: { payload: 42 },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
        eventHandlers: { onCustomEvent },
      }),
    );

    act(() => {
      result.current.sendMessage([{ type: "human", content: "hi" }], {});
    });

    await waitFor(() => {
      expect(onCustomEvent).toHaveBeenCalledWith("my-channel", { payload: 42 });
    });
  });

  it("fires onSubgraphValues with namespace for namespaced values events", async () => {
    const onValues = vi.fn();
    const onSubgraphValues = vi.fn();
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "values|tools:tc-1",
        data: { messages: [{ id: "sub-1", type: "ai", content: "sub" }] },
      },
      {
        event: "values",
        data: { messages: [{ id: "p-1", type: "ai", content: "parent" }] },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
        eventHandlers: { onValues, onSubgraphValues },
      }),
    );

    act(() => {
      result.current.sendMessage([{ type: "human", content: "hi" }], {});
    });

    await waitFor(() => {
      expect(onSubgraphValues).toHaveBeenCalledTimes(1);
      expect(onSubgraphValues).toHaveBeenCalledWith("tools:tc-1", {
        messages: [{ id: "sub-1", type: "ai", content: "sub" }],
      });
      expect(onValues).toHaveBeenCalledTimes(1);
      expect(onValues).toHaveBeenCalledWith({
        messages: [{ id: "p-1", type: "ai", content: "parent" }],
      });
    });
  });

  it("fires onSubgraphUpdates with namespace for namespaced updates events", async () => {
    const onUpdates = vi.fn();
    const onSubgraphUpdates = vi.fn();
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "updates|tools:tc-1",
        data: { some_subgraph_node: { messages: [] } },
      },
      {
        event: "updates",
        data: { agent: { messages: [] } },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
        eventHandlers: { onUpdates, onSubgraphUpdates },
      }),
    );

    act(() => {
      result.current.sendMessage([{ type: "human", content: "hi" }], {});
    });

    await waitFor(() => {
      expect(onSubgraphUpdates).toHaveBeenCalledTimes(1);
      expect(onSubgraphUpdates).toHaveBeenCalledWith("tools:tc-1", {
        some_subgraph_node: { messages: [] },
      });
      expect(onUpdates).toHaveBeenCalledTimes(1);
      expect(onUpdates).toHaveBeenCalledWith({ agent: { messages: [] } });
    });
  });

  it("routes events from multiple namespaces independently", async () => {
    const onSubgraphUpdates = vi.fn();
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      { event: "updates|tools:tc-1", data: { node_a: { step: 1 } } },
      { event: "updates|tools:tc-2", data: { node_b: { step: 1 } } },
      { event: "updates|tools:tc-1", data: { node_a: { step: 2 } } },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
        eventHandlers: { onSubgraphUpdates },
      }),
    );

    act(() => {
      result.current.sendMessage([{ type: "human", content: "hi" }], {});
    });

    await waitFor(() => {
      expect(onSubgraphUpdates).toHaveBeenCalledTimes(3);
    });
    expect(onSubgraphUpdates.mock.calls).toEqual([
      ["tools:tc-1", { node_a: { step: 1 } }],
      ["tools:tc-2", { node_b: { step: 1 } }],
      ["tools:tc-1", { node_a: { step: 2 } }],
    ]);
  });

  it("surfaces the tool-call message and interrupt from a subgraph interrupt", async () => {
    const onSubgraphUpdates = vi.fn();
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      // AIMessage with tool_calls emitted by the subgraph LLM node
      {
        event: "updates|weatherAgent:model:abc",
        data: {
          "weatherAgent:model:abc": {
            messages: [
              {
                id: "ai-1",
                type: "ai",
                content: "",
                tool_calls: [{ name: "ask_location", id: "tc-1", args: {} }],
              },
            ],
          },
        },
      },
      // interrupt raised by the subgraph tool node
      {
        event: "updates|weatherAgent:tools:def",
        data: {
          __interrupt__: [{ id: "int-1", value: { awaiting: "location" } }],
        },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
        eventHandlers: { onSubgraphUpdates },
      }),
    );

    act(() => {
      result.current.sendMessage([{ type: "human", content: "weather?" }], {});
    });

    await waitFor(() => {
      expect(result.current.interrupt).toEqual({
        id: "int-1",
        value: { awaiting: "location" },
      });
    });

    const aiMessage = result.current.messages.find((m) => m.id === "ai-1") as
      | { tool_calls?: { name: string }[] }
      | undefined;
    expect(aiMessage).toBeDefined();
    expect(aiMessage!.tool_calls?.[0]!.name).toEqual("ask_location");
    // existing subgraph callback still fires for both events
    expect(onSubgraphUpdates).toHaveBeenCalledTimes(2);
  });

  it("does not let a later subgraph update clear an active interrupt", async () => {
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "updates|sub:tools:1",
        data: {
          __interrupt__: [{ id: "int-1", value: { awaiting: "location" } }],
        },
      },
      // a subsequent non-interrupt subgraph update must not wipe it
      {
        event: "updates|sub:model:2",
        data: { "sub:model:2": { messages: [] } },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
      }),
    );

    act(() => {
      result.current.sendMessage([{ type: "human", content: "hi" }], {});
    });

    await waitFor(() => {
      expect(result.current.interrupt).toEqual({
        id: "int-1",
        value: { awaiting: "location" },
      });
    });
  });

  it("fires onSubgraphValues when onValues is not registered", async () => {
    const onSubgraphValues = vi.fn();
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "values|tools:tc-1",
        data: { messages: [{ id: "s", type: "ai", content: "x" }] },
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
        eventHandlers: { onSubgraphValues },
      }),
    );

    act(() => {
      result.current.sendMessage([{ type: "human", content: "hi" }], {});
    });

    await waitFor(() => {
      expect(onSubgraphValues).toHaveBeenCalledTimes(1);
      expect(onSubgraphValues).toHaveBeenCalledWith("tools:tc-1", {
        messages: [{ id: "s", type: "ai", content: "x" }],
      });
    });
  });

  it("fires onSubgraphError in addition to onError for namespaced errors", async () => {
    const onError = vi.fn();
    const onSubgraphError = vi.fn();
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages",
        data: [
          {
            id: "ai-1",
            type: "AIMessageChunk",
            content: "ok",
            tool_call_chunks: [],
          },
          { langgraph_node: "agent" } satisfies LangGraphTupleMetadata,
        ],
      },
      { event: "error|tools:tc-1", data: { message: "sub boom" } },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
        eventHandlers: { onError, onSubgraphError },
      }),
    );

    act(() => {
      result.current.sendMessage([{ type: "human", content: "hi" }], {});
    });

    await waitFor(() => {
      expect(onError).toHaveBeenCalledWith({ message: "sub boom" });
      expect(onSubgraphError).toHaveBeenCalledWith("tools:tc-1", {
        message: "sub boom",
      });
      // parent message is not marked incomplete for subgraph error
      const parentAi = result.current.messages.find((m) => m.id === "ai-1");
      expect(parentAi).toBeDefined();
      expect(
        (parentAi as unknown as { status?: { type: string } })?.status?.type,
      ).not.toBe("incomplete");
    });
  });

  it("merges event namespace into tupleMetadata passed to onMessageChunk", async () => {
    const onMessageChunk = vi.fn();
    const mockStreamCallback = mockStreamCallbackFactory([
      metadataEvent,
      {
        event: "messages|tools:tc-1",
        data: [
          {
            id: "sub-chunk-1",
            type: "AIMessageChunk",
            content: "hello",
            tool_call_chunks: [],
          },
          { langgraph_node: "tools" } satisfies LangGraphTupleMetadata,
        ],
      },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
        eventHandlers: { onMessageChunk },
      }),
    );

    act(() => {
      result.current.sendMessage([{ type: "human", content: "hi" }], {});
    });

    await waitFor(() => {
      expect(onMessageChunk).toHaveBeenCalled();
      const [chunk, metadata] = onMessageChunk.mock.calls[0]!;
      expect(chunk).toMatchObject({ id: "sub-chunk-1", content: "hello" });
      expect(metadata).toMatchObject({
        langgraph_node: "tools",
        namespace: "tools:tc-1",
      });
      // also persisted in messageMetadata so useLangGraphMessageMetadata can see it
      expect(result.current.messageMetadata.get("sub-chunk-1")).toMatchObject({
        langgraph_node: "tools",
        namespace: "tools:tc-1",
      });
    });
  });

  it("continues processing after an event callback throws", async () => {
    const callbackError = new Error("values callback failed");
    const onCustomEvent = vi.fn();
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    onTestFinished(() => consoleError.mockRestore());
    const mockStreamCallback = mockStreamCallbackFactory([
      { event: "values", data: { messages: [] } },
      { event: "after-values", data: { ok: true } },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
        eventHandlers: {
          onValues: () => {
            throw callbackError;
          },
          onCustomEvent,
        },
      }),
    );

    await act(() =>
      result.current.sendMessage([{ type: "human", content: "hi" }], {}),
    );

    expect(onCustomEvent).toHaveBeenCalledWith("after-values", { ok: true });
    expect(consoleError).toHaveBeenCalledWith(
      "[react-langgraph] onValues callback threw an error",
      callbackError,
    );
  });

  it("handles rejected event callback promises", async () => {
    const callbackError = new Error("custom callback failed");
    const onMetadata = vi.fn();
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    onTestFinished(() => consoleError.mockRestore());
    const mockStreamCallback = mockStreamCallbackFactory([
      { event: "custom-event", data: { value: 1 } },
      { event: "metadata", data: { run_id: "run-1" } },
    ]);

    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallback,
        appendMessage: appendLangChainChunk,
        eventHandlers: {
          onCustomEvent: async () => {
            throw callbackError;
          },
          onMetadata,
        },
      }),
    );

    await act(() =>
      result.current.sendMessage([{ type: "human", content: "hi" }], {}),
    );

    expect(onMetadata).toHaveBeenCalledWith({ run_id: "run-1" });
    await waitFor(() => {
      expect(consoleError).toHaveBeenCalledWith(
        "[react-langgraph] onCustomEvent callback threw an error",
        callbackError,
      );
    });
  });

  it("uses the server order when reconciling unchanged messages", () => {
    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallbackFactory([]),
        appendMessage: appendLangChainChunk,
      }),
    );
    const baseline: LangChainMessage[] = [
      { id: "m1", type: "human", content: "one" },
      { id: "m2", type: "ai", content: "two" },
    ];

    act(() => {
      result.current.setMessages(baseline);
      result.current.reconcileMessages(
        [
          { id: "m2", type: "ai", content: "two" },
          { id: "m1", type: "human", content: "one" },
        ],
        baseline,
      );
    });

    expect(result.current.messages.map((message) => message.id)).toEqual([
      "m2",
      "m1",
    ]);
  });

  it("uses the final server entry for duplicate message ids", () => {
    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallbackFactory([]),
        appendMessage: appendLangChainChunk,
      }),
    );
    const baseline: LangChainMessage[] = [
      { id: "m1", type: "human", content: "old" },
    ];

    act(() => {
      result.current.setMessages(baseline);
      result.current.reconcileMessages(
        [
          { id: "m1", type: "human", content: "first" },
          { id: "m1", type: "human", content: "latest" },
        ],
        baseline,
      );
    });

    expect(result.current.messages).toMatchObject([
      { id: "m1", content: "latest" },
    ]);
  });

  it("ignores invalid UI entries when reconciling loaded history", () => {
    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallbackFactory([]),
        appendMessage: appendLangChainChunk,
      }),
    );
    const card = { type: "ui", id: "ui-1", name: "card", props: {} };
    act(() =>
      result.current.reconcileUIMessages(
        [null, { type: "ui", id: "bad" }, card] as unknown as UIMessage[],
        [],
      ),
    );
    expect(result.current.uiMessages).toEqual([card]);
  });

  it("uses the server order when reconciling unchanged UI messages", () => {
    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallbackFactory([]),
        appendMessage: appendLangChainChunk,
      }),
    );
    const baseline: UIMessage[] = [
      { type: "ui", id: "ui-1", name: "card", props: { value: 1 } },
      { type: "ui", id: "ui-2", name: "card", props: { value: 2 } },
    ];

    act(() => {
      result.current.setUIMessages(baseline);
      result.current.reconcileUIMessages(
        [
          { type: "ui", id: "ui-2", name: "card", props: { value: 2 } },
          { type: "ui", id: "ui-1", name: "card", props: { value: 1 } },
        ],
        baseline,
      );
    });

    expect(result.current.uiMessages.map((message) => message.id)).toEqual([
      "ui-2",
      "ui-1",
    ]);
  });

  it("keeps an unmatched message in its live position during a partial reconcile", () => {
    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallbackFactory([]),
        appendMessage: appendLangChainChunk,
      }),
    );
    const baseline: LangChainMessage[] = [
      { id: "user-1", type: "human", content: "question" },
      { id: "ai-1", type: "ai", content: "working" },
      {
        id: "tool-1",
        type: "tool",
        content: "result",
        tool_call_id: "call-1",
        name: "search",
        status: "success",
      },
      { id: "ai-2", type: "ai", content: "answer" },
    ];

    act(() => {
      result.current.setMessages(baseline);
      result.current.reconcileMessages(
        [baseline[0]!, baseline[1]!, baseline[3]!],
        baseline,
        { snapshotIsComplete: false },
      );
    });

    expect(result.current.messages.map((message) => message.id)).toEqual([
      "user-1",
      "ai-1",
      "tool-1",
      "ai-2",
    ]);
  });

  it("adds server-appended UI messages during an idle reconcile", () => {
    const { result } = renderHook(() =>
      useLangGraphMessages({
        stream: mockStreamCallbackFactory([]),
        appendMessage: appendLangChainChunk,
      }),
    );
    const baseline: UIMessage[] = [
      { type: "ui", id: "ui-1", name: "card", props: { value: 1 } },
    ];

    act(() => {
      result.current.setUIMessages(baseline);
      result.current.reconcileUIMessages(
        [
          baseline[0]!,
          { type: "ui", id: "ui-2", name: "card", props: { value: 2 } },
        ],
        baseline,
      );
    });

    expect(result.current.uiMessages.map((message) => message.id)).toEqual([
      "ui-1",
      "ui-2",
    ]);
  });
});

describe("removals across cancellation and idle reconciliation", () => {
  it.each(["ai-1", "__remove_all__"])(
    "keeps a same-payload re-add after %s when cancelled",
    async (removedId) => {
      const handled = Promise.withResolvers<void>();
      const replacement: LangChainMessage = {
        id: "ai-1",
        type: "ai",
        content: "replacement",
      };
      const stream: LangGraphStreamCallback<LangChainMessage> =
        async function* (_messages, config) {
          yield {
            event: "messages",
            data: [
              {
                id: "ai-1",
                type: "AIMessageChunk",
                content: "old",
                tool_call_chunks: [],
              },
              { langgraph_node: "old" },
            ],
          };
          yield {
            event: "values",
            data: {
              messages: [
                {
                  id: removedId,
                  type: "remove",
                  content: [],
                },
                replacement,
              ],
            },
          };
          handled.resolve();
          await new Promise<void>((resolve) => {
            if (config.abortSignal.aborted) resolve();
            else
              config.abortSignal.addEventListener("abort", () => resolve(), {
                once: true,
              });
          });
        };
      const { result } = renderHook(() =>
        useLangGraphMessages({ stream, appendMessage: appendLangChainChunk }),
      );
      let sending = Promise.resolve();
      act(() => {
        sending = result.current.sendMessage([], {});
      });
      await act(async () => {
        await handled.promise;
        result.current.cancel();
        await sending;
      });
      expect(result.current.messages).toEqual([replacement]);
      expect(result.current.messageMetadata.size).toBe(0);
    },
  );

  it.each([
    { removedId: "m2", expected: ["m1"] },
    { removedId: "__remove_all__", expected: [] },
  ])(
    "applies $removedId during an idle history reconcile",
    ({ removedId, expected }) => {
      const { result } = renderHook(() =>
        useLangGraphMessages({
          stream: mockStreamCallbackFactory([]),
          appendMessage: appendLangChainChunk,
        }),
      );
      const baseline: LangChainMessage[] = [
        { id: "m1", type: "human", content: "keep" },
        { id: "m2", type: "ai", content: "remove" },
      ];
      act(() => {
        result.current.setMessages(baseline);
        result.current.reconcileMessages(
          [
            baseline[0]!,
            {
              id: removedId,
              type: "remove",
              content: [],
            },
          ],
          baseline,
        );
      });
      expect(result.current.messages.map((message) => message.id)).toEqual(
        expected,
      );
    },
  );
});
