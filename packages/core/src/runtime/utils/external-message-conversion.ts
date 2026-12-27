import { textPrefixEnd } from "../../utils/textPrefixEnd";
import type { ReadonlyJSONValue } from "assistant-stream/utils";
import type { ToolExecutionStatus } from "../../runtimes/tool-invocations/ToolInvocationTracker";
import {
  isWeakKey,
  ThreadMessageConverter,
} from "../../runtimes/external-store/thread-message-converter";
import type {
  MessagePartTiming,
  ThreadAssistantMessage,
  ThreadMessage,
  ToolCallMessagePart,
} from "../../types/message";
import type { MessageTiming } from "../../types/message";
import { generateErrorMessageId } from "../../utils/id";
import { isJSONValueEqual } from "../../utils/json/is-json-equal";
import {
  getAutoStatus,
  getToolCallState,
  isAutoStatus,
  type ToolCallState,
} from "./auto-status";
import {
  bindExternalStoreMessage,
  FALLBACK_ID_PREFIX,
  getExternalStoreMessages,
  symbolInnerMessage,
} from "./external-store-message";
import {
  fromThreadMessageLike,
  type ThreadMessageLike,
} from "./thread-message-like";

export type JoinStrategy = "concat-content" | "none";

export type ExternalMessageConverterMessage =
  | (ThreadMessageLike & {
      readonly convertConfig?: {
        readonly joinStrategy?: JoinStrategy;
      };
    })
  | {
      role: "tool";
      toolCallId: string;
      toolName?: string | undefined;
      result: any;
      artifact?: any;
      modelContent?: ToolCallMessagePart["modelContent"];
      isError?: boolean;
      messages?: readonly ThreadMessage[];
    };

export type ExternalMessageConverterMetadata = {
  readonly toolStatuses?: Record<string, ToolExecutionStatus>;
  readonly error?: ReadonlyJSONValue;
  readonly cancelledMessageIds?: ReadonlySet<string>;
  readonly messageTiming?: Record<string, MessageTiming>;
};

export type ExternalMessageConverterCallback<T> = (
  message: T,
  metadata: ExternalMessageConverterMetadata,
) => ExternalMessageConverterMessage | ExternalMessageConverterMessage[];

export type ExternalMessageConverterCallbackResult<T> = {
  input: T;
  outputs: ExternalMessageConverterMessage[];
};

export type ExternalMessageConverterChunk<T> = {
  inputs: T[];
  outputs: ExternalMessageConverterMessage[];
  outputSources?: readonly (readonly T[])[];
};

type Mutable<T> = {
  -readonly [P in keyof T]: T[P];
};

const stringifyForError = (value: unknown) => {
  let text;
  try {
    text = value instanceof Error ? String(value) : JSON.stringify(value);
  } catch {
    /* circular */
  }
  text ??= String(value);
  if (text.length <= 200) return text;
  return `${text.slice(0, textPrefixEnd(text, 200))}…`;
};

const toCallbackOutputs = (
  output: ExternalMessageConverterMessage | ExternalMessageConverterMessage[],
  input: unknown,
): ExternalMessageConverterMessage[] => {
  const outputs = Array.isArray(output) ? output : [output];
  for (const o of outputs) {
    const valid =
      typeof o === "object" &&
      o !== null &&
      (o.role === "tool" ||
        ((o.role === "assistant" || o.role === "user" || o.role === "system") &&
          (typeof o.content === "string" || Array.isArray(o.content))));
    if (!valid)
      throw new Error(
        `External message converter: the converter callback returned an invalid message (${stringifyForError(o)}) for input ${stringifyForError(input)}. Return an empty array to skip a message.`,
      );
  }
  // Providers can emit tool results without a usable id (react-langchain maps
  // a missing tool_call_id to ""); converters must not throw on those, so the
  // result is dropped like any other orphaned tool output.
  return outputs.filter((o) => {
    if (o.role !== "tool") return true;
    if (typeof o.toolCallId === "string" && o.toolCallId.length > 0)
      return true;
    if (!warnedDroppedToolResults.has(o)) {
      warnedDroppedToolResults.add(o);
      console.warn(
        `External message converter: dropping a tool result without a toolCallId (${stringifyForError(o)}) for input ${stringifyForError(input)}.`,
      );
    }
    return false;
  });
};

const warnedDroppedToolResults = new WeakSet<object>();

// Members are conversion caches, or message lists converted without one.
const warnedDroppedMessages = new WeakSet<object>();

export const convertExternalMessageCallback = <T>(
  input: T,
  callback: ExternalMessageConverterCallback<T>,
  metadata: ExternalMessageConverterMetadata,
): ExternalMessageConverterCallbackResult<T> => ({
  input,
  outputs: toCallbackOutputs(callback(input, metadata), input),
});

const mergeInnerMessages = (
  existing: object,
  incoming: object | readonly unknown[],
  deduplicate = false,
) => {
  const incomingMessages = Array.isArray(incoming)
    ? incoming
    : ((incoming as any)[symbolInnerMessage] ?? []);
  const messages = [
    ...((existing as any)[symbolInnerMessage] ?? []),
    ...incomingMessages,
  ];
  return {
    [symbolInnerMessage]: deduplicate ? [...new Set(messages)] : messages,
  };
};

const mergePartTiming = (
  existing: MessagePartTiming | undefined,
  incoming: MessagePartTiming | undefined,
): MessagePartTiming | undefined => {
  if (!existing || !incoming) return existing ?? incoming;
  const startedAt = Math.min(existing.startedAt, incoming.startedAt);
  if (existing.completedAt === undefined || incoming.completedAt === undefined)
    return { startedAt };
  return {
    startedAt,
    completedAt: Math.max(existing.completedAt, incoming.completedAt),
  };
};

const isNaNToolCallId = (toolCallId: unknown) =>
  typeof toolCallId === "number" && Number.isNaN(toolCallId);

export const joinExternalMessages = (
  messages: readonly ExternalMessageConverterMessage[],
  outputSources?: readonly (readonly unknown[])[],
): ThreadMessageLike => {
  const assistantMessage: Mutable<Omit<ThreadMessageLike, "metadata">> & {
    content: Exclude<ThreadMessageLike["content"][0], string>[];
    metadata?: Mutable<ThreadMessageLike["metadata"]>;
  } = {
    role: "assistant",
    content: [],
  };
  const toolCallIndices = new Map<unknown, number>();
  const reasoningIndices = new Map<string, number>();
  for (let outputIdx = 0; outputIdx < messages.length; outputIdx++) {
    const output = messages[outputIdx]!;
    const sourceMessages = outputSources?.[outputIdx];
    if (output.role === "tool") {
      const toolCallIdx = !isNaNToolCallId(output.toolCallId)
        ? (toolCallIndices.get(output.toolCallId) ?? -1)
        : -1;
      // Ignore orphaned tool results so one bad tool message does not
      // prevent rendering the rest of the conversation. The toolCallId alone
      // decides which call a result belongs to: the toolName on a result comes
      // from the backend and need not agree with the call (a LangChain
      // ToolMessage can carry a name of its own), so the call keeps its name.
      if (toolCallIdx !== -1) {
        const { isPreliminary: _isPreliminary, ...toolCall } = assistantMessage
          .content[toolCallIdx]! as ToolCallMessagePart;
        assistantMessage.content[toolCallIdx] = {
          ...toolCall,
          ...mergeInnerMessages(
            toolCall,
            sourceMessages ?? [output],
            outputSources !== undefined,
          ),
          result: output.result,
          artifact: output.artifact,
          modelContent: output.modelContent ?? toolCall.modelContent,
          isError: output.isError,
          messages: output.messages ?? toolCall.messages,
        };
      }
    } else {
      const role = output.role;
      const content = (
        typeof output.content === "string"
          ? [{ type: "text" as const, text: output.content }]
          : output.content
      ).map((c) => ({
        ...c,
        ...{ [symbolInnerMessage]: sourceMessages ?? [output] },
      }));
      switch (role) {
        case "system":
        case "user":
          return {
            ...output,
            content,
          };
        case "assistant":
          assistantMessage.status = output.status;
          if (assistantMessage.content.length === 0) {
            assistantMessage.id = output.id;
            assistantMessage.createdAt ??= output.createdAt;

            if (output.attachments) {
              assistantMessage.attachments = [
                ...(assistantMessage.attachments ?? []),
                ...output.attachments,
              ];
            }
          }

          if (output.metadata) {
            assistantMessage.metadata ??= {};
            if (output.metadata.runId !== undefined) {
              assistantMessage.metadata.runId = output.metadata.runId;
            }
            if (output.metadata.unstable_state !== undefined) {
              assistantMessage.metadata.unstable_state =
                output.metadata.unstable_state;
            }
            if (output.metadata.unstable_annotations) {
              assistantMessage.metadata.unstable_annotations = [
                ...(assistantMessage.metadata.unstable_annotations ?? []),
                ...output.metadata.unstable_annotations,
              ];
            }
            if (output.metadata.unstable_data) {
              assistantMessage.metadata.unstable_data = [
                ...(assistantMessage.metadata.unstable_data ?? []),
                ...output.metadata.unstable_data,
              ];
            }
            if (output.metadata.steps) {
              assistantMessage.metadata.steps = [
                ...(assistantMessage.metadata.steps ?? []),
                ...output.metadata.steps,
              ];
            }
            if (output.metadata.custom) {
              assistantMessage.metadata.custom = {
                ...(assistantMessage.metadata.custom ?? {}),
                ...output.metadata.custom,
              };
            }

            if (output.metadata.timing) {
              assistantMessage.metadata.timing = output.metadata.timing;
            }

            if (output.metadata.modality) {
              assistantMessage.metadata.modality = output.metadata.modality;
            }

            if (output.metadata.submittedFeedback) {
              assistantMessage.metadata.submittedFeedback =
                output.metadata.submittedFeedback;
            }

            if (output.metadata.isOptimistic) {
              assistantMessage.metadata.isOptimistic = true;
            }
            // TODO keep this in sync with ThreadMessageLike["metadata"] / fromThreadMessageLike
          }

          // Add content parts, merging reasoning parts with same parentId
          for (const part of content) {
            if (part.type === "tool-call" && part.toolCallId) {
              const existingIdx = toolCallIndices.get(part.toolCallId);
              if (existingIdx !== undefined) {
                const existing = assistantMessage.content[
                  existingIdx
                ] as typeof part;
                assistantMessage.content[existingIdx] = {
                  ...existing,
                  ...part,
                  ...mergeInnerMessages(
                    existing,
                    part,
                    outputSources !== undefined,
                  ),
                };
                continue;
              }
            }

            if (
              part.type === "reasoning" &&
              "parentId" in part &&
              part.parentId
            ) {
              const existingIdx = reasoningIndices.get(part.parentId);
              if (existingIdx !== undefined) {
                const existing = assistantMessage.content[
                  existingIdx
                ] as typeof part;
                const timing = mergePartTiming(existing.timing, part.timing);
                assistantMessage.content[existingIdx] = {
                  ...existing,
                  text: [existing.text, part.text]
                    .filter((text) => text?.trim())
                    .join("\n\n"),
                  ...(timing && { timing }),
                  ...mergeInnerMessages(
                    existing,
                    part,
                    outputSources !== undefined,
                  ),
                };
                continue;
              }
            }
            const partIdx = assistantMessage.content.length;
            assistantMessage.content.push(part);
            if (
              part.type === "tool-call" &&
              !isNaNToolCallId(part.toolCallId) &&
              !toolCallIndices.has(part.toolCallId)
            ) {
              toolCallIndices.set(part.toolCallId, partIdx);
            } else if (
              part.type === "reasoning" &&
              "parentId" in part &&
              part.parentId
            ) {
              reasoningIndices.set(part.parentId, partIdx);
            }
          }
          break;
        default: {
          const unsupportedRole: never = role;
          throw new Error(`Unknown message role: ${unsupportedRole}`);
        }
      }
    }
  }
  return assistantMessage;
};

export const chunkExternalMessages = <T>(
  callbackResults: ExternalMessageConverterCallbackResult<T>[],
  joinStrategy?: JoinStrategy,
) => {
  const results: ExternalMessageConverterChunk<T>[] = [];
  let isAssistant = false;
  let hasAssistantOutput = false;
  let assistantRunId: string | undefined;
  let pendingNone = false; // true if the previous assistant message had joinStrategy "none"
  let inputs: T[] = [];
  let outputs: ExternalMessageConverterMessage[] = [];
  let outputSources: T[][] = [];

  const flush = () => {
    if (outputs.length) {
      results.push({ inputs, outputs, outputSources });
    }
    inputs = [];
    outputs = [];
    outputSources = [];
    isAssistant = false;
    hasAssistantOutput = false;
    assistantRunId = undefined;
    pendingNone = false;
  };

  for (const callbackResult of callbackResults) {
    for (const output of callbackResult.outputs) {
      const isVoice =
        output.role === "assistant" && output.metadata?.modality === "voice";
      if (
        (pendingNone && output.role !== "tool") ||
        (output.role === "assistant" &&
          hasAssistantOutput &&
          assistantRunId !== output.metadata?.runId) ||
        !isAssistant ||
        output.role === "user" ||
        output.role === "system" ||
        isVoice
      ) {
        flush();
      }
      isAssistant = output.role === "assistant" || output.role === "tool";
      if (output.role === "assistant") {
        hasAssistantOutput = true;
        assistantRunId = output.metadata?.runId;
      }

      if (inputs.at(-1) !== callbackResult.input) {
        inputs.push(callbackResult.input);
      }
      outputs.push(output);
      outputSources.push([callbackResult.input]);

      if (
        output.role === "assistant" &&
        (isVoice ||
          output.convertConfig?.joinStrategy === "none" ||
          joinStrategy === "none")
      ) {
        pendingNone = true;
      }
    }
  }
  flush();
  return results;
};

export const shallowArrayEqual = (
  a: readonly unknown[],
  b: readonly unknown[],
) => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
};

export type ExternalMessageMetadataKeySelector<TMessage> = {
  select: (
    message: TMessage,
    metadata: ExternalMessageConverterMetadata,
  ) => unknown;
  isEqual?: (previous: unknown, current: unknown) => boolean;
};

type ExternalMessageMetadataKeyEntry = {
  values: readonly unknown[];
  key: object;
};

const EMPTY_METADATA_KEY = Object.freeze({});

export const createExternalMessageMetadataKey = <TMessage extends WeakKey>(
  selectors: readonly ExternalMessageMetadataKeySelector<TMessage>[],
) => {
  const cache = new WeakMap<TMessage, ExternalMessageMetadataKeyEntry>();

  return (
    message: TMessage,
    metadata: ExternalMessageConverterMetadata,
  ): object => {
    const values: unknown[] = [];
    let isEmpty = true;
    for (const selector of selectors) {
      const value = selector.select(message, metadata);
      if (value !== undefined) isEmpty = false;
      values.push(value);
    }
    if (isEmpty) return EMPTY_METADATA_KEY;

    const cached = cache.get(message);
    if (cached) {
      let isSame = true;
      for (let i = 0; isSame && i < selectors.length; i++) {
        const selector = selectors[i]!;
        isSame = selector.isEqual
          ? selector.isEqual(cached.values[i], values[i])
          : Object.is(cached.values[i], values[i]);
      }
      if (isSame) return cached.key;
    }

    const entry = { values, key: {} };
    cache.set(message, entry);
    return entry.key;
  };
};

type ExternalMessageChunkConversionCache = {
  message: ThreadMessage | undefined;
  generatedFallbackMessages: WeakSet<object>;
  createdAtByMessageId?: Map<string, Date>;
  toolCallStates?: InternalExternalMessageConversionCache["toolCallStates"];
};

type ExternalMessageConversionCallbackCacheEntry<T> =
  ExternalMessageConverterCallbackResult<T> & {
    metadataKey: unknown;
    callback: ExternalMessageConverterCallback<T>;
  };

export type InternalExternalMessageConversionCache<
  T extends WeakKey = WeakKey,
> = {
  callbackCache: WeakMap<T, ExternalMessageConversionCallbackCacheEntry<T>>;
  chunkCache: WeakMap<
    ExternalMessageConverterMessage,
    ExternalMessageConverterChunk<T>
  >;
  converterCache: ThreadMessageConverter;
  // Generatedness is tracked by identity, not by id shape: a caller-supplied id that happens to match the generated pattern must never be rewritten.
  generatedFallbackMessages: WeakSet<object>;
  createdAtByMessageId: Map<string, Date>;
  // Keyed by the outputs array of a chunk, which is never mutated after chunking, so its joined tool-call state is fixed.
  toolCallStates: WeakMap<
    readonly ExternalMessageConverterMessage[],
    ToolCallState
  >;
};

export const createExternalMessageConversionCache = <
  T extends WeakKey = WeakKey,
>(): InternalExternalMessageConversionCache<T> => ({
  callbackCache: new WeakMap(),
  chunkCache: new WeakMap(),
  converterCache: new ThreadMessageConverter(),
  generatedFallbackMessages: new WeakSet(),
  createdAtByMessageId: new Map(),
  toolCallStates: new WeakMap(),
});

export const convertExternalMessageChunk = <T>(
  message: ExternalMessageConverterChunk<T>,
  idx: number,
  chunkCount: number,
  isRunning: boolean,
  error: ReadonlyJSONValue | undefined,
  cache?: ExternalMessageChunkConversionCache,
  cancelledMessageIds?: ReadonlySet<string>,
) => {
  const isLast = idx === chunkCount - 1;
  let joined: ThreadMessageLike | undefined;
  let toolCallState = cache?.toolCallStates?.get(message.outputs);
  if (!toolCallState) {
    joined = joinExternalMessages(message.outputs, message.outputSources);
    toolCallState = getToolCallState(joined.content);
    cache?.toolCallStates?.set(message.outputs, toolCallState);
  }
  const isCancelled =
    cancelledMessageIds !== undefined &&
    message.outputs.some(
      (output) =>
        output.role !== "tool" &&
        output.id != null &&
        cancelledMessageIds.has(output.id),
    );
  const autoStatus = getAutoStatus(
    isLast,
    isRunning,
    toolCallState.hasInterruptedToolCalls,
    toolCallState.hasPendingToolCalls,
    isLast ? error : undefined,
    isCancelled,
    toolCallState.hasBackgroundToolCalls,
  );
  const fallbackId = `${FALLBACK_ID_PREFIX}${idx}`;

  const cachedMessage = cache?.message;
  if (
    cachedMessage &&
    (cachedMessage.role !== "assistant" ||
      !isAutoStatus(cachedMessage.status) ||
      cachedMessage.status === autoStatus ||
      (cachedMessage.status.type === "incomplete" &&
        cachedMessage.status.reason === "error" &&
        cachedMessage.status.error !== undefined &&
        autoStatus.type === "incomplete" &&
        autoStatus.reason === "error" &&
        autoStatus.error !== undefined &&
        (cachedMessage.status.error === autoStatus.error ||
          isJSONValueEqual(cachedMessage.status.error, autoStatus.error))))
  ) {
    const inputs = getExternalStoreMessages<T>(cachedMessage);
    if (shallowArrayEqual(inputs, message.inputs)) {
      // A positional fallback id goes stale when messages are prepended
      // or reordered; serving it unchanged makes two messages collide on
      // one id and the dedup downstream drops one of them.
      if (
        cache.generatedFallbackMessages.has(cachedMessage) &&
        cachedMessage.id !== fallbackId
      ) {
        const updated = { ...cachedMessage, id: fallbackId };
        cache.generatedFallbackMessages.add(updated);
        bindExternalStoreMessage(updated, message.inputs);
        return updated;
      }
      return cachedMessage;
    }
  }

  joined ??= joinExternalMessages(message.outputs, message.outputSources);
  const createdAtByMessageId = cache?.createdAtByMessageId;
  const createdAt =
    joined.createdAt ??
    (joined.id === undefined
      ? undefined
      : createdAtByMessageId?.get(joined.id));
  const messageToConvert =
    joined.createdAt == null && createdAt !== undefined
      ? { ...joined, createdAt }
      : joined;
  const newMessage = fromThreadMessageLike(
    messageToConvert,
    fallbackId,
    autoStatus,
  );
  if (
    createdAtByMessageId &&
    joined.createdAt == null &&
    typeof joined.id === "string"
  ) {
    createdAtByMessageId.set(joined.id, newMessage.createdAt);
  }
  if (cache && typeof joined.id !== "string") {
    cache.generatedFallbackMessages.add(newMessage);
  }
  bindExternalStoreMessage(newMessage, message.inputs);
  return newMessage;
};

function createErrorAssistantMessage(
  error: ReadonlyJSONValue,
): ThreadAssistantMessage {
  const msg: ThreadAssistantMessage = {
    id: generateErrorMessageId(),
    role: "assistant",
    content: [],
    status: { type: "incomplete", reason: "error", error },
    createdAt: new Date(),
    metadata: {
      unstable_state: null,
      unstable_annotations: [],
      unstable_data: [],
      custom: {},
      steps: [],
    },
  };
  bindExternalStoreMessage(msg, []);
  return msg;
}

export const completeExternalMessageConversion = (
  messages: ThreadMessage[],
  error: ReadonlyJSONValue | undefined,
) => {
  if (error !== undefined && error !== null) {
    const lastMessage = messages.at(-1);
    if (!lastMessage || lastMessage.role !== "assistant") {
      messages.push(createErrorAssistantMessage(error));
    }
  }
  return messages;
};

export const convertExternalMessages = <T extends WeakKey>(
  messages: T[],
  callback: ExternalMessageConverterCallback<T>,
  isRunning: boolean,
  metadata: ExternalMessageConverterMetadata,
  joinStrategy?: JoinStrategy,
  cache?: InternalExternalMessageConversionCache<T>,
  getMetadataKey?: (
    message: T,
    metadata: ExternalMessageConverterMetadata,
  ) => unknown,
) => {
  // `T extends WeakKey` is a compile-time promise only: the list comes from the
  // host, usually from a backend, and can hold anything. The caches are WeakMaps
  // keyed by the message itself, which throw on a primitive, so an entry that
  // is not an object is left out rather than failing the whole list.
  const convertibleMessages = messages.filter((message) => {
    if (isWeakKey(message)) return true;
    const warnedFor = cache ?? messages;
    if (!warnedDroppedMessages.has(warnedFor)) {
      warnedDroppedMessages.add(warnedFor);
      console.warn(
        `External message converter: dropping a message that is not an object (${stringifyForError(message)}).`,
      );
    }
    return false;
  });
  const callbackResults = convertibleMessages.map((message) => {
    const metadataKey = getMetadataKey
      ? getMetadataKey(message, metadata)
      : metadata;
    let result = cache?.callbackCache.get(message);
    if (
      !result ||
      !Object.is(result.metadataKey, metadataKey) ||
      result.callback !== callback
    ) {
      result = {
        ...convertExternalMessageCallback(message, callback, metadata),
        metadataKey,
        callback,
      };
      cache?.callbackCache.set(message, result);
    }
    return result;
  });
  const chunks = chunkExternalMessages(callbackResults, joinStrategy).map(
    (message) => {
      const key = message.outputs[0];
      if (!key || !cache) return message;

      const cached = cache.chunkCache.get(key);
      if (
        cached &&
        shallowArrayEqual(cached.outputs, message.outputs) &&
        shallowArrayEqual(cached.inputs, message.inputs)
      ) {
        return cached;
      }
      cache.chunkCache.set(key, message);
      return message;
    },
  );
  const result = cache
    ? cache.converterCache.convertMessages(chunks, (cached, message, idx) =>
        convertExternalMessageChunk(
          message,
          idx,
          chunks.length,
          isRunning,
          metadata.error,
          {
            message: cached,
            generatedFallbackMessages: cache.generatedFallbackMessages,
            createdAtByMessageId: cache.createdAtByMessageId,
            toolCallStates: cache.toolCallStates,
          },
          metadata.cancelledMessageIds,
        ),
      )
    : chunks.map((message, idx) =>
        convertExternalMessageChunk(
          message,
          idx,
          chunks.length,
          isRunning,
          metadata.error,
          undefined,
          metadata.cancelledMessageIds,
        ),
      );
  return completeExternalMessageConversion(result, metadata.error);
};
