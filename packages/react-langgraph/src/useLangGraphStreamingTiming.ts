"use client";

import type { MessageTiming } from "@assistant-ui/core";
import { useStreamingTiming } from "@assistant-ui/core/react";
import { createLangChainStreamingTimingAccessors } from "@assistant-ui/react-langchain/converter";
import { getAiContent } from "./convertLangChainMessages";
import type { LangChainMessage } from "./types";

const sharedAccessors =
  createLangChainStreamingTimingAccessors<LangChainMessage>(
    (message) => message.type,
  );

const langGraphStreamingTimingAccessors: typeof sharedAccessors = {
  ...sharedAccessors,
  // Measures the content the converter renders, which picks one reasoning
  // source out of the content blocks and `additional_kwargs`.
  getTextLength: (messages, messageId) => {
    const message = messages.findLast(
      (candidate) => candidate.type === "ai" && candidate.id === messageId,
    );
    if (message?.type !== "ai") return 0;
    const rendered = {
      id: messageId,
      type: "ai",
      content: getAiContent(message),
    } as LangChainMessage;
    return sharedAccessors.getTextLength([rendered], messageId);
  },
};

/**
 * Tracks per-message streaming timing for LangGraph messages. Delegates to
 * the shared `useStreamingTiming` primitive in `@assistant-ui/core/react`,
 * adapted to the LangGraph message shape via the accessors above.
 */
export const useLangGraphStreamingTiming = (
  messages: readonly LangChainMessage[],
  isRunning: boolean,
): Record<string, MessageTiming> =>
  useStreamingTiming(messages, isRunning, langGraphStreamingTimingAccessors);
