import { isRecord } from "@assistant-ui/core/internal";
import { normalizeToolFields } from "./messageHelpers";
import type {
  LangChainMessage,
  LangChainMessageChunk,
  LangChainToolCall,
  LangChainToolCallChunk,
} from "./types";
import {
  appendIncrementalToolCallArgs,
  initializeIncrementalToolCallArgs,
  transferIncrementalToolCallArgs,
} from "./incrementalToolCallArgs";

type AiMessage = Extract<LangChainMessage, { type: "ai" }>;
type AiContentBlock = Exclude<AiMessage["content"], string>[number];

const normalizeBlock = (
  part: AiContentBlock | string,
): AiContentBlock | undefined => {
  if (typeof part === "string") return { type: "text", text: part };
  if (!isRecord(part) || !("type" in part)) return undefined;
  if (
    (part.type === "text" || part.type === "text_delta") &&
    part.citations !== undefined &&
    !Array.isArray(part.citations)
  )
    return { ...part, citations: [] };
  if (
    part.type === "reasoning" &&
    part.summary !== undefined &&
    !Array.isArray(part.summary)
  )
    return { ...part, summary: [] };
  return part;
};

const streamedBlock = (part: AiContentBlock | string) => {
  const block = normalizeBlock(part);
  return block?.type === "tool_use" || block?.type === "input_json_delta"
    ? undefined
    : block;
};

const getReasoningContent = (message: object): string => {
  const { additional_kwargs } = message as {
    additional_kwargs?: { reasoning_content?: unknown } | null;
  };
  const reasoning = additional_kwargs?.reasoning_content;
  return typeof reasoning === "string" ? reasoning : "";
};

const getAudio = (message: object): Record<string, unknown> | undefined => {
  const { additional_kwargs } = message as { additional_kwargs?: unknown };
  return isRecord(additional_kwargs) && isRecord(additional_kwargs.audio)
    ? additional_kwargs.audio
    : undefined;
};

export const hasStreamedContent = (chunk: LangChainMessageChunk): boolean => {
  if (chunk.tool_call_chunks?.length) return true;
  if (getReasoningContent(chunk)) return true;
  const audio = getAudio(chunk);
  if (audio?.transcript || audio?.data) return true;
  if (!Array.isArray(chunk.content)) return !!chunk.content;
  return chunk.content.some((part) => {
    const block = streamedBlock(part);
    if (!block) return false;
    if (block.type === "text" || block.type === "text_delta")
      return !!block.text || !!block.citations?.length;
    return true;
  });
};

// Mirrors `_mergeLists` in @langchain/core: an indexed block names a slot in the
// accumulated content, so a repeated chunk for that index updates the block
// rather than appending a duplicate.
const findByIndex = (
  content: readonly AiContentBlock[],
  item: AiContentBlock,
): number => {
  const index = "index" in item ? item.index : undefined;
  if (index === undefined) return -1;
  return content.findIndex(
    (part) =>
      part.type === item.type && "index" in part && part.index === index,
  );
};

// The accumulated message stays faithful to the wire, so a block type the
// converter does not render is still kept: only the tool-call representations
// are excluded, because the structured tool_call_chunks own those values.
// Unlike `_mergeDicts` this replaces rather than concatenates a repeated string
// field, which no provider currently splits across chunks on such a block.
// `_mergeDicts` skips a null incoming value and never lets an empty string
// replace an accumulated one, so a continuation chunk that repeats a block's
// keys as placeholders cannot erase what earlier chunks already carried.
const mergeDefined = (
  existing: AiContentBlock,
  item: AiContentBlock,
): AiContentBlock =>
  ({
    ...existing,
    ...Object.fromEntries(
      Object.entries(item).filter(([, value]) => value != null && value !== ""),
    ),
  }) as AiContentBlock;

// `ChatBedrockConverse` streams `reasoning_content` blocks whose nested text
// arrives in deltas, followed by a delta that carries only the signature.
const mergeNestedReasoning = (
  existing: AiContentBlock,
  item: AiContentBlock,
): AiContentBlock | undefined => {
  if ((item as { type: string }).type !== "reasoning_content") return undefined;
  const previous = (existing as { reasoning_content?: unknown })
    .reasoning_content;
  const delta = (item as { reasoning_content?: unknown }).reasoning_content;
  if (!isRecord(previous) || !isRecord(delta)) return undefined;
  const merged = { ...previous };
  for (const [key, value] of Object.entries(delta)) {
    const current = merged[key];
    merged[key] =
      typeof current === "string" && typeof value === "string"
        ? current + value
        : (value ?? current);
  }
  return Object.assign(mergeDefined(existing, item), {
    reasoning_content: merged,
  });
};

const isStreamedAudioField = (key: string) =>
  key === "transcript" || key === "data";

// Providers stream audio output beside the content, with the transcript and the
// audio bytes split across chunks.
const mergeAudio = (
  existing: Record<string, unknown>,
  delta: Record<string, unknown>,
): Record<string, unknown> => ({
  ...existing,
  ...Object.fromEntries(
    Object.entries(delta)
      .filter(([key, value]) =>
        isStreamedAudioField(key) ? typeof value === "string" : value != null,
      )
      .map(([key, value]) => {
        const previous = existing[key];
        return isStreamedAudioField(key) && typeof previous === "string"
          ? [key, previous + value]
          : [key, value];
      }),
  ),
});

const chunkToToolCall = (chunk: LangChainToolCallChunk): LangChainToolCall => {
  const partialJson = chunk.args ?? chunk.args_json ?? "";
  const toolCall: LangChainToolCall = {
    ...chunk,
    partial_json: partialJson,
    args: {},
  };
  toolCall.args = initializeIncrementalToolCallArgs(toolCall, partialJson);
  return toolCall;
};

const findMatchingToolCall = (
  prevToolCalls: readonly LangChainToolCall[],
  toolCall: LangChainToolCall,
): LangChainToolCall | undefined => {
  if (toolCall.id != null && toolCall.id !== "") {
    const byId = prevToolCalls.find(
      (p) => p?.id != null && p.id !== "" && p.id === toolCall.id,
    );
    if (byId) return byId;
  }
  if (toolCall.index != null) {
    return prevToolCalls.find(
      (p) => p?.index === toolCall.index && (!p.id || !toolCall.id),
    );
  }
  return undefined;
};

// The full AIMessage a LangGraph `updates` event delivers on node completion
// carries parsed tool_calls with no partial_json. Carry over the partial_json
// already streamed on matching tool calls so argsText stays a byte-prefix of
// what the tracker already observed, instead of re-stringifying parsed args.
const mergeStreamedToolCallArgs = (
  prev: AiMessage,
  curr: AiMessage,
): AiMessage => {
  const prevToolCalls = prev.tool_calls ?? [];
  const currToolCalls = curr.tool_calls ?? [];
  if (prevToolCalls.length === 0 || currToolCalls.length === 0) return curr;

  let changed = false;
  const mergedToolCalls = currToolCalls.map((toolCall) => {
    if (
      typeof toolCall !== "object" ||
      toolCall === null ||
      toolCall.partial_json
    )
      return toolCall;
    const previousToolCall = findMatchingToolCall(prevToolCalls, toolCall);
    const streamedPartialJson = previousToolCall?.partial_json;
    if (!streamedPartialJson) return toolCall;
    changed = true;
    const mergedToolCall = { ...toolCall, partial_json: streamedPartialJson };
    transferIncrementalToolCallArgs(previousToolCall, mergedToolCall);
    return mergedToolCall;
  });

  return changed ? { ...curr, tool_calls: mergedToolCalls } : curr;
};

/**
 * Merges an AIMessageChunk into a previous message. Chunks must have
 * `type: "AIMessageChunk"` — JS LangGraph servers send `type: "ai"`,
 * so callers should normalize the type before passing chunks here.
 */
export const appendLangChainChunk = (
  prev: LangChainMessage | undefined,
  curr: LangChainMessage | LangChainMessageChunk,
): LangChainMessage => {
  if (curr.type !== "ai" && curr.type !== "AIMessageChunk") return curr;
  curr = normalizeToolFields(curr);
  if (prev?.type === "ai") prev = normalizeToolFields(prev);
  if (curr.type === "ai") {
    return prev?.type === "ai" ? mergeStreamedToolCallArgs(prev, curr) : curr;
  }

  const toolCallChunks = (curr.tool_call_chunks ?? []).filter(isRecord);
  const reasoningDelta =
    prev?.type === "ai" ? getReasoningContent(curr) : undefined;
  const audioDelta = prev?.type === "ai" ? getAudio(curr) : undefined;

  if (!prev || prev.type !== "ai") {
    const { id, tool_call_chunks: _chunks, ...message } = curr;
    prev = {
      ...message,
      ...(id !== undefined && { id }),
      content: [],
      type: "ai",
    };
    if (!Array.isArray(curr.content)) {
      const toolCalls = toolCallChunks.map(chunkToToolCall);
      return {
        ...prev,
        content: typeof curr.content === "string" ? curr.content : [],
        ...(toolCalls.length > 0 && { tool_calls: toolCalls }),
      };
    }
  }

  const newContent: AiContentBlock[] =
    typeof prev.content === "string"
      ? [{ type: "text" as const, text: prev.content }]
      : Array.isArray(prev.content)
        ? prev.content.flatMap((part) => normalizeBlock(part) ?? [])
        : [];

  if (typeof curr?.content === "string") {
    const lastIndex = newContent.length - 1;
    const last = newContent[lastIndex];
    if (last?.type === "text") {
      newContent[lastIndex] = { ...last, text: last.text + curr.content };
    } else {
      newContent.push({ type: "text", text: curr.content });
    }
  } else if (Array.isArray(curr.content)) {
    for (const part of curr.content) {
      const item = streamedBlock(part);
      if (!item) continue;

      const lastIndex = newContent.length - 1;
      if (item.type === "text" || item.type === "text_delta") {
        // `@langchain/anthropic` sends each citation as its own citations_delta:
        // a `text` block carrying only `citations` and no `text` field. Array
        // fields reach `_mergeLists` upstream, which appends rather than
        // replaces, so the citations of one answer accumulate across deltas.
        // `_mergeLists` also drops an unmatched block whose `text` is empty, so a
        // `content_block_start` opener never becomes an empty text part.
        const text = item.text ?? "";
        const normalizedItem = { ...item, type: "text" as const, text };
        const index =
          item.index === undefined
            ? lastIndex
            : findByIndex(newContent, normalizedItem);
        const existing = newContent[index];
        if (existing?.type === "text") {
          const citations = [
            ...(existing.citations ?? []),
            ...(item.citations ?? []),
          ];
          newContent[index] = mergeDefined(existing, {
            ...normalizedItem,
            text: existing.text + text,
            ...(citations.length > 0 && { citations }),
          });
        } else if (item.text !== "") {
          newContent.push(normalizedItem);
        }
      } else if (item.type === "thinking") {
        const index =
          item.index === undefined ? lastIndex : findByIndex(newContent, item);
        const existing = newContent[index];
        if (existing?.type !== "thinking") {
          newContent.push({ ...item, thinking: item.thinking ?? "" });
        } else {
          const thinking = (existing.thinking ?? "") + (item.thinking ?? "");
          const signature = (existing.signature ?? "") + (item.signature ?? "");
          newContent[index] = {
            ...existing,
            ...item,
            ...(thinking && { thinking }),
            ...(signature && { signature }),
          };
        }
      } else if (item.type === "reasoning") {
        const index =
          item.index === undefined ? lastIndex : findByIndex(newContent, item);
        const existing = newContent[index];
        if (existing?.type !== "reasoning") {
          newContent.push(item);
        } else {
          const summary = [...(existing.summary ?? [])];
          for (const [position, part] of (item.summary ?? []).entries()) {
            if (!part) continue;
            const summaryIndex =
              part.index === undefined
                ? position
                : summary.findIndex((s) => s?.index === part.index);
            const previous = summary[summaryIndex];
            if (previous) {
              summary[summaryIndex] = {
                ...previous,
                text: (previous.text ?? "") + (part.text ?? ""),
              };
            } else {
              summary.push(part);
            }
          }
          const reasoning = (existing.reasoning ?? "") + (item.reasoning ?? "");
          const signature = (existing.signature ?? "") + (item.signature ?? "");
          newContent[index] = {
            ...existing,
            ...item,
            ...(reasoning && { reasoning }),
            ...(signature && { signature }),
            ...(summary.length > 0 && { summary }),
          };
        }
      } else {
        const index = findByIndex(newContent, item);
        const existing = newContent[index];
        if (existing) {
          newContent[index] =
            mergeNestedReasoning(existing, item) ??
            mergeDefined(existing, item);
        } else {
          newContent.push(item);
        }
      }
    }
  }

  const newToolCalls = [...(prev.tool_calls ?? [])];
  for (const chunk of toolCallChunks) {
    let idx = newToolCalls.findIndex(
      (tc) => tc?.id != null && tc.id !== "" && tc.id === chunk.id,
    );
    if (idx === -1 && chunk.index != null) {
      idx = newToolCalls.findIndex(
        (tc) => tc?.index === chunk.index && (!tc.id || !chunk.id),
      );
    }
    if (idx === -1) {
      newToolCalls.push(chunkToToolCall(chunk));
    } else {
      const existing = newToolCalls[idx]!;
      const delta = chunk.args ?? chunk.args_json ?? "";
      const partialJson = (existing.partial_json ?? "") + delta;
      const next: LangChainToolCall = {
        ...chunk,
        ...existing,
        id: existing.id || chunk.id,
        name: existing.name || chunk.name,
        partial_json: partialJson,
        args: existing.args,
      };
      next.args = appendIncrementalToolCallArgs(existing, next, delta);
      newToolCalls[idx] = next;
    }
  }

  return {
    ...prev,
    ...((reasoningDelta || audioDelta) && {
      additional_kwargs: {
        ...prev.additional_kwargs,
        ...(reasoningDelta && {
          reasoning_content: getReasoningContent(prev) + reasoningDelta,
        }),
        ...(audioDelta && {
          audio: mergeAudio(getAudio(prev) ?? {}, audioDelta),
        }),
      } as NonNullable<AiMessage["additional_kwargs"]>,
    }),
    content: newContent,
    tool_calls: newToolCalls,
  };
};
