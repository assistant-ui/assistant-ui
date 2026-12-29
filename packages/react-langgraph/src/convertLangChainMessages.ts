"use client";

import { normalizeToolFields } from "./messageHelpers";
import type {
  CompleteAttachment,
  DataMessagePart,
  MessageTiming,
  ThreadAssistantMessage,
  ThreadUserMessage,
  ToolCallMessagePart,
} from "@assistant-ui/core";
import type { useExternalMessageConverter } from "@assistant-ui/core/react";
import {
  createExternalMessageMetadataKey,
  isJSONValueEqual,
  parseDataUrl,
  shallowArrayEqual,
  stableStringifyToolArgs,
  trackToolArgsKeyOrder,
} from "@assistant-ui/core/internal";
import {
  convertLangChainContentBlock,
  getCustomMetadata,
  getMessageModality,
  normalizeToolCallArgs,
  uiMessageToDataPart,
  withAudioTranscript,
} from "@assistant-ui/react-langchain/converter";
import type {
  LangChainMessage,
  LangChainToolCall,
  LangChainToolCallChunk,
  UIMessage,
} from "./types";
import {
  parsePartialJsonObject,
  type ReadonlyJSONObject,
} from "assistant-stream/utils";
import { getIncrementalToolCallArgs } from "./incrementalToolCallArgs";

export type LangGraphMessageConverterMetadata =
  useExternalMessageConverter.Metadata & {
    toolArgsKeyOrderCache?: Map<string, Map<string, string[]>>;
    uiMessagesByParent?: Map<string, UIMessage[]>;
    messageTiming?: Record<string, MessageTiming>;
    attachmentsByMessageId?: Map<string, readonly CompleteAttachment[]>;
    streamingMessage?: LangChainMessage;
    bufferedReplyIds?: ReadonlySet<string>;
    toolApprovals?: ReadonlyMap<
      string,
      NonNullable<ToolCallMessagePart["approval"]>
    >;
    /** The message `toolApprovals` applies to; tool call ids may repeat in other messages. */
    toolApprovalMessage?: LangChainMessage | undefined;
  };

const getToolApprovals = (
  message: LangChainMessage,
  metadata: LangGraphMessageConverterMetadata,
) =>
  // Callers that name no gated message keep applying the map to every message.
  !("toolApprovalMessage" in metadata) ||
  message === metadata.toolApprovalMessage
    ? metadata.toolApprovals
    : undefined;

export const createLangGraphMetadataKey =
  (): useExternalMessageConverter.GetMetadataKey<LangChainMessage> =>
    createExternalMessageMetadataKey<LangChainMessage>([
      {
        select: (message, metadata) =>
          message.id && message.type === "ai"
            ? (
                metadata as LangGraphMessageConverterMetadata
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
            (metadata as LangGraphMessageConverterMetadata).streamingMessage ||
          undefined,
      },
      {
        select: (message, metadata) =>
          message.id && message.type === "ai"
            ? (metadata as LangGraphMessageConverterMetadata).messageTiming?.[
                message.id
              ]
            : undefined,
      },
      {
        select: (message, metadata) =>
          message.id && message.type === "human"
            ? (
                metadata as LangGraphMessageConverterMetadata
              ).attachmentsByMessageId?.get(message.id)
            : undefined,
      },
      {
        select: (message, metadata) => {
          const bufferedReplyIds = (
            metadata as LangGraphMessageConverterMetadata
          ).bufferedReplyIds;
          if (!bufferedReplyIds?.size || message.type !== "ai")
            return undefined;
          const buffered = [
            ...(normalizeToolFields(message).tool_calls?.map((call) =>
              Boolean(call?.id && bufferedReplyIds.has(call.id)),
            ) ?? []),
            ...getAiContent(message).flatMap((part, index) =>
              part !== null &&
              typeof part === "object" &&
              part.type === "computer_call"
                ? [
                    bufferedReplyIds.has(
                      getComputerCallId(part, message.id, index),
                    ),
                  ]
                : [],
            ),
          ];
          // No buffered reply converts the same as no entry, so the message
          // keeps the shared empty key.
          return buffered.includes(true) ? buffered : undefined;
        },
        isEqual: (previous, current) =>
          previous === current ||
          (previous !== undefined &&
            current !== undefined &&
            shallowArrayEqual(
              previous as readonly boolean[],
              current as readonly boolean[],
            )),
      },
      {
        select: (message, metadata) => {
          const approvals = getToolApprovals(
            message,
            metadata as LangGraphMessageConverterMetadata,
          );
          if (!approvals?.size || message.type !== "ai") return undefined;
          return normalizeToolFields(message).tool_calls?.flatMap((call) => {
            const approval = call?.id ? approvals.get(call.id) : undefined;
            return approval ? [approval] : [];
          });
        },
        isEqual: (previous, current) =>
          previous === current || isJSONValueEqual(previous, current),
      },
    ]);

type LangChainMessageContentBlock = Exclude<
  LangChainMessage["content"],
  string
>[number];

const getToolArgsCacheKey = (
  messageId: string | undefined,
  kind: "tool" | "computer",
  toolCallId: string,
) => `${messageId ?? "unknown"}:${kind}:${toolCallId}`;

const serializeToolCallArgs = (
  args: unknown,
  toolArgsKeyOrderCache: Map<string, Map<string, string[]>> | undefined,
  cacheKey: string,
): Pick<ToolCallMessagePart, "args" | "argsText"> => {
  const normalizedArgs = normalizeToolCallArgs(args);
  try {
    return {
      args: normalizedArgs,
      argsText: stableStringifyToolArgs(
        toolArgsKeyOrderCache,
        cacheKey,
        normalizedArgs,
      ),
    };
  } catch {
    toolArgsKeyOrderCache?.delete(cacheKey);
    return { args: {}, argsText: "{}" };
  }
};

const resolveToolCallArgs = ({
  chunk,
  matchingToolCallChunk,
  messageId,
  toolArgsKeyOrderCache,
  toolCallId,
}: {
  chunk: LangChainToolCall;
  matchingToolCallChunk: LangChainToolCallChunk | undefined;
  messageId: string | undefined;
  toolArgsKeyOrderCache: Map<string, Map<string, string[]>> | undefined;
  toolCallId: string;
}): Pick<ToolCallMessagePart, "args" | "argsText"> => {
  const cacheKey = getToolArgsCacheKey(messageId, "tool", toolCallId);
  let normalizedArgs = normalizeToolCallArgs(chunk.args);
  const streamedArgsText =
    matchingToolCallChunk?.args ?? matchingToolCallChunk?.args_json;
  const isStreamingArglessChunk =
    matchingToolCallChunk !== undefined &&
    streamedArgsText === undefined &&
    Object.keys(normalizedArgs).length === 0;
  const providedArgsText =
    chunk.partial_json ??
    streamedArgsText ??
    (isStreamingArglessChunk ? "" : undefined);
  let argsText = providedArgsText;
  if (argsText === undefined) {
    const serialized = serializeToolCallArgs(
      normalizedArgs,
      toolArgsKeyOrderCache,
      cacheKey,
    );
    normalizedArgs = serialized.args;
    argsText = serialized.argsText;
  }

  const parsedPartialArgs = argsText
    ? (getIncrementalToolCallArgs(chunk, argsText) ??
      parsePartialJsonObject(argsText))
    : null;
  let args = (
    argsText ? (parsedPartialArgs ?? {}) : normalizedArgs
  ) as ReadonlyJSONObject;
  try {
    trackToolArgsKeyOrder(
      toolArgsKeyOrderCache,
      cacheKey,
      parsedPartialArgs ?? normalizedArgs,
    );
  } catch {
    toolArgsKeyOrderCache?.delete(cacheKey);
    if (!parsedPartialArgs) args = {};
  }

  if (providedArgsText == null) {
    toolArgsKeyOrderCache?.delete(cacheKey);
  }

  return { args, argsText };
};

const warnedDevelopmentMessages = new Set<string>();
const warnOnceInDevelopment = (message: string) => {
  try {
    if (process.env.NODE_ENV !== "development") return;
  } catch {
    return;
  }
  if (warnedDevelopmentMessages.has(message)) return;
  warnedDevelopmentMessages.add(message);
  console.warn(message);
};

const warnForUnknownMessagePartType = (type: string) =>
  warnOnceInDevelopment(
    `Dropped an unrepresentable message part of type: ${type}`,
  );

const warnForUnknownMessageType = (type: string) =>
  warnOnceInDevelopment(`Unknown message type: ${type}`);

const warnForMalformedMessageContent = (content: unknown) =>
  warnOnceInDevelopment(
    `Ignoring message content that is neither a string nor an array: ${typeof content}`,
  );

const contentBlocks = (
  content: LangChainMessage["content"],
): LangChainMessageContentBlock[] => {
  if (content == null || typeof content === "string") return [];
  if (!Array.isArray(content)) {
    warnForMalformedMessageContent(content);
    return [];
  }
  return content.flatMap((part): LangChainMessageContentBlock[] =>
    typeof part === "string"
      ? [{ type: "text", text: part }]
      : typeof part === "object" && part !== null
        ? [part]
        : [],
  );
};

/**
 * DeepSeek, xAI, Groq, and Ollama integrations report reasoning as a string
 * beside the content instead of as a content block.
 */
const getReasoningContentBlock = (additionalKwargs: object | undefined) => {
  const reasoning = (
    additionalKwargs as { reasoning_content?: unknown } | undefined
  )?.reasoning_content;
  return typeof reasoning === "string"
    ? { type: "reasoning" as const, reasoning }
    : undefined;
};

export const getAiContent = (
  message: Extract<LangChainMessage, { type: "ai" }>,
) => {
  const content =
    typeof message.content === "string"
      ? [{ type: "text" as const, text: message.content }]
      : contentBlocks(message.content);
  const isVisibleReasoning = (part: LangChainMessageContentBlock) =>
    (part.type === "reasoning" || part.type === "thinking") &&
    convertLangChainContentBlock(part) != null;
  const structured = message.additional_kwargs?.reasoning;
  const reasoning = content.some(isVisibleReasoning)
    ? undefined
    : structured && isVisibleReasoning(structured)
      ? structured
      : (getReasoningContentBlock(message.additional_kwargs) ?? structured);
  return [
    reasoning,
    ...content,
    ...(message.additional_kwargs?.tool_outputs ?? []),
  ].filter((part) => part !== undefined);
};

const getComputerCallId = (
  part: Extract<LangChainMessageContentBlock, { type: "computer_call" }>,
  messageId: string | undefined,
  partIndex: number,
) =>
  part.call_id ||
  part.id ||
  `lc-toolcall-${messageId ?? "unknown"}-computer-${part.index ?? partIndex}`;

const contentToParts = (
  content: LangChainMessage["content"],
  metadata: LangGraphMessageConverterMetadata,
  messageId: string | undefined,
) => {
  if (content == null) return [];
  if (typeof content === "string")
    return [{ type: "text" as const, text: content }];
  return contentBlocks(content)
    .map(
      (
        part,
        partIndex,
      ):
        | (ThreadUserMessage | ThreadAssistantMessage)["content"][number]
        | null => {
        if (part.type === "computer_call") {
          const toolCallId = getComputerCallId(part, messageId, partIndex);
          const { args, argsText } = serializeToolCallArgs(
            part.action,
            metadata.toolArgsKeyOrderCache,
            getToolArgsCacheKey(messageId, "computer", toolCallId),
          );
          return {
            type: "tool-call",
            toolCallId,
            toolName: "computer_call",
            args,
            argsText,
            ...(metadata.bufferedReplyIds?.has(toolCallId) && {
              responseDeliveryStatus: "queued" as const,
            }),
          };
        }

        const converted = convertLangChainContentBlock(part);
        if (converted === undefined) {
          warnForUnknownMessagePartType(part.type);
          return null;
        }
        return converted;
      },
    )
    .filter((a) => a !== null);
};

const getStringContent = (content: LangChainMessage["content"]): string => {
  if (typeof content === "string") return content;
  return contentBlocks(content)
    .filter(
      (part): part is { type: "text" | "text_delta"; text: string } =>
        typeof part === "object" &&
        part !== null &&
        (part.type === "text" || part.type === "text_delta") &&
        typeof part.text === "string",
    )
    .map((part) => part.text)
    .join("");
};

const normalizePayload = (value: string) => parseDataUrl(value)?.data ?? value;

const attachmentPartKey = (part: {
  type: string;
  image?: string;
  data?: unknown;
  audio?: { data: string };
}): string | null => {
  if (part.type === "image" && typeof part.image === "string")
    return `image:${normalizePayload(part.image)}`;
  if (part.type === "file" && typeof part.data === "string")
    return `file:${normalizePayload(part.data)}`;
  if (part.type === "audio" && part.audio)
    return `file:${normalizePayload(part.audio.data)}`;
  return null;
};

/**
 * getMessageContent flattens attachment content into the wire message while
 * the runtime reattaches the original attachments for chip rendering, so in
 * the sender's session each attachment payload arrives back twice. Drops the
 * flattened copies, at most one content part per attachment part, consuming
 * from the trailing end because getMessageContent appends the flattened
 * copies after the user's direct content; on reload the staging map is empty
 * and content parts pass through untouched.
 */
const dropAttachmentDuplicates = (
  parts: ReturnType<typeof contentToParts>,
  attachments: readonly CompleteAttachment[],
): ReturnType<typeof contentToParts> => {
  const counts = new Map<string, number>();
  for (const part of attachments.flatMap((a) => a.content)) {
    const key = attachmentPartKey(part);
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  if (counts.size === 0) return parts;
  const dropped = new Set<number>();
  for (let i = parts.length - 1; i >= 0; i--) {
    const key = attachmentPartKey(parts[i]!);
    if (!key) continue;
    const remaining = counts.get(key);
    if (!remaining) continue;
    counts.set(key, remaining - 1);
    dropped.add(i);
  }
  if (dropped.size === 0) return parts;
  return parts.filter((_, i) => !dropped.has(i));
};

export const convertLangChainMessages: useExternalMessageConverter.Callback<
  LangChainMessage
> = (message, metadata: LangGraphMessageConverterMetadata = {}) => {
  const type = message.type;
  switch (type) {
    case "system":
      return {
        role: "system",
        id: message.id,
        content: [{ type: "text", text: getStringContent(message.content) }],
        metadata: { custom: getCustomMetadata(message.additional_kwargs) },
      };
    case "human": {
      const attachments = message.id
        ? metadata.attachmentsByMessageId?.get(message.id)
        : undefined;
      const parts = contentToParts(message.content, metadata, message.id);
      const modality = getMessageModality(message.additional_kwargs);
      return {
        role: "user",
        id: message.id,
        content: attachments?.length
          ? dropAttachmentDuplicates(parts, attachments)
          : parts,
        metadata: {
          custom: getCustomMetadata(message.additional_kwargs),
          ...(modality && { modality }),
        },
        ...(attachments?.length ? { attachments } : {}),
      };
    }
    case "ai": {
      const toolCallChunksById = new Map<string, LangChainToolCallChunk>();
      const toolCallChunksByIndex = new Map<number, LangChainToolCallChunk>();
      const { tool_calls, tool_call_chunks } = normalizeToolFields(message);
      if (tool_calls?.length) {
        for (const toolCallChunk of tool_call_chunks ?? []) {
          if (typeof toolCallChunk !== "object" || toolCallChunk === null)
            continue;
          const { id, index } = toolCallChunk;
          if (!toolCallChunksById.has(id)) {
            toolCallChunksById.set(id, toolCallChunk);
          }
          if (!Number.isNaN(index) && !toolCallChunksByIndex.has(index)) {
            toolCallChunksByIndex.set(index, toolCallChunk);
          }
        }
      }

      const toolCallParts =
        tool_calls
          ?.map((chunk, idx): ToolCallMessagePart | null => {
            if (typeof chunk?.name !== "string") {
              warnOnceInDevelopment(
                "Skipping a tool call without a name; its result is not shown either",
              );
              return null;
            }
            const fallbackIndex = chunk.index ?? idx;
            const toolCallId = chunk.id
              ? chunk.id
              : `lc-toolcall-${message.id ?? "unknown"}-${fallbackIndex}`;
            const matchingToolCallChunk = chunk.id
              ? toolCallChunksById.get(chunk.id)
              : toolCallChunksByIndex.get(fallbackIndex);
            const approval = chunk.id
              ? getToolApprovals(message, metadata)?.get(chunk.id)
              : undefined;

            const { args, argsText } = approval
              ? serializeToolCallArgs(
                  chunk.args,
                  metadata.toolArgsKeyOrderCache,
                  getToolArgsCacheKey(message.id, "tool", toolCallId),
                )
              : resolveToolCallArgs({
                  chunk,
                  matchingToolCallChunk,
                  messageId: message.id,
                  toolArgsKeyOrderCache: metadata.toolArgsKeyOrderCache,
                  toolCallId,
                });

            return {
              type: "tool-call",
              toolCallId,
              toolName: chunk.name,
              args,
              argsText,
              ...(approval && { approval }),
              ...(metadata.bufferedReplyIds?.has(toolCallId) && {
                responseDeliveryStatus: "queued" as const,
              }),
              ...(!chunk.id && message !== metadata.streamingMessage
                ? {
                    result: "The provider sent this tool call without an id.",
                    isError: true,
                  }
                : {}),
            };
          })
          .filter((part) => part !== null) ?? [];

      const uiDataParts: readonly DataMessagePart[] =
        (message.id
          ? metadata.uiMessagesByParent
              ?.get(message.id)
              ?.map(uiMessageToDataPart)
          : undefined) ?? [];

      const timing = message.id
        ? metadata.messageTiming?.[message.id]
        : undefined;
      const modality = getMessageModality(message.additional_kwargs);

      return {
        role: "assistant",
        id: message.id,
        content: [
          ...withAudioTranscript(
            contentToParts(getAiContent(message), metadata, message.id),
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
        ...(message.status && { status: message.status }),
      };
    }
    case "remove":
      return [];
    case "tool":
      return {
        role: "tool",
        toolName: message.name || undefined,
        toolCallId: message.tool_call_id,
        result: message.content,
        artifact: message.artifact,
        isError: message.status === "error",
      };
    default: {
      const _exhaustiveCheck: never = type;
      warnForUnknownMessageType(_exhaustiveCheck);
      return [];
    }
  }
};

export { getMessageContent } from "@assistant-ui/react-langchain/converter";
