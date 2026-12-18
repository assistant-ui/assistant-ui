import { parsePartialJsonObject } from "assistant-stream/utils";
import { generateId } from "../../utils/id";
import { isRecord } from "../../utils/json/is-json";
import { parseDataUrl } from "../../utils/data-url";
import type {
  ThreadStep,
  MessageStatus,
  ImageMessagePart,
  ThreadMessage,
  ThreadAssistantMessagePart,
  ThreadAssistantMessage,
  ThreadUserMessagePart,
  ThreadUserMessage,
  ThreadSystemMessage,
  DataMessagePart,
} from "../../types/message";
import type { CompleteAttachment } from "../../types/attachment";
import {
  hasMessageStatusType,
  isStoredMessagePart,
  withoutInvalidOptionals,
} from "./stored-message-parts";
import type {
  MessageModality,
  MessageTiming,
  PartProviderMetadata,
  TextMessagePart,
  ToolCallTiming,
  ToolCallMessagePart,
  ToolCallMessagePartMcpMetadata,
  ToolModelContentPart,
  Unstable_ToolInteractionLog,
} from "../../types/message";
import type {
  ReadonlyJSONObject,
  ReadonlyJSONValue,
} from "assistant-stream/utils";
import { readToolInteractionLog } from "./tool-interactions";

type DataPrefixedPart = {
  readonly type: `data-${string}`;
  readonly id?: string;
  readonly data: any;
};

type ThreadMessageLikePart =
  | ThreadUserMessagePart
  | ThreadAssistantMessagePart
  | DataPrefixedPart
  | {
      readonly type: "tool-call";
      readonly toolCallId?: string;
      readonly toolName: string;
      readonly args?: ReadonlyJSONObject;
      readonly argsText?: string;
      readonly artifact?: any;
      readonly modelContent?: readonly ToolModelContentPart[] | undefined;
      readonly result?: any | undefined;
      readonly isError?: boolean | undefined;
      readonly isPreliminary?: boolean | undefined;
      readonly parentId?: string | undefined;
      readonly messages?: readonly ThreadMessage[] | undefined;
      readonly interrupt?: { type: "human"; payload: unknown };
      readonly timing?: ToolCallTiming;
      readonly mcp?: ToolCallMessagePartMcpMetadata;
      readonly providerMetadata?: PartProviderMetadata;
      readonly approval?: NonNullable<ToolCallMessagePart["approval"]>;
      /** @deprecated Experimental since 2026-09-23. Not scheduled for removal; the API may change in any release. */
      readonly unstable_interactions?: Unstable_ToolInteractionLog;
    };

export type ThreadMessageLike = {
  readonly role: "assistant" | "user" | "system";
  /** External-store conversion projects content for display, so part indices refer to the converted message and stored part lookups use the host's `id` from `convertMessage` or `toolCallId` for tool calls. */
  readonly content: string | readonly ThreadMessageLikePart[];
  readonly id?: string | undefined;
  readonly createdAt?: Date | undefined;
  readonly status?: MessageStatus | undefined;
  readonly attachments?:
    | readonly (Omit<CompleteAttachment, "content"> & {
        readonly content: readonly (ThreadUserMessagePart | DataPrefixedPart)[];
      })[]
    | undefined;
  readonly metadata?:
    | {
        /**
         * The run that produced this assistant message. Set it to the value the
         * adapter publishes as `activeRunId` while that run is active, so the
         * runtime can discard late tool calls from a cancelled run.
         */
        readonly runId?: string | undefined;
        /** @deprecated Experimental since 2025-05-20. Not scheduled for removal; the API may change in any release. */
        readonly unstable_state?: ReadonlyJSONValue | undefined;
        /** @deprecated Experimental since 2025-01-27. Not scheduled for removal; the API may change in any release. */
        readonly unstable_annotations?:
          | readonly ReadonlyJSONValue[]
          | undefined;
        /** @deprecated Experimental since 2025-01-04. Not scheduled for removal; the API may change in any release. */
        readonly unstable_data?: readonly ReadonlyJSONValue[] | undefined;
        readonly steps?: readonly ThreadStep[] | undefined;
        readonly timing?: MessageTiming | undefined;
        readonly submittedFeedback?:
          | {
              readonly type: "positive" | "negative";
              readonly comment?: string;
            }
          | undefined;
        readonly isOptimistic?: boolean | undefined;
        readonly modality?: MessageModality | undefined;
        readonly custom?: Record<string, unknown> | undefined;
      }
    | undefined;
};

const convertDataPrefixedPart = (
  type: string,
  data: unknown,
  id?: string,
): DataMessagePart | undefined => {
  if (!type?.startsWith("data-")) return undefined;
  return {
    type: "data",
    name: type.substring(5),
    data,
    ...(typeof id === "string" && { id }),
  };
};

const isString = (value: unknown): value is string => typeof value === "string";

/** Keep initial conversion aligned with history parsing by reusing its part guards. */
const keepWellFormed = <T>(part: T): T | null =>
  isStoredMessagePart(part) ? withoutInvalidOptionals(part) : null;

/**
 * @deprecated Experimental since 2024-07-25. Not scheduled for removal; the API may change in any release.
 */
export const fromThreadMessageLike = (
  like: ThreadMessageLike,
  fallbackId: string,
  fallbackStatus: MessageStatus,
): ThreadMessage => {
  const { role, id, createdAt, attachments, status, metadata } = like;
  const common = {
    // Arrives from a backend at run time; consumers call string methods on it.
    id:
      isString(id) && id.length > 0
        ? id
        : isString(fallbackId) && fallbackId.length > 0
          ? fallbackId
          : generateId(),
    createdAt: createdAt ?? new Date(),
  };

  const content =
    typeof like.content === "string"
      ? [{ type: "text" as const, text: like.content }]
      : like.content;

  const sanitizeImageContent = ({
    image,
    ...rest
  }: ImageMessagePart): ImageMessagePart | null => {
    if (typeof image !== "string") return null;
    // The media type is all this check reads, so only the data URL header is
    // parsed. Each delta converts the running message again, and decoding an
    // unchanged image payload on every pass stalls the page during streaming.
    const header = image.slice(0, image.indexOf(",") + 1);
    if (
      parseDataUrl(header)?.mimeType.startsWith("image/") ||
      /^(https:\/\/|blob:)/i.test(image)
    ) {
      return withoutInvalidOptionals({ ...rest, image });
    }
    console.warn(`Invalid image data format detected`);
    return null;
  };

  if (role !== "user" && attachments?.length)
    throw new Error("attachments are only supported for user messages");

  if (role !== "assistant" && status)
    throw new Error("status is only supported for assistant messages");

  if (role !== "assistant" && metadata?.steps)
    throw new Error("metadata.steps is only supported for assistant messages");

  switch (role) {
    case "assistant":
      return {
        ...common,
        role,
        content: content
          .map((part, index): ThreadAssistantMessagePart | null => {
            const type = part.type;
            switch (type) {
              case "text":
                if (!isString(part.text) || !part.text.trim()) return null;
                return part;

              case "reasoning": {
                const text = isString(part.text) ? part.text : "";
                const summary = isString(part.unstable_summary)
                  ? part.unstable_summary
                  : undefined;
                const redacted =
                  typeof part.unstable_redacted === "boolean"
                    ? part.unstable_redacted
                    : undefined;
                if (redacted !== true && !text.trim() && !summary?.trim())
                  return null;
                if (
                  text === part.text &&
                  summary === part.unstable_summary &&
                  redacted === part.unstable_redacted
                )
                  return part;
                const {
                  unstable_summary: _summary,
                  unstable_redacted: _redacted,
                  ...rest
                } = part;
                return {
                  ...rest,
                  text,
                  ...(summary !== undefined && { unstable_summary: summary }),
                  ...(redacted !== undefined && {
                    unstable_redacted: redacted,
                  }),
                };
              }

              case "file":
              case "source":
                return keepWellFormed(part);

              case "image":
                return sanitizeImageContent(part);

              case "data":
                return keepWellFormed(part);

              case "generative-ui":
                return keepWellFormed(part);

              case "tool-call": {
                const {
                  parentId,
                  messages,
                  unstable_interactions,
                  ...basePart
                } = part;
                const interactions = readToolInteractionLog(
                  unstable_interactions,
                );
                const commonProps = {
                  ...basePart,
                  // Tool execution is deduplicated by toolCallId, so the
                  // fallback has to come out identical on every conversion of
                  // the same message or a stored call is taken for a new one.
                  toolCallId: part.toolCallId || `tool-${common.id}-${index}`,
                  ...(parentId !== undefined && { parentId }),
                  ...(messages !== undefined && { messages }),
                  ...(interactions !== undefined && {
                    unstable_interactions: interactions,
                  }),
                };

                const normalizedPart = isRecord(part.args)
                  ? {
                      ...commonProps,
                      args: part.args,
                      argsText: part.argsText ?? JSON.stringify(part.args),
                    }
                  : {
                      ...commonProps,
                      args: parsePartialJsonObject(part.argsText ?? "") ?? {},
                      argsText: part.argsText ?? "",
                    };
                return keepWellFormed(normalizedPart);
              }

              case "audio": {
                const userOnlyType: Exclude<
                  typeof type,
                  ThreadAssistantMessagePart["type"]
                > = type;
                throw new Error(
                  `Unsupported assistant message part type: ${userOnlyType}`,
                );
              }

              default: {
                const dataType: `data-${string}` = type;
                const converted = convertDataPrefixedPart(
                  dataType,
                  part.data,
                  part.id,
                );
                if (converted) return converted;
                throw new Error(
                  `Unsupported assistant message part type: ${dataType}`,
                );
              }
            }
          })
          .filter((c) => !!c),
        status: hasMessageStatusType(status) ? status : fallbackStatus,
        metadata: {
          ...(metadata?.runId !== undefined && { runId: metadata.runId }),
          unstable_state: metadata?.unstable_state ?? null,
          unstable_annotations: metadata?.unstable_annotations ?? [],
          unstable_data: metadata?.unstable_data ?? [],
          custom: metadata?.custom ?? {},
          steps: metadata?.steps ?? [],
          ...(metadata?.timing && { timing: metadata.timing }),
          ...(metadata?.submittedFeedback && {
            submittedFeedback: metadata.submittedFeedback,
          }),
          ...(metadata?.isOptimistic && { isOptimistic: true }),
          ...(metadata?.modality && { modality: metadata.modality }),
        },
      } satisfies ThreadAssistantMessage;

    case "user":
      return {
        ...common,
        role,
        content: content
          .filter((part) => part.type !== "text" || isString(part.text))
          .map((part): ThreadUserMessagePart | null => {
            const type = part.type;
            switch (type) {
              case "file":
              case "image":
              case "audio":
              case "data":
                return keepWellFormed(part);

              case "text":
                return part;

              case "reasoning":
              case "source":
              case "generative-ui":
              case "tool-call": {
                const assistantOnlyType: Exclude<
                  typeof type,
                  ThreadUserMessagePart["type"]
                > = type;
                throw new Error(
                  `Unsupported user message part type: ${assistantOnlyType}`,
                );
              }

              default: {
                const dataType: `data-${string}` = type;
                const converted = convertDataPrefixedPart(
                  dataType,
                  part.data,
                  part.id,
                );
                if (converted) return converted;
                throw new Error(
                  `Unsupported user message part type: ${dataType}`,
                );
              }
            }
          })
          .filter((part) => part !== null),
        attachments: (attachments ?? []).map((att) => ({
          ...att,
          content: (att.content ?? [])
            .map((part): ThreadUserMessagePart | null => {
              const converted = convertDataPrefixedPart(
                part.type,
                (part as DataPrefixedPart).data,
                "id" in part ? part.id : undefined,
              );
              if (converted) return converted;
              return keepWellFormed(part as ThreadUserMessagePart);
            })
            .filter((part) => part !== null),
        })),
        metadata: {
          custom: metadata?.custom ?? {},
          ...(metadata?.isOptimistic && { isOptimistic: true }),
          ...(metadata?.modality && { modality: metadata.modality }),
        },
      } satisfies ThreadUserMessage;

    case "system":
      if (content.length !== 1 || content[0]!.type !== "text")
        throw new Error(
          "System messages must have exactly one text message part.",
        );

      const [systemPart] = content as [TextMessagePart];
      return {
        ...common,
        role,
        content: isString(systemPart.text)
          ? [systemPart]
          : [{ ...systemPart, text: "" }],
        metadata: {
          custom: metadata?.custom ?? {},
        },
      } satisfies ThreadSystemMessage;

    default: {
      const unsupportedRole: never = role;
      throw new Error(`Unknown message role: ${unsupportedRole}`);
    }
  }
};
