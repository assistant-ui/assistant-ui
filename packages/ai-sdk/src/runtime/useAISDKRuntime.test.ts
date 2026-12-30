// @vitest-environment jsdom

import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { convertToModelMessages, validateUIMessages } from "ai";
import { ToolResponse } from "assistant-stream";
import type { UIMessage } from "@ai-sdk/react";
import {
  createSuggestionAdapter,
  type MessageFormatRepository,
} from "@assistant-ui/core";

// Mock only the sibling module that requires AUI store context (not available
// in isolation). Every other dependency — useExternalStoreRuntime,
// useToolInvocations, the message converter — runs for real.
vi.mock("./useExternalHistory", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("./useExternalHistory")>();
  return {
    ...original,
    useExternalHistory: vi.fn(() => ({
      isLoading: false,
      deleteMessage: vi.fn().mockResolvedValue(undefined),
      markRunCancelled: vi.fn(),
      persistToolInteractions: vi.fn().mockResolvedValue(undefined),
      persistToolApprovalResponses: vi.fn().mockResolvedValue(undefined),
    })),
  };
});

import { useExternalHistory } from "./useExternalHistory";
import { useAISDKRuntime } from "./useAISDKRuntime";
import { aiSDKExtras } from "../aiSDKExtras";
import { aiSDKV6FormatAdapter } from "../adapters/aiSDKFormatAdapter";

const createChatHelpers = (messages: any[] = []) => {
  let currentMessages = [...messages];

  const chatHelpers: any = {
    id: "chat-1",
    status: "ready",
    error: null,
    messages: currentMessages,
    setMessages: vi.fn((next: any) => {
      currentMessages =
        typeof next === "function" ? next(currentMessages) : [...next];
      chatHelpers.messages = currentMessages;
      return currentMessages;
    }),
    sendMessage: vi.fn().mockResolvedValue(undefined),
    regenerate: vi.fn().mockResolvedValue(undefined),
    addToolResult: vi.fn(),
    addToolOutput: vi.fn(),
    stop: vi.fn(),
  };

  return chatHelpers;
};

const captureUnhandledRejections = async (
  callback: () => Promise<void> | void,
) => {
  const reasons: unknown[] = [];
  const listener = (reason: unknown) => {
    reasons.push(reason);
  };
  const priorListeners = process.listeners("unhandledRejection");
  process.removeAllListeners("unhandledRejection");
  process.on("unhandledRejection", listener);
  try {
    await callback();
    await new Promise((resolve) => setTimeout(resolve, 20));
    return reasons;
  } finally {
    process.removeListener("unhandledRejection", listener);
    for (const prior of priorListeners) {
      process.on("unhandledRejection", prior);
    }
  }
};

const textOf = (message: any): string =>
  message.content
    .filter((part: any) => part.type === "text")
    .map((part: any) => part.text)
    .join("|");

describe("useAISDKRuntime", () => {
  beforeEach(() => {
    vi.mocked(useExternalHistory).mockReturnValue({
      isLoading: false,
      deleteMessage: vi.fn().mockResolvedValue(undefined),
      markRunCancelled: vi.fn(),
      persistToolInteractions: vi.fn().mockResolvedValue(undefined),
      persistToolApprovalResponses: vi.fn().mockResolvedValue(undefined),
    });
  });

  it("sends a new user message through the runtime", async () => {
    const chat = createChatHelpers();

    const { result } = renderHook(() => useAISDKRuntime(chat));

    act(() => {
      result.current.thread.append({
        role: "user",
        content: [{ type: "text", text: "hello" }],
      });
    });

    await waitFor(() => {
      expect(chat.sendMessage).toHaveBeenCalledTimes(1);
    });

    expect(chat.sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        role: "user",
        parts: expect.arrayContaining([
          expect.objectContaining({ type: "text", text: "hello" }),
        ]),
      }),
      expect.anything(),
    );
  });

  it("forwards runConfig as metadata when sending", async () => {
    const chat = createChatHelpers();

    const { result } = renderHook(() => useAISDKRuntime(chat));

    act(() => {
      result.current.thread.append({
        role: "user",
        content: [{ type: "text", text: "hello" }],
        runConfig: { custom: { model: "gpt-6-luna" } },
      });
    });

    await waitFor(() => {
      expect(chat.sendMessage).toHaveBeenCalledWith(expect.anything(), {
        metadata: { custom: { model: "gpt-6-luna" } },
      });
    });
  });

  it("adopts a rejected stop so cancellation is not an unhandled rejection", async () => {
    const abortError = new Error("signal is aborted without reason");
    abortError.name = "AbortError";
    const chat = createChatHelpers();
    let stopCalls = 0;
    let rejectStop!: (error: unknown) => void;
    chat.stop = () => {
      stopCalls += 1;
      return new Promise((_, reject) => {
        rejectStop = reject;
      });
    };
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    try {
      const { result } = renderHook(() => useAISDKRuntime(chat));
      const unhandledRejections = await captureUnhandledRejections(async () => {
        await act(async () => {
          result.current.thread.cancelRun();
          rejectStop(abortError);
        });
      });

      expect(stopCalls).toBe(1);
      expect(unhandledRejections).toEqual([]);
      expect(consoleError).not.toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });

  const createStoppableChat = () => {
    let resolveStop!: () => void;
    const chat = createChatHelpers([
      {
        id: "assistant-1",
        role: "assistant",
        parts: [{ type: "text", text: "partial", state: "streaming" }],
      },
    ]);
    chat.status = "streaming";
    chat.stop = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveStop = resolve;
        }),
    );
    return { chat, resolveStop: () => resolveStop() };
  };

  it("marks only the stopped output cancelled", async () => {
    const { chat, resolveStop } = createStoppableChat();

    const { result, rerender } = renderHook(() => useAISDKRuntime(chat));

    act(() => {
      result.current.thread.cancelRun();
    });
    rerender();

    expect(
      result.current.thread.getState().messages.at(-1)?.status,
    ).toMatchObject({ type: "running" });

    act(() => {
      chat.status = "ready";
      rerender();
    });

    await waitFor(() => {
      expect(
        result.current.thread.getState().messages.at(-1)?.status,
      ).toMatchObject({
        type: "incomplete",
        reason: "cancelled",
      });
    });

    await act(async () => {
      resolveStop();
      await Promise.resolve();
    });

    act(() => {
      chat.setMessages([
        {
          id: "assistant-2",
          role: "assistant",
          parts: [{ type: "text", text: "replacement" }],
        },
      ]);
      rerender();
    });
    await waitFor(() => {
      expect(
        result.current.thread.getState().messages.at(-1)?.status,
      ).toMatchObject({ type: "complete", reason: "unknown" });
    });

    act(() => {
      chat.setMessages([
        {
          id: "assistant-1",
          role: "assistant",
          parts: [{ type: "text", text: "partial" }],
        },
      ]);
      chat.status = "streaming";
      rerender();
    });

    expect(
      result.current.thread.getState().messages.at(-1)?.status,
    ).toMatchObject({ type: "running" });

    act(() => {
      chat.status = "ready";
      rerender();
    });

    await waitFor(() => {
      expect(
        result.current.thread.getState().messages.at(-1)?.status,
      ).toMatchObject({
        type: "complete",
        reason: "unknown",
      });
    });
  });

  it("keeps the stopped output cancelled through the next turn", async () => {
    const chat = createChatHelpers([
      { id: "u1", role: "user", parts: [{ type: "text", text: "hi" }] },
      {
        id: "assistant-1",
        role: "assistant",
        parts: [{ type: "text", text: "partial", state: "streaming" }],
      },
    ]);
    chat.status = "streaming";

    const { result, rerender } = renderHook(() => useAISDKRuntime(chat));

    await act(async () => {
      result.current.thread.cancelRun();
    });
    act(() => {
      chat.status = "ready";
      rerender();
    });

    await waitFor(() => {
      expect(
        result.current.thread.getState().messages.at(-1)?.status,
      ).toMatchObject({ type: "incomplete", reason: "cancelled" });
    });

    act(() => {
      chat.setMessages([
        ...chat.messages,
        { id: "u2", role: "user", parts: [{ type: "text", text: "next" }] },
        {
          id: "assistant-2",
          role: "assistant",
          parts: [{ type: "text", text: "answer" }],
        },
      ]);
      rerender();
    });

    await waitFor(() => {
      const messages = result.current.thread.getState().messages;
      expect(
        messages.find((message) => message.id === "assistant-1")?.status,
      ).toMatchObject({ type: "incomplete", reason: "cancelled" });
      expect(messages.at(-1)?.status).toMatchObject({
        type: "complete",
        reason: "unknown",
      });
    });
  });

  it("retracts the cancellation when the provider picks the message back up", async () => {
    const chat = createChatHelpers([
      {
        id: "assistant-1",
        role: "assistant",
        parts: [{ type: "text", text: "partial", state: "streaming" }],
      },
    ]);
    chat.status = "streaming";

    const { result, rerender } = renderHook(() => useAISDKRuntime(chat));

    await act(async () => {
      result.current.thread.cancelRun();
    });
    act(() => {
      chat.status = "ready";
      rerender();
    });

    await waitFor(() => {
      expect(
        result.current.thread.getState().messages.at(-1)?.status,
      ).toMatchObject({ type: "incomplete", reason: "cancelled" });
    });

    act(() => {
      chat.status = "streaming";
      rerender();
    });
    act(() => {
      chat.status = "ready";
      rerender();
    });

    await waitFor(() => {
      expect(
        result.current.thread.getState().messages.at(-1)?.status,
      ).toMatchObject({ type: "complete", reason: "unknown" });
    });
  });

  it("does not mark completed output cancelled when already idle", async () => {
    const chat = createChatHelpers([
      {
        id: "assistant-1",
        role: "assistant",
        parts: [{ type: "text", text: "finished" }],
      },
    ]);

    const { result, rerender } = renderHook(() => useAISDKRuntime(chat));

    act(() => {
      result.current.thread.cancelRun();
      rerender();
    });

    await waitFor(() => {
      expect(
        result.current.thread.getState().messages.at(-1)?.status,
      ).toMatchObject({ type: "complete", reason: "unknown" });
    });
  });

  it("keeps rendering through a run when the last assistant message has malformed parts", () => {
    const chat = createChatHelpers([
      { id: "user-1", role: "user", parts: [{ type: "text", text: "hi" }] },
      {
        id: "assistant-1",
        role: "assistant",
        parts: [
          null,
          { text: "no type" },
          { type: "text" },
          { type: "text", text: "yo" },
        ],
      },
    ]);
    chat.status = "submitted";

    const { result, rerender } = renderHook(() => useAISDKRuntime(chat));
    act(() => {
      chat.status = "ready";
      rerender();
    });

    expect(textOf(result.current.thread.getState().messages.at(-1))).toBe("yo");
  });

  it("marks output cancelled while a client tool is still executing", async () => {
    let resolveTool!: (value: string) => void;
    const execute = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          resolveTool = resolve;
        }),
    );
    const chat = createChatHelpers();

    const { result, rerender } = renderHook(() => useAISDKRuntime(chat));
    const unregister = result.current.registerModelContextProvider({
      getModelContext: () => ({
        tools: {
          weather: {
            parameters: { type: "object", properties: {} },
            execute,
          },
        },
      }),
    });

    try {
      act(() => {
        chat.setMessages([
          {
            id: "assistant-1",
            role: "assistant",
            parts: [
              {
                type: "tool-weather",
                toolCallId: "tool-1",
                state: "input-available",
                input: { city: "London" },
              },
            ],
          },
        ]);
        rerender();
      });

      await waitFor(() => {
        expect(execute).toHaveBeenCalledOnce();
        expect(result.current.thread.getState().isRunning).toBe(true);
      });

      act(() => {
        result.current.thread.cancelRun();
        chat.setMessages([
          {
            id: "assistant-1",
            role: "assistant",
            parts: [{ type: "text", text: "stopped" }],
          },
        ]);
        resolveTool("sunny");
        rerender();
      });

      await waitFor(() => {
        expect(
          result.current.thread.getState().messages.at(-1)?.status,
        ).toMatchObject({ type: "incomplete", reason: "cancelled" });
      });
    } finally {
      unregister();
    }
  });

  it("reports non-AbortError cancellation failures", async () => {
    const stopError = new Error("stop failed");
    const chat = createChatHelpers();
    chat.stop = vi.fn().mockRejectedValue(stopError);
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    try {
      const { result } = renderHook(() => useAISDKRuntime(chat));

      act(() => {
        result.current.thread.cancelRun();
      });

      await waitFor(() => {
        expect(consoleError).toHaveBeenCalledWith(
          "[ExternalStoreThreadRuntimeCore] onCancel callback rejected",
          stopError,
        );
      });
    } finally {
      consoleError.mockRestore();
    }
  });

  it("cancels pending tool calls before sending a new message", async () => {
    const chat = createChatHelpers([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-weather",
            toolCallId: "tc-1",
            state: "input-available",
            input: { city: "NYC" },
          },
          {
            type: "tool-weather",
            toolCallId: "tc-2",
            state: "output-available",
            input: { city: "LA" },
            output: { temp: 70 },
          },
        ],
      },
    ]);

    const { result } = renderHook(() => useAISDKRuntime(chat));

    // Wait for the runtime to process the initial messages
    await waitFor(() => {
      expect(result.current.thread.getState().messages.length).toBeGreaterThan(
        0,
      );
    });

    act(() => {
      result.current.thread.append({
        role: "user",
        content: [{ type: "text", text: "continue" }],
      });
    });

    await waitFor(() => {
      expect(chat.sendMessage).toHaveBeenCalledTimes(1);
    });

    // Pending tool (tc-1) should be marked as cancelled
    expect(chat.messages[0].parts[0].state).toBe("output-error");
    expect(chat.messages[0].parts[0].errorText).toBe(
      "User cancelled tool call by sending a new message.",
    );
    // Completed tool (tc-2) should remain unchanged
    expect(chat.messages[0].parts[1].state).toBe("output-available");
  });

  const STOPPED =
    "The user stopped this run before the call returned, so it may or may not have run. Check before you repeat it.";

  describe("a call a failed run left open", () => {
    const UNKNOWN =
      "[assistant-ui:unknown-outcome] The run stopped before this call returned, so it may or may not have run. Check before you repeat it.";

    const failedRun = (
      state: "input-available" | "input-streaming",
      after: any[] = [],
    ) => {
      const chat = createChatHelpers([
        {
          id: "u1",
          role: "user",
          parts: [{ type: "text", text: "Send the invite to Anna" }],
        },
        {
          id: "a1",
          role: "assistant",
          parts: [
            {
              type: "tool-send_email",
              toolCallId: "tc-1",
              state,
              input: { to: "anna@example.com" },
            },
          ],
        },
        ...after,
      ]);
      chat.status = "error";
      chat.error = new Error("network error");
      return chat;
    };

    const sendFollowUp = async (
      chat: any,
      before?: (
        result: { current: ReturnType<typeof useAISDKRuntime> },
        rerender: () => void,
      ) => void,
      options?: Parameters<typeof useAISDKRuntime>[1],
    ) => {
      const { result, rerender } = renderHook(() =>
        useAISDKRuntime(chat, options),
      );
      await waitFor(() => {
        expect(
          result.current.thread.getState().messages.length,
        ).toBeGreaterThanOrEqual(2);
      });
      before?.(result, rerender);
      act(() => {
        result.current.thread.append({
          role: "user",
          content: [{ type: "text", text: "Did it go through?" }],
        });
      });
      await waitFor(() => {
        expect(chat.sendMessage).toHaveBeenCalledTimes(1);
      });
      chat.error = null;
      chat.status = "ready";
      rerender();
      return result;
    };

    const expectInterrupted = async (result: {
      current: ReturnType<typeof useAISDKRuntime>;
    }) => {
      await waitFor(() => {
        const message = result.current.thread.getState().messages[1]!;
        // `incomplete` keeps the call interrupted; `other`, not `error`,
        // keeps the message's error box closed.
        expect(message.status).toEqual({ type: "incomplete", reason: "other" });
        const call = message.content[0] as {
          result?: unknown;
          isError?: boolean;
        };
        expect(call.result).toBeUndefined();
        expect(call.isError).toBe(false);
      });
    };

    it("tells the model the outcome is unknown when its arguments were complete", async () => {
      const chat = failedRun("input-available");
      await sendFollowUp(chat);

      const part = chat.messages[1].parts[0];
      expect(part).toMatchObject({ state: "output-error", errorText: UNKNOWN });
      expect(part.toolMetadata).toBeUndefined();
      const checked = await validateUIMessages({ messages: chat.messages });
      const [, , tool] = await convertToModelMessages(checked);
      expect(tool).toMatchObject({
        role: "tool",
        content: [
          {
            type: "tool-result",
            toolCallId: "tc-1",
            output: { type: "error-text", value: UNKNOWN },
          },
        ],
      });
    });

    it("keeps the call interrupted, without an error box, after the next message", async () => {
      const chat = failedRun("input-available");
      const result = await sendFollowUp(chat);

      await expectInterrupted(result);
    });

    it("keeps the call interrupted when the stored thread is loaded again", async () => {
      const chat = createChatHelpers([
        {
          id: "u1",
          role: "user",
          parts: [{ type: "text", text: "Send the invite to Anna" }],
        },
        {
          id: "a1",
          role: "assistant",
          parts: [
            {
              type: "tool-send_email",
              toolCallId: "tc-1",
              state: "output-error",
              input: { to: "anna@example.com" },
              errorText: "[assistant-ui:unknown-outcome] Earlier wording.",
            },
          ],
        },
      ]);
      const { result } = renderHook(() => useAISDKRuntime(chat));

      await expectInterrupted(result);
    });

    it("still tells the model the outcome is unknown when the host cleared the error first", async () => {
      const chat = failedRun("input-available");
      chat.messages[1].parts.unshift({ type: "text", text: "Sending" });
      await sendFollowUp(chat, (result, rerender) => {
        chat.error = null;
        chat.status = "ready";
        rerender();
        expect(
          result.current.thread.getState().messages[1]?.status,
        ).toMatchObject({
          type: "requires-action",
          reason: "tool-calls",
        });
      });

      expect(chat.messages[1].parts[1].errorText).toBe(UNKNOWN);
    });

    it("still cancels a call to a tool registered in the browser", async () => {
      const chat = failedRun("input-available");
      await sendFollowUp(chat, (result) => {
        result.current.registerModelContextProvider({
          getModelContext: () => ({
            tools: {
              send_email: {
                parameters: { type: "object", properties: {} },
                execute: vi.fn(),
              },
            },
          }),
        });
      });

      expect(chat.messages[1].parts[0].errorText).toBe(
        "User cancelled tool call by sending a new message.",
      );
    });

    it("tells the model the outcome is unknown for a tool the provider runs", async () => {
      const chat = failedRun("input-available");
      await sendFollowUp(chat, (result) => {
        result.current.registerModelContextProvider({
          getModelContext: () => ({
            tools: {
              send_email: {
                type: "provider",
                providerId: "test.send_email",
                args: {},
              },
            },
          }),
        });
      });

      expect(chat.messages[1].parts[0].errorText).toBe(UNKNOWN);
    });

    it("keeps the error box closed when the history stored the run as failed", async () => {
      const chat = createChatHelpers([
        {
          id: "u1",
          role: "user",
          parts: [{ type: "text", text: "Send the invite to Anna" }],
        },
        {
          id: "a1",
          role: "assistant",
          parts: [
            {
              type: "tool-send_email",
              toolCallId: "tc-1",
              state: "output-error",
              input: { to: "anna@example.com" },
              errorText: UNKNOWN,
            },
          ],
        },
      ]);
      const { result } = renderHook(() => useAISDKRuntime(chat));
      act(() => {
        vi.mocked(useExternalHistory).mock.calls.at(-1)![11]!(
          new Map([["a1", { type: "incomplete", reason: "error" }]]),
        );
      });

      await expectInterrupted(result);
    });

    it("keeps the call interrupted when the host staged an assistant message after it", async () => {
      // Consecutive assistant messages join, and the joined message takes the
      // status of the last one.
      const chat = failedRun("input-available", [
        {
          id: "a2",
          role: "assistant",
          parts: [{ type: "text", text: "Connection lost." }],
        },
      ]);
      const result = await sendFollowUp(chat);

      expect(chat.messages[1].parts[0].errorText).toBe(UNKNOWN);
      await expectInterrupted(result);
    });

    it("still tells the model the outcome is unknown when a user message was staged before the error", async () => {
      const chat = failedRun("input-available", [
        {
          id: "u-staged",
          role: "user",
          parts: [{ type: "text", text: "Also book the room" }],
        },
      ]);
      await sendFollowUp(chat);

      expect(chat.messages[1].parts[0].errorText).toBe(UNKNOWN);
    });

    it("keeps the call interrupted after the thread is stored and loaded through the AI SDK format", async () => {
      const chat = failedRun("input-available");
      await sendFollowUp(chat);

      const stored = chat.messages.map((message: UIMessage) => ({
        id: message.id,
        parent_id: null,
        format: aiSDKV6FormatAdapter.format,
        content: JSON.parse(
          JSON.stringify(
            aiSDKV6FormatAdapter.encode({ parentId: null, message }),
          ),
        ),
      }));
      const loaded = createChatHelpers(
        stored.map((row: any) => aiSDKV6FormatAdapter.decode(row).message),
      );
      const { result } = renderHook(() => useAISDKRuntime(loaded));

      await expectInterrupted(result);
    });

    it("gives the unknown outcome to a tool the client only renders, and keeps a human tool cancelled", async () => {
      // A tool with only a renderer is not in the model context, so it reads
      // as a server tool. Registering it as `human` keeps it cancelled.
      const renderedOnly = failedRun("input-available");
      await sendFollowUp(renderedOnly);
      expect(renderedOnly.messages[1].parts[0].errorText).toBe(UNKNOWN);

      const human = failedRun("input-available");
      await sendFollowUp(human, (result) => {
        result.current.registerModelContextProvider({
          getModelContext: () => ({
            tools: {
              send_email: {
                type: "human",
                parameters: { type: "object", properties: {} },
              },
            },
          }),
        });
      });
      expect(human.messages[1].parts[0].errorText).toBe(
        "User cancelled tool call by sending a new message.",
      );
    });

    it.each([
      "error",
      "other",
      "length",
      "content-filter",
      "tool-calls",
    ] as const)(
      "uses the stored %s interruption for an open backend call",
      async (reason) => {
        const chat = failedRun("input-available");
        chat.error = null;
        chat.status = "ready";
        await sendFollowUp(chat, () => {
          act(() => {
            vi.mocked(useExternalHistory).mock.calls.at(-1)![11]!(
              new Map([["a1", { type: "incomplete", reason }]]),
            );
          });
        });
        expect(chat.messages[1].parts[0].errorText).toBe(UNKNOWN);
      },
    );

    it("does not assign an earlier pending call to a later failure", async () => {
      const chat = failedRun("input-available", [
        {
          id: "u2",
          role: "user",
          parts: [{ type: "text", text: "Check my calendar" }],
        },
        {
          id: "a2",
          role: "assistant",
          parts: [
            {
              type: "tool-calendar",
              toolCallId: "tc-2",
              state: "input-available",
              input: {},
            },
          ],
        },
      ]);
      await sendFollowUp(chat);
      expect(chat.messages[1].parts[0].errorText).toBe(
        "User cancelled tool call by sending a new message.",
      );
      expect(chat.messages[3].parts[0].errorText).toBe(UNKNOWN);
    });

    it("tells the model the user stopped a stored run and its open call may have run, when a later run fails", async () => {
      const chat = failedRun("input-available");
      chat.error = null;
      chat.status = "ready";
      const { result, rerender } = renderHook(() => useAISDKRuntime(chat));
      act(() => {
        vi.mocked(useExternalHistory).mock.calls.at(-1)![11]!(
          new Map([["a1", { type: "incomplete", reason: "cancelled" }]]),
        );
      });
      chat.error = new Error("a later run failed");
      chat.status = "error";
      rerender();
      act(() => {
        result.current.thread.append({
          role: "user",
          content: [{ type: "text", text: "Did it go through?" }],
        });
      });
      await waitFor(() => {
        expect(chat.sendMessage).toHaveBeenCalledTimes(1);
      });

      expect(chat.messages[1].parts[0].errorText).toBe(STOPPED);
    });

    it("gives the unknown outcome when the provider resumes a stored stopped run and the resumed run fails", async () => {
      const chat = failedRun("input-available");
      chat.error = null;
      chat.status = "ready";
      const { result, rerender } = renderHook(() => useAISDKRuntime(chat));
      act(() => {
        vi.mocked(useExternalHistory).mock.calls.at(-1)![11]!(
          new Map([["a1", { type: "incomplete", reason: "cancelled" }]]),
        );
      });
      // The provider resumes the stopped response, and the resumed run fails.
      chat.status = "streaming";
      rerender();
      chat.error = new Error("the resumed run failed");
      chat.status = "error";
      rerender();
      act(() => {
        result.current.thread.append({
          role: "user",
          content: [{ type: "text", text: "Did it go through?" }],
        });
      });
      await waitFor(() => {
        expect(chat.sendMessage).toHaveBeenCalledTimes(1);
      });

      expect(chat.messages[1].parts[0]).toMatchObject({
        state: "output-error",
        errorText: UNKNOWN,
      });
    });

    it("marks only the failed message when assistant messages are not joined", async () => {
      const chat = failedRun("input-available", [
        {
          id: "a2",
          role: "assistant",
          parts: [{ type: "text", text: "Connection lost." }],
        },
      ]);
      const result = await sendFollowUp(chat, undefined, {
        joinStrategy: "none",
      });

      await expectInterrupted(result);
      await waitFor(() => {
        const staged = result.current.thread
          .getState()
          .messages.find((message) => message.id === "a2");
        expect(staged?.status).not.toEqual({
          type: "incomplete",
          reason: "other",
        });
      });
    });

    it("still cancels a call whose arguments were still streaming", async () => {
      const chat = failedRun("input-streaming");
      await sendFollowUp(chat);

      expect(chat.messages[1].parts[0].errorText).toBe(
        "User cancelled tool call by sending a new message.",
      );
    });
  });

  describe("a call open when the user stopped the run", () => {
    const stopThenSend = async (
      state: "input-available" | "input-streaming",
      tool?: Record<string, unknown>,
    ) => {
      const chat = createChatHelpers([
        {
          id: "u1",
          role: "user",
          parts: [{ type: "text", text: "Send the invite to Anna" }],
        },
        {
          id: "a1",
          role: "assistant",
          parts: [
            {
              type: "tool-send_email",
              toolCallId: "tc-1",
              state,
              input: { to: "anna@example.com" },
            },
          ],
        },
      ]);
      chat.status = "streaming";
      const { result, rerender } = renderHook(() => useAISDKRuntime(chat));
      if (tool) {
        act(() => {
          result.current.registerModelContextProvider({
            getModelContext: () => ({ tools: { send_email: tool as any } }),
          });
        });
      }
      await act(async () => {
        result.current.thread.cancelRun();
      });
      act(() => {
        chat.status = "ready";
        rerender();
      });
      act(() => {
        result.current.thread.append({
          role: "user",
          content: [{ type: "text", text: "Continue." }],
        });
      });
      await waitFor(() => {
        expect(chat.sendMessage).toHaveBeenCalledTimes(1);
      });
      rerender();
      return { chat, result };
    };

    it("tells the model that the call may have run, and keeps the message cancelled", async () => {
      const { chat, result } = await stopThenSend("input-available");

      const checked = await validateUIMessages({ messages: chat.messages });
      const [, , tool] = await convertToModelMessages(checked);
      expect(tool).toMatchObject({
        role: "tool",
        content: [
          {
            type: "tool-result",
            toolCallId: "tc-1",
            output: { type: "error-text", value: STOPPED },
          },
        ],
      });
      await waitFor(() => {
        const message = result.current.thread.getState().messages[1]!;
        expect(message.status).toMatchObject({
          type: "incomplete",
          reason: "cancelled",
        });
        expect(message.content[0]).toMatchObject({
          isError: true,
          result: { error: STOPPED },
        });
      });
    });

    it.each([
      ["whose arguments were still streaming", "input-streaming", undefined],
      [
        "to a tool registered in the browser",
        "input-available",
        {
          parameters: { type: "object", properties: {} },
          execute: vi.fn(),
        },
      ],
      [
        "to a human tool",
        "input-available",
        { type: "human", parameters: { type: "object", properties: {} } },
      ],
    ] as const)("still cancels a call %s", async (_, state, tool) => {
      const { chat } = await stopThenSend(state, tool);

      expect(chat.messages[1].parts[0].errorText).toBe(
        "User cancelled tool call by sending a new message.",
      );
    });
  });

  it("sends past an assistant message with malformed parts", async () => {
    const chat = createChatHelpers([
      {
        id: "a1",
        role: "assistant",
        parts: [
          null,
          { text: "no type" },
          {
            type: "tool-weather",
            toolCallId: "tc-1",
            state: "input-available",
            input: { city: "NYC" },
          },
        ],
      },
    ]);

    const { result } = renderHook(() => useAISDKRuntime(chat));
    await waitFor(() => {
      expect(result.current.thread.getState().messages.length).toBeGreaterThan(
        0,
      );
    });

    await act(async () => {
      result.current.thread.append({
        role: "user",
        content: [{ type: "text", text: "continue" }],
      });
    });

    await waitFor(() => {
      expect(chat.sendMessage).toHaveBeenCalledTimes(1);
    });
    expect(chat.messages[0].parts.slice(0, 2)).toEqual([
      null,
      { text: "no type" },
    ]);
    expect(chat.messages[0].parts[2].state).toBe("output-error");
  });

  it("answers a tool call in an earlier assistant message with malformed parts", async () => {
    const chat = createChatHelpers([
      {
        id: "a1",
        role: "assistant",
        parts: [
          null,
          {
            type: "tool-weather",
            toolCallId: "tc-1",
            state: "input-available",
            input: { city: "NYC" },
          },
        ],
      },
      { id: "u2", role: "user", parts: [{ type: "text", text: "and?" }] },
      { id: "a2", role: "assistant", parts: [{ type: "text", text: "ok" }] },
    ]);

    const { result } = renderHook(() => useAISDKRuntime(chat));
    await waitFor(() => {
      expect(result.current.thread.getState().messages.length).toBe(3);
    });

    await act(async () => {
      result.current.thread
        .getMessageById("a1")
        .getMessagePartByToolCallId("tc-1")
        .addToolResult({ temp: 72 });
    });

    await waitFor(() => {
      expect(chat.messages[0].parts[1].state).toBe("output-available");
    });
    expect(chat.messages[0].parts[0]).toBeNull();
    expect(chat.messages[0].parts[1].output).toEqual({ temp: 72 });
  });

  const renderPendingApproval = () => {
    const chat = createChatHelpers([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "dynamic-tool",
            toolName: "mcp_search",
            toolCallId: "tc-1",
            state: "approval-requested",
            input: { q: "hi" },
            approval: { id: "appr-1" },
          },
        ],
      },
    ]);

    const { result } = renderHook(() => useAISDKRuntime(chat));
    return { chat, result };
  };

  it("strips stale approval when cancelling a tool pending approval so history stays valid", async () => {
    const { chat, result } = renderPendingApproval();

    await waitFor(() => {
      expect(result.current.thread.getState().messages.length).toBeGreaterThan(
        0,
      );
    });

    act(() => {
      result.current.thread.append({
        role: "user",
        content: [{ type: "text", text: "what" }],
      });
    });

    await waitFor(() => {
      expect(chat.sendMessage).toHaveBeenCalledTimes(1);
    });

    const part = chat.messages[0].parts[0];
    expect(part.state).toBe("output-error");
    // The pending-approval object must not survive into the terminal state,
    // otherwise AI SDK's validateUIMessages rejects the next request.
    expect(part.approval).toBeUndefined();

    await expect(
      validateUIMessages({ messages: chat.messages }),
    ).resolves.toBeDefined();
  });

  it("cancels a pending tool call left behind a staged message", async () => {
    const { chat, result } = renderPendingApproval();

    await waitFor(() => {
      expect(result.current.thread.getState().messages.length).toBeGreaterThan(
        0,
      );
    });

    act(() => {
      result.current.thread.append({
        role: "user",
        content: [{ type: "text", text: "context" }],
        startRun: false,
      });
    });

    await waitFor(() => {
      expect(chat.messages).toHaveLength(2);
    });

    act(() => {
      result.current.thread.append({
        role: "user",
        content: [{ type: "text", text: "what" }],
      });
    });

    await waitFor(() => {
      expect(chat.sendMessage).toHaveBeenCalledTimes(1);
    });

    const part = chat.messages[0].parts[0];
    expect(part.state).toBe("output-error");
    expect(part.approval).toBeUndefined();

    await expect(
      validateUIMessages({ messages: chat.messages }),
    ).resolves.toBeDefined();
  });

  const createWeatherChat = () =>
    createChatHelpers([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-weather",
            toolCallId: "tc-1",
            state: "input-available",
            input: { city: "NYC" },
          },
        ],
      },
    ]);

  it("attaches a tool artifact to the live part and forwards its result through addToolOutput", async () => {
    const chat = createWeatherChat();

    const { result, rerender } = renderHook(() => useAISDKRuntime(chat));

    await waitFor(() => {
      expect(result.current.thread.getState().messages.length).toBeGreaterThan(
        0,
      );
    });

    act(() => {
      result.current.thread
        .getMessageById("a1")
        .getMessagePartByToolCallId("tc-1")
        .addToolResult(
          new ToolResponse({
            result: { temp: 72 },
            artifact: { preview: "72°F and sunny" },
          }),
        );
    });

    await waitFor(() => {
      expect(chat.addToolOutput).toHaveBeenCalledTimes(1);
    });

    const livePart = result.current.thread
      .getMessageById("a1")
      .getMessagePartByToolCallId("tc-1")
      .getState();
    expect(
      livePart.type === "tool-call" ? livePart.artifact : undefined,
    ).toEqual({ preview: "72°F and sunny" });

    expect(chat.addToolOutput).toHaveBeenCalledWith(
      expect.objectContaining({
        tool: "weather",
        toolCallId: "tc-1",
        output: { temp: 72 },
        options: { metadata: undefined },
      }),
    );
    expect(chat.addToolOutput.mock.calls[0]?.[0]).not.toHaveProperty(
      "artifact",
    );
    expect(chat.addToolResult).not.toHaveBeenCalled();
    expect(
      vi.mocked(useExternalHistory).mock.calls.at(-1)?.[5]?.().get("tc-1"),
    ).toEqual({ preview: "72°F and sunny" });

    chat.messages = chat.messages.map((message: UIMessage) => ({
      ...message,
    }));
    rerender();

    await waitFor(() => {
      const part = result.current.thread
        .getMessageById("a1")
        .getMessagePartByToolCallId("tc-1")
        .getState();
      expect(part.type === "tool-call" ? part.artifact : undefined).toEqual({
        preview: "72°F and sunny",
      });
    });
    expect(chat.messages[0]?.metadata).toBeUndefined();
  });

  it("shows recorded tool interactions without writing them to chat messages", async () => {
    const chat = createWeatherChat();
    const persistToolInteractions = vi.fn().mockResolvedValue(undefined);
    vi.mocked(useExternalHistory).mockReturnValue({
      isLoading: false,
      deleteMessage: vi.fn().mockResolvedValue(undefined),
      markRunCancelled: vi.fn(),
      persistToolInteractions,
      persistToolApprovalResponses: vi.fn().mockResolvedValue(undefined),
    });

    const { result } = renderHook(() => useAISDKRuntime(chat));

    await waitFor(() => {
      expect(result.current.thread.getState().messages).toHaveLength(1);
    });

    await act(async () => {
      await result.current.thread
        .getMessageById("a1")
        .getMessagePartByToolCallId("tc-1").unstable_recordInteraction!({
        type: "action",
        payload: { refresh: true },
      });
    });

    await waitFor(() => {
      const part = result.current.thread
        .getMessageById("a1")
        .getMessagePartByToolCallId("tc-1")
        .getState();
      expect(
        part.type === "tool-call" ? part.unstable_interactions : undefined,
      ).toEqual({
        entries: [
          {
            type: "action",
            occurredAt: expect.any(Number),
            payload: { refresh: true },
          },
        ],
      });
    });
    expect(persistToolInteractions).toHaveBeenCalledExactlyOnceWith("a1");
    expect(chat.messages[0]?.metadata).toBeUndefined();
    expect(chat.addToolOutput).not.toHaveBeenCalled();
    expect(chat.sendMessage).not.toHaveBeenCalled();
  });

  it("appends a new user message without sending when startRun is false", async () => {
    const chat = createChatHelpers([
      { id: "u1", role: "user", parts: [{ type: "text", text: "earlier" }] },
    ]);

    const { result } = renderHook(() => useAISDKRuntime(chat));

    await waitFor(() => {
      expect(result.current.thread.getState().messages.length).toBe(1);
    });

    act(() => {
      result.current.thread.append({
        role: "user",
        content: [{ type: "text", text: "hold this" }],
        startRun: false,
      });
    });

    await waitFor(() => {
      expect(chat.setMessages).toHaveBeenCalled();
    });

    expect(chat.sendMessage).not.toHaveBeenCalled();
    expect(chat.messages).toHaveLength(2);
    expect(chat.messages[1]).toEqual(
      expect.objectContaining({
        role: "user",
        id: expect.any(String),
        parts: expect.arrayContaining([
          expect.objectContaining({ type: "text", text: "hold this" }),
        ]),
      }),
    );
  });

  it("edits without sending when startRun is false", async () => {
    const chat = createChatHelpers([
      { id: "u1", role: "user", parts: [{ type: "text", text: "first" }] },
      {
        id: "a1",
        role: "assistant",
        parts: [{ type: "text", text: "first-answer" }],
      },
      { id: "u2", role: "user", parts: [{ type: "text", text: "second" }] },
    ]);

    const { result } = renderHook(() => useAISDKRuntime(chat));

    await waitFor(() => {
      expect(result.current.thread.getState().messages.length).toBe(3);
    });

    act(() => {
      result.current.thread.append({
        role: "user",
        parentId: "u1",
        content: [{ type: "text", text: "rewrite, no run" }],
        startRun: false,
      });
    });

    await waitFor(() => {
      expect(chat.setMessages).toHaveBeenCalled();
    });

    expect(chat.sendMessage).not.toHaveBeenCalled();
    expect(chat.messages.map((m: any) => m.id)).toEqual([
      "u1",
      expect.any(String),
    ]);
    expect(chat.messages[1]).toEqual(
      expect.objectContaining({
        role: "user",
        parts: expect.arrayContaining([
          expect.objectContaining({ type: "text", text: "rewrite, no run" }),
        ]),
      }),
    );
  });

  const renderTwoTurns = () => {
    const chat = createChatHelpers([
      { id: "u1", role: "user", parts: [{ type: "text", text: "first" }] },
      {
        id: "a1",
        role: "assistant",
        parts: [{ type: "text", text: "first-answer" }],
      },
      { id: "u2", role: "user", parts: [{ type: "text", text: "second" }] },
      {
        id: "a2",
        role: "assistant",
        parts: [{ type: "text", text: "second-answer" }],
      },
    ]);

    const { result } = renderHook(() => useAISDKRuntime(chat));
    return { chat, result };
  };

  const mockHistoryDeletion = () => {
    const deleteMessage = vi.fn().mockResolvedValue(undefined);
    vi.mocked(useExternalHistory).mockReturnValue({
      isLoading: false,
      deleteMessage,
      markRunCancelled: vi.fn(),
      persistToolInteractions: vi.fn().mockResolvedValue(undefined),
      persistToolApprovalResponses: vi.fn().mockResolvedValue(undefined),
    });
    return deleteMessage;
  };

  it("deletes only the selected message from AI SDK state", async () => {
    const deleteMessage = mockHistoryDeletion();
    const { chat, result } = renderTwoTurns();

    await waitFor(() => {
      expect(result.current.thread.getState().messages).toHaveLength(4);
    });

    await act(async () => {
      result.current.thread.getMessageById("u2").delete();
    });

    expect(deleteMessage).toHaveBeenCalledWith("u2");
    expect(chat.messages.map((message: any) => message.id)).toEqual([
      "u1",
      "a1",
      "a2",
    ]);
  });

  it("removes tool artifacts with their deleted message", async () => {
    const deleteMessage = mockHistoryDeletion();
    const chat = createWeatherChat();

    const { result } = renderHook(() => useAISDKRuntime(chat));

    await waitFor(() => {
      expect(result.current.thread.getState().messages).toHaveLength(1);
    });

    act(() => {
      result.current.thread
        .getMessageById("a1")
        .getMessagePartByToolCallId("tc-1")
        .addToolResult(
          new ToolResponse({
            result: { temp: 72 },
            artifact: { preview: "72°F and sunny" },
          }),
        );
    });

    await waitFor(() => {
      expect(chat.addToolOutput).toHaveBeenCalledTimes(1);
    });

    expect(
      vi.mocked(useExternalHistory).mock.calls.at(-1)?.[5]?.().get("tc-1"),
    ).toEqual({
      preview: "72°F and sunny",
    });
    await act(async () => {
      await result.current.thread.getMessageById("a1").delete();
    });

    expect(deleteMessage).toHaveBeenCalledWith("a1");
    expect(
      vi.mocked(useExternalHistory).mock.calls.at(-1)?.[5]?.().has("tc-1"),
    ).toBe(false);
  });

  it("removes tool interactions with their deleted message", async () => {
    const deleteMessage = mockHistoryDeletion();
    const chat = createChatHelpers([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-weather",
            toolCallId: "tc-1",
            state: "output-available",
            input: { city: "NYC" },
            output: { temp: 72 },
          },
        ],
      },
    ]);

    const { result } = renderHook(() => useAISDKRuntime(chat));

    await waitFor(() => {
      expect(result.current.thread.getState().messages).toHaveLength(1);
    });

    await act(async () => {
      await result.current.thread
        .getMessageById("a1")
        .getMessagePartByToolCallId("tc-1").unstable_recordInteraction!({
        type: "action",
        payload: { type: "refresh" },
      });
    });

    expect(
      vi.mocked(useExternalHistory).mock.calls.at(-1)?.[7]?.().has("tc-1"),
    ).toBe(true);

    await act(async () => {
      await result.current.thread.getMessageById("a1").delete();
    });

    expect(deleteMessage).toHaveBeenCalledWith("a1");
    expect(
      vi.mocked(useExternalHistory).mock.calls.at(-1)?.[7]?.().has("tc-1"),
    ).toBe(false);
  });

  it("edit slices history to parentId and sends the edited message", async () => {
    const { chat, result } = renderTwoTurns();

    await waitFor(() => {
      expect(result.current.thread.getState().messages.length).toBe(4);
    });

    // Append with parentId != last message triggers onEdit
    act(() => {
      result.current.thread.append({
        role: "user",
        parentId: "u1",
        content: [{ type: "text", text: "rewrite first" }],
        runConfig: { custom: { temperature: 0.2 } },
      });
    });

    await waitFor(() => {
      expect(chat.sendMessage).toHaveBeenCalledTimes(1);
    });

    expect(chat.messages.map((m: any) => m.id)).toEqual(["u1"]);
    expect(chat.sendMessage).toHaveBeenCalledWith(
      expect.objectContaining({ role: "user" }),
      { metadata: { custom: { temperature: 0.2 } } },
    );
  });

  it("forwards onResume so runtime.thread.resumeRun is delivered to the adapter", async () => {
    const chat = createChatHelpers([
      { id: "u1", role: "user", parts: [{ type: "text", text: "first" }] },
    ]);
    const onResume = vi.fn().mockResolvedValue(undefined);

    const { result } = renderHook(() => useAISDKRuntime(chat, { onResume }));

    await waitFor(() => {
      expect(result.current.thread.getState().messages.length).toBe(1);
    });

    act(() => {
      result.current.thread.resumeRun({
        parentId: "u1",
        runConfig: { custom: { turnId: "t-42" } },
      });
    });

    await waitFor(() => {
      expect(onResume).toHaveBeenCalledTimes(1);
    });

    expect(onResume).toHaveBeenCalledWith(
      expect.objectContaining({
        parentId: "u1",
        sourceId: null,
        runConfig: { custom: { turnId: "t-42" } },
      }),
    );
  });

  it("rejects when resumeRun is called without an onResume adapter", async () => {
    const chat = createChatHelpers([
      { id: "u1", role: "user", parts: [{ type: "text", text: "first" }] },
    ]);

    const { result } = renderHook(() => useAISDKRuntime(chat));

    await waitFor(() => {
      expect(result.current.thread.getState().messages.length).toBe(1);
    });

    await expect(
      result.current.thread.resumeRun({
        parentId: "u1",
      }) as unknown as Promise<void>,
    ).rejects.toThrow("Runtime does not support resuming runs.");
  });

  it("forwards onResumeToolCall so runtime.thread.resumeToolCall is delivered to the adapter", async () => {
    const chat = createChatHelpers([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-weather",
            toolCallId: "tc-42",
            state: "input-available",
            input: { city: "NYC" },
          },
        ],
      },
    ]);
    const onResumeToolCall = vi.fn();

    const { result } = renderHook(() =>
      useAISDKRuntime(chat, { onResumeToolCall }),
    );

    await waitFor(() => {
      expect(result.current.thread.getState().messages.length).toBeGreaterThan(
        0,
      );
    });

    act(() => {
      result.current.thread
        .getMessageById("a1")
        .getMessagePartByToolCallId("tc-42")
        .resumeToolCall({ answer: "yes" });
    });

    expect(onResumeToolCall).toHaveBeenCalledTimes(1);
    expect(onResumeToolCall).toHaveBeenCalledWith({
      toolCallId: "tc-42",
      payload: { answer: "yes" },
    });
  });

  it("throws when resumeToolCall is called without an onResumeToolCall adapter", async () => {
    const chat = createChatHelpers([
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-weather",
            toolCallId: "tc-missing",
            state: "input-available",
            input: { city: "NYC" },
          },
        ],
      },
    ]);

    const { result } = renderHook(() => useAISDKRuntime(chat));

    await waitFor(() => {
      expect(result.current.thread.getState().messages.length).toBeGreaterThan(
        0,
      );
    });

    expect(() =>
      result.current.thread
        .getMessageById("a1")
        .getMessagePartByToolCallId("tc-missing")
        .resumeToolCall({ answer: "yes" }),
    ).toThrow("Tool call tc-missing is not waiting for resume.");
  });

  it("reload slices history and regenerates with metadata", async () => {
    const { chat, result } = renderTwoTurns();

    await waitFor(() => {
      expect(result.current.thread.getState().messages.length).toBe(4);
    });

    act(() => {
      result.current.thread.startRun({
        parentId: "u1",
        runConfig: { custom: { maxTokens: 100 } },
      });
    });

    await waitFor(() => {
      expect(chat.regenerate).toHaveBeenCalledTimes(1);
    });

    expect(chat.messages.map((m: any) => m.id)).toEqual(["u1", "a1"]);
    expect(chat.regenerate).toHaveBeenCalledWith({
      metadata: { custom: { maxTokens: 100 } },
    });
  });

  it("forwards isDisabled to thread state", () => {
    const chat = createChatHelpers();
    const { result } = renderHook(() =>
      useAISDKRuntime(chat, { isDisabled: true }),
    );
    expect(result.current.thread.getState().isDisabled).toBe(true);
  });

  it("forwards isSendDisabled to the composer canSend gate", () => {
    const chat = createChatHelpers();
    const { result } = renderHook(() =>
      useAISDKRuntime(chat, { isSendDisabled: true }),
    );
    act(() => {
      result.current.thread.composer.setText("hello");
    });
    expect(result.current.thread.composer.getState().canSend).toBe(false);
  });

  it("forwards unstable_capabilities to thread capabilities", () => {
    const chat = createChatHelpers();
    const { result } = renderHook(() =>
      useAISDKRuntime(chat, { unstable_capabilities: { copy: false } }),
    );
    expect(result.current.thread.getState().capabilities.unstable_copy).toBe(
      false,
    );
  });

  it("forwards suggestions to thread state", () => {
    const chat = createChatHelpers();
    const suggestions = [{ prompt: "tell me a joke" }];
    const { result } = renderHook(() => useAISDKRuntime(chat, { suggestions }));
    expect(result.current.thread.getState().suggestions).toEqual(suggestions);
  });

  it("imports a child-first message tree without replacing the chat feed", async () => {
    const chat = createChatHelpers();
    const onBranchChange = vi.fn();
    const messageRepository: MessageFormatRepository<UIMessage> = {
      headId: "a2",
      messages: [
        {
          parentId: "u1",
          message: {
            id: "a1",
            role: "assistant" as const,
            parts: [{ type: "text" as const, text: "first" }],
          },
        },
        {
          parentId: "u1",
          message: {
            id: "a2",
            role: "assistant" as const,
            parts: [{ type: "text" as const, text: "second" }],
          },
        },
        {
          parentId: null,
          message: {
            id: "u1",
            role: "user" as const,
            parts: [{ type: "text" as const, text: "question" }],
          },
        },
      ],
    };

    const { result, rerender } = renderHook(() =>
      useAISDKRuntime(chat, {
        messageRepository,
        unstable_onBranchChange: onBranchChange,
      }),
    );

    await waitFor(() => {
      expect(
        result.current.thread.getState().messages.map((message) => message.id),
      ).toEqual(["u1", "a2"]);
    });
    expect(result.current.thread.getMessageById("a2").getState()).toMatchObject(
      {
        branchNumber: 2,
        branchCount: 2,
      },
    );
    expect(chat.messages.map((message: { id: string }) => message.id)).toEqual([
      "u1",
      "a2",
    ]);

    act(() => {
      result.current.thread
        .getMessageById("a2")
        .switchToBranch({ branchId: "a1" });
    });

    expect(onBranchChange).toHaveBeenCalledWith({
      headId: "a1",
      visibleMessageIds: ["u1", "a1"],
    });
    expect(chat.messages.map((message: { id: string }) => message.id)).toEqual([
      "u1",
      "a1",
    ]);
    expect(chat.messages).not.toEqual([]);

    chat.messages = [
      { id: "u1", role: "user", parts: [{ type: "text", text: "question" }] },
      {
        id: "a1",
        role: "assistant",
        parts: [{ type: "text", text: "first token" }],
      },
    ];
    rerender();

    await waitFor(() => {
      expect(textOf(result.current.thread.getState().messages.at(-1))).toBe(
        "first token",
      );
    });
    expect(result.current.thread.getMessageById("a1").getState()).toMatchObject(
      {
        branchNumber: 1,
        branchCount: 2,
      },
    );
  });

  it("does not overwrite a nonempty chat with the repository", async () => {
    const chat = createChatHelpers([
      { id: "live", role: "user", parts: [{ type: "text", text: "keep me" }] },
    ]);
    const messageRepository: MessageFormatRepository<UIMessage> = {
      headId: "a1",
      messages: [
        {
          parentId: null,
          message: {
            id: "u1",
            role: "user" as const,
            parts: [{ type: "text" as const, text: "question" }],
          },
        },
        {
          parentId: "u1",
          message: {
            id: "a1",
            role: "assistant" as const,
            parts: [{ type: "text" as const, text: "first" }],
          },
        },
      ],
    };

    const { result } = renderHook(() =>
      useAISDKRuntime(chat, { messageRepository }),
    );

    await waitFor(() => {
      expect(
        result.current.thread.getState().messages.map((message) => message.id),
      ).toEqual(["live"]);
    });
    expect(chat.messages.map((message: { id: string }) => message.id)).toEqual([
      "live",
    ]);
  });

  it("does not reseed when the repository object identity changes", async () => {
    const chat = createChatHelpers();
    const makeRepository = (
      text: string,
    ): MessageFormatRepository<UIMessage> => ({
      headId: "a1",
      messages: [
        {
          parentId: null,
          message: {
            id: "u1",
            role: "user" as const,
            parts: [{ type: "text" as const, text: "question" }],
          },
        },
        {
          parentId: "u1",
          message: {
            id: "a1",
            role: "assistant" as const,
            parts: [{ type: "text" as const, text }],
          },
        },
      ],
    });

    const { result, rerender } = renderHook(
      ({ repository }) =>
        useAISDKRuntime(chat, { messageRepository: repository }),
      { initialProps: { repository: makeRepository("first") } },
    );

    await waitFor(() => {
      expect(textOf(result.current.thread.getState().messages.at(-1))).toBe(
        "first",
      );
    });
    const setMessagesCalls = chat.setMessages.mock.calls.length;

    rerender({ repository: makeRepository("second") });

    expect(textOf(result.current.thread.getState().messages.at(-1))).toBe(
      "first",
    );
    expect(chat.setMessages.mock.calls.length).toBe(setMessagesCalls);
  });

  it("calls adapters.suggestion after settle with messages and signal", async () => {
    const generate = vi.fn().mockResolvedValue([{ prompt: "next" }]);
    const chat = createChatHelpers([
      { id: "u1", role: "user", parts: [{ type: "text", text: "hi" }] },
    ]);

    const { result, rerender } = renderHook(
      ({ status }) => {
        chat.status = status;
        return useAISDKRuntime(chat, {
          adapters: { suggestion: { generate } },
        });
      },
      { initialProps: { status: "submitted" as string } },
    );

    expect(generate).not.toHaveBeenCalled();
    expect(result.current.thread.getState().suggestions).toEqual([]);

    chat.messages = [
      { id: "u1", role: "user", parts: [{ type: "text", text: "hi" }] },
      {
        id: "a1",
        role: "assistant",
        parts: [{ type: "text", text: "hello" }],
      },
    ];
    rerender({ status: "ready" });

    await waitFor(() => {
      expect(generate).toHaveBeenCalledTimes(1);
    });

    expect(generate).toHaveBeenCalledWith({
      messages: expect.any(Array),
      signal: expect.any(AbortSignal),
    });
    const call = generate.mock.calls[0]![0];
    expect(call.messages.some((m: any) => m.role === "user")).toBe(true);
    expect(call.messages.some((m: any) => m.role === "assistant")).toBe(true);

    await waitFor(() => {
      expect(result.current.thread.getState().suggestions).toEqual([
        { prompt: "next" },
      ]);
    });
  });

  it("aborts and clears suggestions when a new run starts", async () => {
    let resolveGenerate!: (value: readonly { prompt: string }[]) => void;
    const generate = vi.fn().mockImplementation(
      () =>
        new Promise<readonly { prompt: string }[]>((resolve) => {
          resolveGenerate = resolve;
        }),
    );
    const chat = createChatHelpers([
      { id: "u1", role: "user", parts: [{ type: "text", text: "hi" }] },
      {
        id: "a1",
        role: "assistant",
        parts: [{ type: "text", text: "hello" }],
      },
    ]);

    const { result, rerender } = renderHook(
      ({ status }) => {
        chat.status = status;
        return useAISDKRuntime(chat, {
          adapters: { suggestion: { generate } },
        });
      },
      { initialProps: { status: "submitted" as string } },
    );

    rerender({ status: "ready" });

    await waitFor(() => {
      expect(generate).toHaveBeenCalledTimes(1);
    });
    const firstSignal = generate.mock.calls[0]![0].signal as AbortSignal;

    resolveGenerate([{ prompt: "stale" }]);
    await waitFor(() => {
      expect(result.current.thread.getState().suggestions).toEqual([
        { prompt: "stale" },
      ]);
    });

    chat.messages = [
      ...chat.messages,
      { id: "u2", role: "user", parts: [{ type: "text", text: "again" }] },
    ];
    rerender({ status: "submitted" });

    expect(firstSignal.aborted).toBe(true);
    await waitFor(() => {
      expect(result.current.thread.getState().suggestions).toEqual([]);
    });
  });

  it("applies async generator yields progressively", async () => {
    const generate = vi.fn().mockImplementation(async function* () {
      yield [{ prompt: "a" }];
      yield [{ prompt: "a" }, { prompt: "b" }];
    });
    const chat = createChatHelpers([
      { id: "u1", role: "user", parts: [{ type: "text", text: "hi" }] },
      {
        id: "a1",
        role: "assistant",
        parts: [{ type: "text", text: "hello" }],
      },
    ]);

    const { result, rerender } = renderHook(
      ({ status }) => {
        chat.status = status;
        return useAISDKRuntime(chat, {
          adapters: { suggestion: { generate } },
        });
      },
      { initialProps: { status: "submitted" as string } },
    );

    rerender({ status: "ready" });

    await waitFor(() => {
      expect(result.current.thread.getState().suggestions).toEqual([
        { prompt: "a" },
        { prompt: "b" },
      ]);
    });
  });

  it("ignores static suggestions when adapters.suggestion is set", async () => {
    const generate = vi.fn().mockResolvedValue([{ prompt: "dynamic" }]);
    const chat = createChatHelpers([
      { id: "u1", role: "user", parts: [{ type: "text", text: "hi" }] },
      {
        id: "a1",
        role: "assistant",
        parts: [{ type: "text", text: "hello" }],
      },
    ]);

    const { result, rerender } = renderHook(
      ({ status }) => {
        chat.status = status;
        return useAISDKRuntime(chat, {
          suggestions: [{ prompt: "static" }],
          adapters: { suggestion: { generate } },
        });
      },
      { initialProps: { status: "submitted" as string } },
    );

    expect(result.current.thread.getState().suggestions).toEqual([]);

    rerender({ status: "ready" });

    await waitFor(() => {
      expect(result.current.thread.getState().suggestions).toEqual([
        { prompt: "dynamic" },
      ]);
    });
    expect(result.current.thread.getState().suggestions).not.toEqual([
      { prompt: "static" },
    ]);
  });

  it("skips suggestion generation when the final assistant message requires action", async () => {
    const generate = vi.fn().mockResolvedValue([{ prompt: "next" }]);
    const chat = createChatHelpers([
      { id: "u1", role: "user", parts: [{ type: "text", text: "hi" }] },
      {
        id: "a1",
        role: "assistant",
        parts: [
          {
            type: "tool-weather",
            toolCallId: "tc-1",
            state: "input-available",
            input: { city: "NYC" },
          },
        ],
      },
    ]);

    const { result, rerender } = renderHook(
      ({ status }) => {
        chat.status = status;
        return useAISDKRuntime(chat, {
          adapters: { suggestion: { generate } },
        });
      },
      { initialProps: { status: "submitted" as string } },
    );

    rerender({ status: "ready" });

    await waitFor(() => {
      const last = result.current.thread.getState().messages.at(-1);
      expect(last?.role).toBe("assistant");
      expect(last?.status?.type).toBe("requires-action");
    });

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(generate).not.toHaveBeenCalled();
    expect(result.current.thread.getState().suggestions).toEqual([]);
  });

  it("aborts in-flight generation and drops the stale result when the adapter is removed", async () => {
    let resolveGenerate!: (value: readonly { prompt: string }[]) => void;
    const generate = vi.fn().mockImplementation(
      () =>
        new Promise<readonly { prompt: string }[]>((resolve) => {
          resolveGenerate = resolve;
        }),
    );
    const chat = createChatHelpers([
      { id: "u1", role: "user", parts: [{ type: "text", text: "hi" }] },
      {
        id: "a1",
        role: "assistant",
        parts: [{ type: "text", text: "hello" }],
      },
    ]);

    const { result, rerender } = renderHook(
      ({ status, withAdapter }) => {
        chat.status = status;
        return useAISDKRuntime(
          chat,
          withAdapter ? { adapters: { suggestion: { generate } } } : {},
        );
      },
      {
        initialProps: {
          status: "submitted" as string,
          withAdapter: true,
        },
      },
    );

    rerender({ status: "ready", withAdapter: true });

    await waitFor(() => {
      expect(generate).toHaveBeenCalledTimes(1);
    });
    const firstSignal = generate.mock.calls[0]![0].signal as AbortSignal;

    rerender({ status: "ready", withAdapter: false });

    expect(firstSignal.aborted).toBe(true);

    resolveGenerate([{ prompt: "stale" }]);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(result.current.thread.getState().suggestions).toEqual([]);
  });

  it("regenerates suggestions when the same adapter is restored", async () => {
    const generate = vi
      .fn()
      .mockResolvedValueOnce([{ prompt: "first" }])
      .mockResolvedValueOnce([{ prompt: "second" }]);
    const chat = createChatHelpers([
      { id: "u1", role: "user", parts: [{ type: "text", text: "hi" }] },
      {
        id: "a1",
        role: "assistant",
        parts: [{ type: "text", text: "hello" }],
      },
    ]);

    const { result, rerender } = renderHook(
      ({ status, withAdapter }) => {
        chat.status = status;
        return useAISDKRuntime(
          chat,
          withAdapter ? { adapters: { suggestion: { generate } } } : {},
        );
      },
      {
        initialProps: {
          status: "submitted" as string,
          withAdapter: true,
        },
      },
    );

    rerender({ status: "ready", withAdapter: true });
    await waitFor(() => {
      expect(result.current.thread.getState().suggestions).toEqual([
        { prompt: "first" },
      ]);
    });

    rerender({ status: "ready", withAdapter: false });
    expect(result.current.thread.getState().suggestions).toEqual([]);

    rerender({ status: "ready", withAdapter: true });
    await waitFor(() => expect(generate).toHaveBeenCalledTimes(2));
    await waitFor(() => {
      expect(result.current.thread.getState().suggestions).toEqual([
        { prompt: "second" },
      ]);
    });
  });

  it("preserves the suggestion adapter receiver", async () => {
    const adapter = {
      prompt: "bound",
      async generate() {
        return [{ prompt: this.prompt }];
      },
    };
    const chat = createChatHelpers([
      { id: "u1", role: "user", parts: [{ type: "text", text: "hi" }] },
      {
        id: "a1",
        role: "assistant",
        parts: [{ type: "text", text: "hello" }],
      },
    ]);

    const { result, rerender } = renderHook(
      ({ status }) => {
        chat.status = status;
        return useAISDKRuntime(chat, {
          adapters: { suggestion: adapter },
        });
      },
      { initialProps: { status: "submitted" as string } },
    );

    rerender({ status: "ready" });
    await waitFor(() => {
      expect(result.current.thread.getState().suggestions).toEqual([
        { prompt: "bound" },
      ]);
    });
  });

  it("keeps a keyless inline suggestion adapter stable across rerenders", async () => {
    let resolveGenerate!: (value: readonly { prompt: string }[]) => void;
    const generate = vi.fn(
      ({ signal: _signal }: { signal?: AbortSignal }) =>
        new Promise<readonly { prompt: string }[]>((resolve) => {
          resolveGenerate = resolve;
        }),
    );
    const chat = createChatHelpers([
      { id: "u1", role: "user", parts: [{ type: "text", text: "hi" }] },
      {
        id: "a1",
        role: "assistant",
        parts: [{ type: "text", text: "hello" }],
      },
    ]);

    const { result, rerender } = renderHook(
      ({ status }) => {
        chat.status = status;
        return useAISDKRuntime(chat, {
          adapters: {
            suggestion: {
              async generate({ signal }) {
                return generate({
                  ...(signal !== undefined && { signal }),
                });
              },
            },
          },
        });
      },
      { initialProps: { status: "submitted" as string } },
    );

    rerender({ status: "ready" });
    await waitFor(() => expect(generate).toHaveBeenCalledOnce());
    const signal = generate.mock.calls[0]![0].signal;

    rerender({ status: "ready" });
    expect(generate).toHaveBeenCalledOnce();
    expect(signal?.aborted).toBe(false);

    resolveGenerate([{ prompt: "next" }]);
    await waitFor(() => {
      expect(result.current.thread.getState().suggestions).toEqual([
        { prompt: "next" },
      ]);
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(generate).toHaveBeenCalledOnce();
  });

  it("does not generate for an inline adapter on mount or parent rerender", async () => {
    const complete = vi.fn().mockResolvedValue(["unexpected"]);
    const chat = createChatHelpers([
      { id: "u1", role: "user", parts: [{ type: "text", text: "hi" }] },
      {
        id: "a1",
        role: "assistant",
        parts: [{ type: "text", text: "hello" }],
      },
    ]);

    const { rerender } = renderHook(() =>
      useAISDKRuntime(chat, {
        adapters: {
          suggestion: createSuggestionAdapter({ complete }),
        },
      }),
    );

    rerender();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(complete).not.toHaveBeenCalled();
  });

  it("restarts an inline suggestion adapter when its key changes", async () => {
    const firstComplete = vi.fn().mockResolvedValue(["first"]);
    const secondComplete = vi.fn().mockResolvedValue(["second"]);
    const chat = createChatHelpers([
      { id: "u1", role: "user", parts: [{ type: "text", text: "hi" }] },
      {
        id: "a1",
        role: "assistant",
        parts: [{ type: "text", text: "hello" }],
      },
    ]);

    const { result, rerender } = renderHook(
      ({ status, adapterKey, complete }) => {
        chat.status = status;
        return useAISDKRuntime(chat, {
          adapters: {
            suggestion: createSuggestionAdapter({
              key: adapterKey,
              complete,
            }),
          },
        });
      },
      {
        initialProps: {
          status: "submitted" as string,
          adapterKey: "first",
          complete: firstComplete,
        },
      },
    );

    rerender({
      status: "ready",
      adapterKey: "first",
      complete: firstComplete,
    });
    await waitFor(() => {
      expect(result.current.thread.getState().suggestions).toEqual([
        { prompt: "first" },
      ]);
    });

    rerender({
      status: "ready",
      adapterKey: "first",
      complete: firstComplete,
    });
    expect(firstComplete).toHaveBeenCalledOnce();

    rerender({
      status: "ready",
      adapterKey: "second",
      complete: secondComplete,
    });
    await waitFor(() => expect(secondComplete).toHaveBeenCalledOnce());
    await waitFor(() => {
      expect(result.current.thread.getState().suggestions).toEqual([
        { prompt: "second" },
      ]);
    });
  });

  it("restarts suggestion generation across stable adapter replacements", async () => {
    let resolveFirst!: (value: readonly { prompt: string }[]) => void;
    const firstGenerate = vi.fn().mockImplementation(
      () =>
        new Promise<readonly { prompt: string }[]>((resolve) => {
          resolveFirst = resolve;
        }),
    );
    let resolveSecond!: (value: readonly { prompt: string }[]) => void;
    const secondGenerate = vi.fn().mockImplementation(
      () =>
        new Promise<readonly { prompt: string }[]>((resolve) => {
          resolveSecond = resolve;
        }),
    );
    const thirdGenerate = vi.fn().mockResolvedValue([{ prompt: "third" }]);
    const firstAdapter = { key: "first", generate: firstGenerate };
    const secondAdapter = { key: "second", generate: secondGenerate };
    const thirdAdapter = { key: "third", generate: thirdGenerate };
    const chat = createChatHelpers([
      { id: "u1", role: "user", parts: [{ type: "text", text: "hi" }] },
      {
        id: "a1",
        role: "assistant",
        parts: [{ type: "text", text: "hello" }],
      },
    ]);

    const { result, rerender } = renderHook(
      ({ status, adapter }) => {
        chat.status = status;
        return useAISDKRuntime(chat, {
          adapters: { suggestion: adapter },
        });
      },
      {
        initialProps: {
          status: "submitted" as string,
          adapter: firstAdapter,
        },
      },
    );

    rerender({ status: "ready", adapter: firstAdapter });
    await waitFor(() => expect(firstGenerate).toHaveBeenCalledOnce());
    const firstSignal = firstGenerate.mock.calls[0]![0].signal as AbortSignal;

    rerender({ status: "ready", adapter: secondAdapter });

    expect(firstSignal.aborted).toBe(true);
    await waitFor(() => expect(secondGenerate).toHaveBeenCalledOnce());
    const secondSignal = secondGenerate.mock.calls[0]![0].signal as AbortSignal;

    rerender({ status: "ready", adapter: thirdAdapter });

    expect(secondSignal.aborted).toBe(true);
    await waitFor(() => expect(thirdGenerate).toHaveBeenCalledOnce());
    await waitFor(() => {
      expect(result.current.thread.getState().suggestions).toEqual([
        { prompt: "third" },
      ]);
    });

    resolveFirst([{ prompt: "stale" }]);
    resolveSecond([{ prompt: "also stale" }]);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(result.current.thread.getState().suggestions).toEqual([
      { prompt: "third" },
    ]);
  });

  it("merges consecutive assistant messages into one turn by default", async () => {
    const chat = createChatHelpers([
      { id: "u1", role: "user", parts: [{ type: "text", text: "hi" }] },
      { id: "a1", role: "assistant", parts: [{ type: "text", text: "first" }] },
      {
        id: "a2",
        role: "assistant",
        parts: [{ type: "text", text: "second" }],
      },
    ]);

    const { result } = renderHook(() => useAISDKRuntime(chat));

    await waitFor(() => {
      expect(result.current.thread.getState().messages.length).toBe(2);
    });

    const messages = result.current.thread.getState().messages;
    expect(messages.map((m: any) => m.role)).toEqual(["user", "assistant"]);
    expect(textOf(messages[1])).toBe("first|second");
  });

  it('keeps consecutive assistant messages separate when joinStrategy is "none"', async () => {
    const chat = createChatHelpers([
      { id: "u1", role: "user", parts: [{ type: "text", text: "hi" }] },
      { id: "a1", role: "assistant", parts: [{ type: "text", text: "first" }] },
      {
        id: "a2",
        role: "assistant",
        parts: [{ type: "text", text: "second" }],
      },
    ]);

    const { result } = renderHook(() =>
      useAISDKRuntime(chat, { joinStrategy: "none" }),
    );

    await waitFor(() => {
      expect(result.current.thread.getState().messages.length).toBe(3);
    });

    const messages = result.current.thread.getState().messages;
    expect(messages.map((m: any) => m.role)).toEqual([
      "user",
      "assistant",
      "assistant",
    ]);
    expect(messages.slice(1).map(textOf)).toEqual(["first", "second"]);
  });

  it("exposes branded extras carrying the chat helpers and error", () => {
    const chat = createChatHelpers();
    chat.error = new Error("boom");

    const { result } = renderHook(() => useAISDKRuntime(chat));

    const extras = result.current.thread.getState().extras;
    expect(aiSDKExtras.is(extras)).toBe(true);
    expect(aiSDKExtras.tryGet(extras)).toMatchObject({
      chat,
      error: chat.error,
    });
  });

  it("keeps the error code and message on a partial reply after a follow-up", () => {
    const chat = createChatHelpers([
      { id: "u1", role: "user", parts: [{ type: "text", text: "hi" }] },
      {
        id: "a1",
        role: "assistant",
        parts: [{ type: "text", text: "The total is" }],
      },
    ]);
    chat.status = "error";
    chat.error = Object.assign(new Error("rate limited"), {
      name: "AI_APICallError",
      code: "rate_limited",
    });

    const { result, rerender } = renderHook(() => useAISDKRuntime(chat));
    const messages = () => result.current.thread.getState().messages;
    const failure = {
      type: "incomplete",
      reason: "error",
      error: { code: "rate_limited", message: "rate limited" },
    };
    expect(messages()[1]?.status).toMatchObject(failure);

    // clearError() resets the chat before a resume, without replacing the reply.
    chat.status = "ready";
    chat.error = null;
    rerender();
    expect(messages()[1]?.status).toMatchObject(failure);

    chat.status = "error";
    chat.error = new Error("resume failed");
    rerender();
    const latest = {
      ...failure,
      error: { code: "unknown", message: "resume failed" },
    };
    expect(messages()[1]?.status).toMatchObject(latest);

    chat.status = "ready";
    chat.error = null;
    chat.setMessages([
      ...chat.messages,
      { id: "u2", role: "user", parts: [{ type: "text", text: "hello" }] },
      { id: "a2", role: "assistant", parts: [{ type: "text", text: "done" }] },
    ]);
    rerender();

    expect(messages()[1]).toMatchObject({ id: "a1", status: latest });
    expect(messages()[3]?.status?.type).toBe("complete");

    // A regenerated answer can reuse the failed answer's server id.
    chat.setMessages([
      chat.messages[0],
      { id: "a1", role: "assistant", parts: [{ type: "text", text: "42" }] },
    ]);
    rerender();
    expect(messages()[1]?.status?.type).toBe("complete");
  });

  it("uses the error name as the code when the error carries none", () => {
    const chat = createChatHelpers([
      { id: "u1", role: "user", parts: [{ type: "text", text: "hi" }] },
      { id: "a1", role: "assistant", parts: [{ type: "text", text: "" }] },
    ]);
    chat.error = Object.assign(new Error("upstream failed"), {
      name: "AI_APICallError",
    });

    const { result } = renderHook(() => useAISDKRuntime(chat));

    expect(
      result.current.thread.getState().messages.at(-1)?.status,
    ).toMatchObject({
      error: { code: "AI_APICallError", message: "upstream failed" },
    });
  });

  it("keeps a cancelled output when the runtime remounts over its owner", async () => {
    const { chat, resolveStop } = createStoppableChat();
    const owner = {};

    const first = renderHook(() =>
      useAISDKRuntime(chat, { unstable_hostApprovalOwner: owner }),
    );

    act(() => {
      first.result.current.thread.cancelRun();
      chat.status = "ready";
      first.rerender();
    });

    await waitFor(() => {
      expect(
        first.result.current.thread.getState().messages.at(-1)?.status,
      ).toMatchObject({
        type: "incomplete",
        reason: "cancelled",
      });
    });

    await act(async () => {
      resolveStop();
      await Promise.resolve();
    });
    first.unmount();

    const second = renderHook(() =>
      useAISDKRuntime(chat, { unstable_hostApprovalOwner: owner }),
    );

    expect(
      second.result.current.thread.getState().messages.at(-1)?.status,
    ).toMatchObject({
      type: "incomplete",
      reason: "cancelled",
    });

    act(() => {
      chat.status = "streaming";
      second.rerender();
    });
    await waitFor(() => {
      expect(
        second.result.current.thread.getState().messages.at(-1)?.status,
      ).toMatchObject({ type: "running" });
    });

    act(() => {
      chat.status = "ready";
      second.rerender();
    });
    await waitFor(() => {
      expect(
        second.result.current.thread.getState().messages.at(-1)?.status,
      ).toMatchObject({ type: "complete", reason: "unknown" });
    });
    second.unmount();

    const third = renderHook(() =>
      useAISDKRuntime(chat, { unstable_hostApprovalOwner: owner }),
    );
    expect(
      third.result.current.thread.getState().messages.at(-1)?.status,
    ).toMatchObject({ type: "complete", reason: "unknown" });
    third.unmount();
  });

  it("keeps a cancellation when the runtime unmounts before rendering it", async () => {
    const { chat, resolveStop } = createStoppableChat();
    const owner = {};
    const first = renderHook(() =>
      useAISDKRuntime(chat, { unstable_hostApprovalOwner: owner }),
    );

    act(() => {
      first.result.current.thread.cancelRun();
      first.unmount();
    });
    expect(chat.stop).toHaveBeenCalledOnce();

    chat.status = "ready";
    await act(async () => {
      resolveStop();
      await Promise.resolve();
    });

    const second = renderHook(() =>
      useAISDKRuntime(chat, { unstable_hostApprovalOwner: owner }),
    );
    expect(
      second.result.current.thread.getState().messages.at(-1)?.status,
    ).toMatchObject({ type: "incomplete", reason: "cancelled" });
    second.unmount();
  });
});
