"use client";

import {
  generateId,
  type MessageTiming,
  type ToolCallMessagePart,
} from "@assistant-ui/core";
import type { useExternalMessageConverter } from "@assistant-ui/core/react";
import {
  createExternalMessageMetadataKey,
  isJSONValueEqual,
  shallowArrayEqual,
} from "@assistant-ui/core/internal";
import type { ReadonlyJSONObject } from "assistant-stream/utils";
import {
  convertLangChainContentBlock,
  getCustomMetadata,
  getMessageModality,
  normalizeToolCallArgs,
  uiMessageToDataPart,
  withAudioTranscript,
} from "./converter";
import type {
  LangChainBaseMessage,
  LangChainContentBlock,
  LangChainToolCall,
  UIMessage,
} from "./types";

const uiToolCallIds = new WeakMap<LangChainToolCall, string>();

const getToolCallUIId = (call: LangChainToolCall): string => {
  if (call.id) return call.id;
  let id = uiToolCallIds.get(call);
  if (!id) {
    id = `tool-${generateId()}`;
    uiToolCallIds.set(call, id);
  }
  return id;
};

export type LangChainMessageConverterMetadata =
  useExternalMessageConverter.Metadata & {
    uiMessagesByParent?: Map<string, UIMessage[]>;
    messageTiming?: Record<string, MessageTiming>;
    streamingMessage?: LangChainBaseMessage | undefined;
    toolApprovals?: ReadonlyMap<
      string,
      NonNullable<ToolCallMessagePart["approval"]>
    >;
    /** The message `toolApprovals` applies to; tool call ids may repeat in other messages. */
    toolApprovalMessage?: LangChainBaseMessage | undefined;
  };

/** Tool calls whose result waits for the other calls of the turn. */
export type BufferedReplyMetadata = {
  bufferedCalls?: Pick<ReadonlySet<LangChainToolCall>, "has"> | undefined;
};

const isBufferedCall = (call: LangChainToolCall, metadata: object) =>
  (metadata as BufferedReplyMetadata).bufferedCalls?.has(call) === true;

const getToolApprovals = (
  message: LangChainBaseMessage,
  metadata: LangChainMessageConverterMetadata,
) =>
  // Callers that name no gated message keep applying the map to every message.
  !("toolApprovalMessage" in metadata) ||
  message === metadata.toolApprovalMessage
    ? metadata.toolApprovals
    : undefined;

export const createLangChainMetadataKey =
  (): useExternalMessageConverter.GetMetadataKey<LangChainBaseMessage> =>
    createExternalMessageMetadataKey<LangChainBaseMessage>([
      {
        select: (message, metadata) =>
          message.id && getMessageType(message) === "ai"
            ? (
                metadata as LangChainMessageConverterMetadata
              ).uiMessagesByParent?.get(message.id)
            : undefined,
        isEqual: (previous, current) =>
          previous === current ||
          (previous !== undefined &&
            current !== undefined &&
            shallowArrayEqual(
              previous as readonly UIMessage[],
              current as readonly UIMessage[],
            )),
      },
      {
        select: (message, metadata) =>
          message ===
            (metadata as LangChainMessageConverterMetadata).streamingMessage ||
          undefined,
      },
      {
        select: (message, metadata) =>
          message.id && getMessageType(message) === "ai"
            ? (metadata as LangChainMessageConverterMetadata).messageTiming?.[
                message.id
              ]
            : undefined,
      },
      {
        select: (message, metadata) => {
          const approvals = getToolApprovals(
            message,
            metadata as LangChainMessageConverterMetadata,
          );
          if (!approvals?.size || getMessageType(message) !== "ai")
            return undefined;
          return message.tool_calls?.flatMap((call) => {
            const approval = call?.id ? approvals.get(call.id) : undefined;
            return approval ? [approval] : [];
          });
        },
        isEqual: (previous, current) =>
          previous === current || isJSONValueEqual(previous, current),
      },
      {
        select: (message, metadata) =>
          getMessageType(message) === "ai"
            ? message.tool_calls
                ?.flatMap((call, index) =>
                  call && isBufferedCall(call, metadata) ? [index] : [],
                )
                .join()
            : undefined,
      },
    ]);

const warnedMalformedMessages = new Set<string>();
const warnOnceInDevelopment = (message: string) => {
  try {
    if (process.env.NODE_ENV !== "development") return;
  } catch {
    return;
  }
  if (warnedMalformedMessages.has(message)) return;
  warnedMalformedMessages.add(message);
  console.warn(message);
};

export const getMessageType = (message: LangChainBaseMessage): string => {
  if (typeof message._getType === "function") return message._getType();
  if ("type" in message)
    return (message as Record<string, unknown>).type as string;
  warnOnceInDevelopment(
    "Cannot determine message type; rendering the message as system text",
  );
  return "unknown";
};

const contentBlocks = (content: unknown): readonly LangChainContentBlock[] => {
  if (content == null) return [];
  if (Array.isArray(content))
    return content.flatMap((block) =>
      typeof block === "string"
        ? [{ type: "text", text: block }]
        : typeof block === "object" && block !== null
          ? [block]
          : [],
    );
  warnOnceInDevelopment(
    `Ignoring message content that is neither a string nor an array: ${typeof content}`,
  );
  return [];
};

const toolCallArgs = (
  value: unknown,
): { args: ReadonlyJSONObject; argsText: string } => {
  const args = normalizeToolCallArgs(value);
  try {
    const argsText = JSON.stringify(args);
    return typeof argsText === "string"
      ? { args, argsText }
      : { args: {}, argsText: "{}" };
  } catch {
    return { args: {}, argsText: "{}" };
  }
};

const contentToParts = (content: unknown) => {
  if (typeof content === "string")
    return [{ type: "text" as const, text: content }];

  return contentBlocks(content)
    .map((block) => {
      const part = convertLangChainContentBlock(block);
      if (part === undefined)
        warnOnceInDevelopment(
          `Dropped an unrepresentable message part of type: ${block.type}`,
        );
      return part;
    })
    .filter((part) => part !== null && part !== undefined);
};

/**
 * DeepSeek, xAI, Groq, and Ollama integrations report reasoning as a string
 * beside the content instead of as a content block.
 */
const withReasoningContent = (
  parts: ReturnType<typeof contentToParts>,
  additionalKwargs: Record<string, unknown> | undefined,
): ReturnType<typeof contentToParts> => {
  const text = additionalKwargs?.reasoning_content;
  if (
    typeof text !== "string" ||
    text.trim() === "" ||
    parts.some((part) => part.type === "reasoning")
  )
    return parts;
  return [{ type: "reasoning" as const, text }, ...parts];
};

const getStringContent = (content: unknown): string => {
  if (typeof content === "string") return content;
  return contentBlocks(content)
    .filter((c): c is { type: "text"; text: string } => c.type === "text")
    .map((c) => c.text)
    .join("");
};

export const convertLangChainBaseMessage = (
  message: LangChainBaseMessage,
  metadata: LangChainMessageConverterMetadata = {},
): useExternalMessageConverter.Message => {
  const type = getMessageType(message);

  switch (type) {
    case "system":
      return {
        role: "system",
        id: message.id,
        content: [{ type: "text", text: getStringContent(message.content) }],
        metadata: {
          custom: getCustomMetadata(message.additional_kwargs),
        },
      };

    case "human": {
      const modality = getMessageModality(message.additional_kwargs);
      return {
        role: "user",
        id: message.id,
        content: contentToParts(message.content),
        metadata: {
          custom: getCustomMetadata(message.additional_kwargs),
          ...(modality && { modality }),
        },
      };
    }

    case "ai": {
      const toolCallParts =
        message.tool_calls
          ?.filter((tc) => {
            if (typeof tc?.name === "string") return true;
            warnOnceInDevelopment(
              "Skipping a tool call without a name; its result is not shown either",
            );
            return false;
          })
          .map((tc) => {
            const { args, argsText } = toolCallArgs(tc.args);
            const approval = tc.id
              ? getToolApprovals(message, metadata)?.get(tc.id)
              : undefined;
            return {
              type: "tool-call" as const,
              toolCallId: getToolCallUIId(tc),
              toolName: tc.name,
              args,
              argsText,
              ...(approval && { approval }),
              ...(isBufferedCall(tc, metadata) && {
                responseDeliveryStatus: "queued" as const,
              }),
              ...(!tc.id && message !== metadata.streamingMessage
                ? {
                    result: "The provider sent this tool call without an id.",
                    isError: true,
                  }
                : {}),
            };
          }) ?? [];

      const assistantStatus =
        typeof message.status === "object" ? message.status : undefined;

      const uiDataParts =
        (message.id
          ? metadata.uiMessagesByParent
              ?.get(message.id)
              ?.map(uiMessageToDataPart)
          : undefined) ?? [];

      const timing = metadata.messageTiming?.[message.id ?? ""];
      const modality = getMessageModality(message.additional_kwargs);

      return {
        role: "assistant",
        id: message.id,
        content: [
          ...withAudioTranscript(
            withReasoningContent(
              contentToParts(message.content),
              message.additional_kwargs,
            ),
            message.additional_kwargs,
          ),
          ...toolCallParts,
          ...uiDataParts,
        ],
        metadata: {
          custom: getCustomMetadata(message.additional_kwargs),
          ...(timing && { timing }),
          ...(modality && { modality }),
        },
        ...(assistantStatus && { status: assistantStatus }),
      };
    }

    case "tool":
      return {
        role: "tool",
        // `joinExternalMessages` only checks the name against the tool call
        // when it is non-null, so an empty name manufactures a mismatch.
        toolName: message.name || undefined,
        toolCallId: message.tool_call_id ?? "",
        result: message.content,
        artifact: message.artifact,
        isError: message.status === "error",
      };

    default:
      return {
        role: "system",
        id: message.id,
        content: [
          {
            type: "text",
            text:
              typeof message.content === "string"
                ? message.content
                : (JSON.stringify(message.content) ?? ""),
          },
        ],
      };
  }
};

export { getMessageContent } from "./converter";
