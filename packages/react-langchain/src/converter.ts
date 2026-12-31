import type {
  AppendMessage,
  DataMessagePart,
  MessageModality,
  ThreadAssistantMessage,
  ThreadUserMessage,
} from "@assistant-ui/core";
import {
  normalizeMediaType,
  parseBase64,
  parseDataUrl,
  resolveDeclaredMediaType,
  resolveFileMediaType,
  resolveFilePartSource,
  resolveImageMediaType,
  toMediaWireUrl,
} from "@assistant-ui/core/internal";
import type { StreamingTimingAccessors } from "@assistant-ui/core/react";
import type { ReadonlyJSONObject } from "assistant-stream/utils";

/** Known content block types from @langchain/core messages. */
export type LangChainContentBlock =
  | { type: "text"; text: string }
  | { type: "text_delta"; text: string }
  | { type: "image_url"; image_url: string | { url?: string } }
  | { type: "thinking"; thinking: string }
  | {
      type: "reasoning";
      summary?: Array<{ type: "summary_text"; text?: string }>;
      reasoning?: string;
    }
  | {
      type: "file";
      data: string;
      mime_type: string;
      source_type?: "base64";
      metadata?: { filename?: string };
    }
  | {
      type: "file";
      url: string;
      mime_type?: string;
      source_type: "url";
      metadata?: { filename?: string };
    }
  | {
      type: "file";
      id: string;
      mime_type?: string;
      source_type: "id";
      metadata?: { filename?: string };
    }
  | {
      type: "audio";
      data: string;
      mime_type: string;
      source_type: "base64";
    }
  | { type: "tool_use" | "input_json_delta" };

/**
 * One block covers both multimodal vocabularies: the standard content blocks
 * key their payload off a camelCase JavaScript field or snake_case Python
 * field, while the legacy data content blocks use a `source_type` discriminator.
 */
type LangChainMediaBlock = {
  type: "image" | "video" | "audio" | "file" | "text-plain";
  mimeType?: string;
  mime_type?: string;
  data?: string | Uint8Array;
  base64?: string | Uint8Array;
  url?: string;
  fileId?: string;
  file_id?: string;
  id?: string;
  text?: string;
  source_type?: "base64" | "url" | "id" | "text";
  metadata?: { filename?: string };
};

type ConvertedContentPart =
  | ThreadUserMessage["content"][number]
  | ThreadAssistantMessage["content"][number];

type MediaSource = { data: string; sourceType?: "url" | "id" };

/**
 * `id` names the block, not the payload, in the standard content blocks, so it
 * only identifies a file under the legacy `source_type: "id"` discriminator.
 */
const resolveMediaSource = (
  part: LangChainMediaBlock,
): MediaSource | undefined => {
  switch (part.source_type) {
    case "url":
      return typeof part.url === "string"
        ? { data: part.url, sourceType: "url" }
        : undefined;
    case "id":
      return typeof part.id === "string"
        ? { data: part.id, sourceType: "id" }
        : undefined;
    case "base64": {
      const data = part.data ?? part.base64;
      return typeof data === "string" ? { data } : undefined;
    }
  }
  if (typeof part.url === "string")
    return { data: part.url, sourceType: "url" };
  const fileId = part.fileId ?? part.file_id;
  if (typeof fileId === "string") return { data: fileId, sourceType: "id" };
  const data = part.data ?? part.base64;
  if (typeof data === "string") return { data };
  if (part.type === "text-plain" && typeof part.text === "string")
    return { data: textToBase64(part.text) };
  return undefined;
};

const textToBase64 = (text: string): string => {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
};

const resolveMediaMimeType = (part: LangChainMediaBlock): string | undefined =>
  typeof part.mimeType === "string"
    ? part.mimeType
    : typeof part.mime_type === "string"
      ? part.mime_type
      : undefined;

const defaultMediaFilename = (type: string, mimeType: string): string => {
  if (type !== "audio" && type !== "video") return "file";
  const subtype = mimeType.startsWith(`${type}/`)
    ? mimeType.slice(type.length + 1)
    : undefined;
  return subtype ? `${type}.${subtype}` : type;
};

const resolveImage = (
  source: MediaSource,
  mimeType: string | undefined,
): string | undefined => {
  if (source.sourceType === "id") return undefined;
  // `parseDataUrl` only matches the base64 form, so a percent-encoded data URL
  // would otherwise be wrapped in a second base64 envelope.
  if (source.sourceType === "url" || /^data:/i.test(source.data))
    return source.data;
  return mimeType ? `data:${mimeType};base64,${source.data}` : undefined;
};

const convertMediaBlock = (
  part: LangChainMediaBlock,
): ConvertedContentPart | undefined => {
  const source = resolveMediaSource(part);
  if (!source) return undefined;

  const mimeType = resolveMediaMimeType(part);
  if (part.type === "image") {
    const image = resolveImage(source, mimeType);
    if (image)
      return {
        type: "image" as const,
        image,
        ...(part.metadata?.filename != null && {
          filename: part.metadata.filename,
        }),
      };
  }

  const resolvedMimeType =
    mimeType ??
    (part.type === "text-plain" ? "text/plain" : "application/octet-stream");
  return {
    type: "file" as const,
    filename:
      part.metadata?.filename ??
      defaultMediaFilename(part.type, resolvedMimeType),
    data: source.data,
    mimeType: resolvedMimeType,
    ...(source.sourceType && { sourceType: source.sourceType }),
  };
};

export const normalizeToolCallArgs = (args: unknown): ReadonlyJSONObject => {
  if (typeof args !== "object" || args === null || Array.isArray(args)) {
    return {};
  }

  try {
    const prototype = Object.getPrototypeOf(args);
    return prototype === Object.prototype || prototype === null
      ? (args as ReadonlyJSONObject)
      : {};
  } catch {
    return {};
  }
};

export const convertLangChainContentBlock = (
  part: LangChainContentBlock | LangChainMediaBlock,
): ConvertedContentPart | null | undefined => {
  const type = part.type;
  switch (type) {
    case "text":
    case "text_delta":
      return {
        type: "text" as const,
        text: typeof part.text === "string" ? part.text : "",
      };
    case "image_url": {
      const image =
        typeof part.image_url === "string"
          ? part.image_url
          : part.image_url?.url;
      if (!image) return null;
      return { type: "image" as const, image };
    }
    case "image":
    case "video":
    case "audio":
    case "file":
    case "text-plain":
      return convertMediaBlock(part);
    case "thinking":
      return hasVisibleText(part.thinking)
        ? { type: "reasoning" as const, text: part.thinking }
        : null;
    case "reasoning": {
      const text = getReasoningText(part);
      return text ? { type: "reasoning" as const, text } : null;
    }
    case "tool_use":
    case "input_json_delta":
      return null;
    default: {
      const text = getBedrockReasoningText(part);
      if (text === undefined) return undefined;
      return hasVisibleText(text) ? { type: "reasoning" as const, text } : null;
    }
  }
};

/**
 * Python `ChatBedrockConverse` nests its reasoning text one level down, and its
 * signature and redacted deltas carry no text at all. The JavaScript class uses
 * the same block type for redacted reasoning only. Any other shape stays
 * undefined, so the caller reports it as unrepresentable.
 */
const getBedrockReasoningText = (part: object): string | undefined => {
  const { type, reasoning_content, redactedContent } = part as {
    type?: unknown;
    reasoning_content?: { text?: unknown } | null;
    redactedContent?: unknown;
  };
  if (type !== "reasoning_content") return undefined;
  if (typeof reasoning_content !== "object" || reasoning_content === null)
    return typeof redactedContent === "string" ? "" : undefined;
  return typeof reasoning_content.text === "string"
    ? reasoning_content.text
    : "";
};

const hasVisibleText = (text: unknown): boolean =>
  typeof text === "string" && text.trim() !== "";

/**
 * Audio output arrives outside the content array: providers leave `content`
 * empty and put the spoken text in `additional_kwargs.audio.transcript`. The
 * audio bytes stay behind because no provider reports their media type, and a
 * streamed response carries raw PCM rather than a playable file.
 */
export const withAudioTranscript = <T extends { type: string; text?: unknown }>(
  parts: readonly T[],
  additionalKwargs: Record<string, unknown> | undefined,
): readonly (T | { type: "text"; text: string })[] => {
  const audio = additionalKwargs?.audio as { transcript?: unknown } | undefined;
  const transcript = audio?.transcript;
  if (typeof transcript !== "string" || !hasVisibleText(transcript))
    return parts;
  if (parts.some((part) => part.type === "text" && hasVisibleText(part.text)))
    return parts;
  return [
    ...parts.filter((part) => part.type !== "text"),
    { type: "text" as const, text: transcript },
  ];
};

export const getCustomMetadata = (
  additionalKwargs: Record<string, unknown> | undefined,
): Record<string, unknown> =>
  (additionalKwargs?.metadata as Record<string, unknown>) ?? {};

export const getMessageModality = (
  additionalKwargs: Record<string, unknown> | undefined,
): MessageModality | undefined =>
  additionalKwargs?.modality === "voice" ? "voice" : undefined;

export const uiMessageToDataPart = <
  TUIMessage extends { name: string; props: Record<string, unknown> },
>(
  ui: TUIMessage,
): DataMessagePart => ({
  type: "data",
  name: ui.name,
  data: ui.props,
});

/**
 * Audio media types that reach a provider's audio input through the LangChain
 * `audio` block. langchain-core derives OpenAI's `input_audio.format` by
 * splitting `mime_type` on `/`, and that format is a wav-or-mp3 enum, so
 * `audio/mpeg` passes the converter and is rejected at the provider.
 */
const audioBlockMimeTypes = new Map<string, "audio/mp3" | "audio/wav">([
  ["audio/mp3", "audio/mp3"],
  ["audio/mpeg", "audio/mp3"],
  ["audio/wav", "audio/wav"],
  ["audio/wave", "audio/wav"],
  ["audio/x-wav", "audio/wav"],
]);

export const getMessageContent = (msg: AppendMessage) => {
  const allContent = [
    ...msg.content,
    ...(msg.attachments?.flatMap((attachment) =>
      attachment.content.map((part) =>
        part.type === "file"
          ? {
              ...part,
              mimeType:
                resolveDeclaredMediaType(part, attachment.contentType) ?? "",
            }
          : part,
      ),
    ) ?? []),
  ];

  const hasNonText = allContent.some(
    (part) =>
      part.type === "file" || part.type === "image" || part.type === "audio",
  );
  const hasText = allContent.some((part) => part.type === "text");
  if (hasNonText && !hasText) {
    allContent.unshift({ type: "text", text: " " });
  }

  const content = allContent.flatMap((part) => {
    const type = part.type;
    switch (type) {
      case "text":
        return { type: "text" as const, text: part.text };
      case "image": {
        const image = parseDataUrl(part.image)
          ? part.image
          : parseBase64(part.image);
        return {
          type: "image_url" as const,
          image_url: {
            url:
              image !== null
                ? toMediaWireUrl(image, resolveImageMediaType(image))
                : part.image,
          },
        };
      }
      case "file": {
        const metadata = { filename: part.filename ?? "file" };
        if (part.sourceType === "id") {
          return {
            type: "file" as const,
            id: part.data,
            mime_type:
              normalizeMediaType(part.mimeType) ?? "application/octet-stream",
            filename: metadata.filename,
            metadata,
            source_type: "id" as const,
          };
        }
        const source = resolveFilePartSource(part);
        if (source.kind === "url") {
          return {
            type: "file" as const,
            url: source.url,
            mime_type: resolveFileMediaType(source.url, part.mimeType),
            filename: metadata.filename,
            metadata,
            source_type: "url" as const,
          };
        }
        const audioMimeType = audioBlockMimeTypes.get(
          source.mimeType.toLowerCase(),
        );
        if (audioMimeType) {
          return {
            type: "audio" as const,
            data: source.data,
            mime_type: audioMimeType,
            source_type: "base64" as const,
          };
        }
        return {
          type: "file" as const,
          data: source.data,
          mime_type: source.mimeType,
          filename: metadata.filename,
          metadata,
          source_type: "base64" as const,
        };
      }
      case "audio": {
        const parsed = parseDataUrl(part.audio.data);
        return {
          type: "audio" as const,
          data: parsed?.data ?? part.audio.data,
          mime_type: `audio/${part.audio.format}`,
          source_type: "base64" as const,
        };
      }
      case "data":
        return [];
      case "tool-call":
        throw new Error("Tool call appends are not supported.");
      default: {
        const _exhaustiveCheck: "reasoning" | "source" | "generative-ui" = type;
        throw new Error(
          `Unsupported append message part type: ${_exhaustiveCheck}`,
        );
      }
    }
  });

  if (content.length === 1 && content[0]?.type === "text") {
    return content[0].text ?? "";
  }
  return content;
};

const getReasoningText = (part: {
  readonly summary?: ReadonlyArray<{ readonly text?: string }>;
  readonly reasoning?: string;
}): string => {
  const summary = Array.isArray(part.summary)
    ? part.summary.map((s) => s?.text ?? "").join("\n\n\n")
    : "";
  if (hasVisibleText(summary)) return summary;
  const reasoning = part.reasoning ?? "";
  return hasVisibleText(reasoning) ? reasoning : "";
};

export const createLangChainStreamingTimingAccessors = <
  TMessage extends {
    id?: string | undefined;
    content?: unknown;
    tool_calls?: readonly unknown[] | undefined;
    additional_kwargs?: unknown;
  },
>(
  getType: (message: TMessage) => string,
): StreamingTimingAccessors<TMessage> => {
  const findAiMessage = (
    messages: readonly TMessage[],
    messageId: string,
  ): TMessage | undefined =>
    messages.findLast(
      (message) => getType(message) === "ai" && message.id === messageId,
    );

  const getTextLength = (
    messages: readonly TMessage[],
    messageId: string,
  ): number => {
    const message = findAiMessage(messages, messageId);
    if (!message) return 0;
    // Counted only when the content carries no reasoning, as the converters show it.
    const reasoningContent = (
      message.additional_kwargs as { reasoning_content?: unknown } | undefined
    )?.reasoning_content;
    const reasoningLength =
      typeof reasoningContent === "string" && hasVisibleText(reasoningContent)
        ? reasoningContent.length
        : 0;
    const content = message.content;
    if (typeof content === "string") return content.length + reasoningLength;
    if (!Array.isArray(content)) return reasoningLength;
    let len = 0;
    let blockReasoningLength = 0;
    for (const part of content as readonly (string | LangChainContentBlock)[]) {
      if (typeof part === "string") {
        len += part.length;
        continue;
      }
      if (typeof part !== "object" || part === null) continue;
      switch (part.type) {
        case "text":
        case "text_delta":
          if (typeof part.text === "string") len += part.text.length;
          break;
        case "thinking":
          if (hasVisibleText(part.thinking))
            blockReasoningLength += part.thinking.length;
          break;
        case "reasoning":
          blockReasoningLength += getReasoningText(part).length;
          break;
        default: {
          const text = getBedrockReasoningText(part);
          if (hasVisibleText(text)) blockReasoningLength += text!.length;
        }
      }
    }
    return len + (blockReasoningLength || reasoningLength);
  };

  const getToolCallCount = (
    messages: readonly TMessage[],
    messageId: string,
  ): number => findAiMessage(messages, messageId)?.tool_calls?.length ?? 0;

  const getAssistantMessageId = (
    messages: readonly TMessage[],
  ): string | undefined => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const message = messages[i];
      if (message && getType(message) === "ai" && message.id) return message.id;
    }
    return undefined;
  };

  return {
    getAssistantMessageId,
    getTextLength,
    getToolCallCount,
    getMessageContent: (messages, id) => {
      const message = findAiMessage(messages, id);
      if (message === undefined) return undefined;
      return {
        content: message.content,
        tool_calls: message.tool_calls,
        additional_kwargs: message.additional_kwargs,
      };
    },
  };
};

/**
 * Resolve the assistant message a `UIMessage` belongs to: the parent id comes
 * from `metadata.message_id` (Python SDK) or `metadata.id` (JS SDK).
 */
export const getUIMessageParentId = (ui: {
  metadata?: { message_id?: string; id?: string } | undefined;
}): string | undefined => ui.metadata?.message_id ?? ui.metadata?.id;

/**
 * Group the graph's accumulated `UIMessage`s by the assistant message they
 * belong to. Non-array state and entries without a parent link are dropped.
 */
export const groupUIMessagesByParent = <
  T extends {
    metadata?: { message_id?: string; id?: string } | undefined;
  },
>(
  value: unknown,
): Map<string, T[]> => {
  const map = new Map<string, T[]>();
  if (!Array.isArray(value)) return map;
  for (const ui of value as T[]) {
    const parentId = getUIMessageParentId(ui);
    if (!parentId) continue;
    const existing = map.get(parentId);
    if (existing) {
      existing.push(ui);
    } else {
      map.set(parentId, [ui]);
    }
  }
  return map;
};

export {
  applyUIUpdate,
  isUIMessage,
  isUIUpdate,
  type UIUpdate,
} from "./uiMessages";

export {
  decideHitlToolApproval,
  getHitlToolApprovalGates,
  projectHitlToolApprovals,
  type HitlResponse,
  type HitlToolApprovalDecision,
  type HitlToolApprovalGate,
} from "./hitlToolApprovals";
