import type {
  ThreadAssistantMessage,
  ThreadMessage,
  ToolCallMessagePart,
} from "@assistant-ui/core";
import {
  iterateToolCallParts,
  mapToolCallPartsDeep,
} from "@assistant-ui/core/internal";
import { AG_UI_METADATA_NAMESPACE } from "../types";
import { preserveToolResult } from "./replay-content";
import { preserveToolApprovalDecision } from "./tool-approval";

type Content = ThreadAssistantMessage["content"];
type TranscriptPolicy = {
  showThinking: boolean;
  keepPriorTranscripts?: boolean;
};

export const isResolvedToolCall = (part: Content[number]): boolean =>
  part.type === "tool-call" && "result" in part && part.result !== undefined;

export const isActivityPart = (part: Content[number]) =>
  part.type === "data" && part.name.startsWith("agui-activity/");

const textOf = (content: Content) =>
  content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("");

const replaceTextParts = (content: Content, source: Content): Content => {
  const texts = source.filter((part) => part.type === "text");
  const result: Content[number][] = [];
  let used = 0;
  for (const part of content) {
    if (part.type !== "text") result.push(part);
    else if (used < texts.length) result.push(texts[used++]!);
  }
  const positionIn = (
    parts: readonly Content[number][],
    part: Content[number],
  ) => parts.filter((other) => other.type === part.type).indexOf(part);
  for (const text of texts.slice(used)) {
    let anchor = -1;
    for (
      let index = source.indexOf(text) - 1;
      index >= 0 && anchor < 0;
      index--
    ) {
      const before = source[index]!;
      if (before.type === "tool-call") {
        anchor = result.findIndex(
          (part) =>
            part.type === "tool-call" && part.toolCallId === before.toolCallId,
        );
      } else if (before.type === "text") {
        anchor = result.indexOf(before);
      } else {
        const sameType = result.filter((part) => part.type === before.type);
        const match = sameType[positionIn(source, before)];
        anchor = match ? result.indexOf(match) : -1;
      }
    }
    result.splice(anchor + 1, 0, text);
  }
  return result;
};

// The aggregator sends only the agui keys it owns (interrupts,
// pendingToolCallIds and opaqueReasoning, each as a full replacement), so a shallow spread at the
// custom level would drop any sibling agui state a snapshot import attached.
export const mergeAgUiNamespace = (
  current: Record<string, unknown> | undefined,
  incoming: Record<string, unknown>,
) => {
  const merged = { ...current, ...incoming };
  const currentNs = current?.[AG_UI_METADATA_NAMESPACE];
  const incomingNs = incoming[AG_UI_METADATA_NAMESPACE];
  if (
    typeof currentNs === "object" &&
    currentNs !== null &&
    typeof incomingNs === "object" &&
    incomingNs !== null
  ) {
    merged[AG_UI_METADATA_NAMESPACE] = { ...currentNs, ...incomingNs };
  }
  return merged;
};

// The RunAggregator rebuilds the assistant content from stream events only,
// so a fresh snapshot omits results injected via addToolResult (frontend tool
// execution). Carry those results forward so the aggregator never clobbers
// them. Results are only ever added in this flow, so preserving is safe.
export function preserveToolResults(
  previous: Content,
  next: Content,
  decisionSource?: Content,
): Content {
  const preserved = new Map<string, ToolCallMessagePart>();
  for (const part of iterateToolCallParts(previous)) {
    if (isResolvedToolCall(part)) {
      preserved.set(part.toolCallId, part);
    }
  }
  const decisions = new Map(
    Array.from(iterateToolCallParts(decisionSource ?? []))
      .filter((part) => part.approval?.approved !== undefined)
      .map((part) => [part.toolCallId, part]),
  );
  if (preserved.size === 0 && decisions.size === 0) {
    return preserveToolInteractions(previous, next);
  }

  const { content: merged, changed } = mapToolCallPartsDeep(next, (part) => {
    const prior = preserved.get(part.toolCallId);
    const result = prior ? preserveToolResult(prior, part) : part;
    if (result.approval && decisions.has(part.toolCallId)) {
      const approval = preserveToolApprovalDecision(
        decisions.get(part.toolCallId),
        result,
      );
      if (approval && approval !== result.approval)
        return { ...result, approval };
    }
    return result;
  });
  return preserveToolInteractions(previous, changed ? merged : next);
}

function preserveToolInteractions(previous: Content, next: Content): Content {
  const interactions = new Map<
    string,
    NonNullable<ToolCallMessagePart["unstable_interactions"]>
  >();
  for (const part of iterateToolCallParts(previous)) {
    if (part.unstable_interactions !== undefined) {
      interactions.set(part.toolCallId, part.unstable_interactions);
    }
  }
  if (interactions.size === 0) return next;

  const { content, changed } = mapToolCallPartsDeep(next, (part) => {
    const interaction = interactions.get(part.toolCallId);
    if (interaction === undefined || part.unstable_interactions !== undefined)
      return part;
    return { ...part, unstable_interactions: interaction };
  });
  return changed ? content : next;
}

// A snapshot built from user, assistant, and tool records alone carries no
// reasoning, activity, or custom data of its own, so locally streamed parts would be
// lost on every refresh; keep the local ones where they streamed when the
// snapshot has none of that kind, matching the merge rule of @ag-ui/client.
export function mergeSnapshotAssistantContent(
  previous: Content,
  next: Content,
  policy: TranscriptPolicy & {
    snapshotHasReasoning: boolean;
    snapshotHasActivity: boolean;
    keepMissingToolCalls?: ReadonlySet<string>;
  },
): Content {
  const {
    showThinking,
    snapshotHasReasoning,
    snapshotHasActivity,
    keepMissingToolCalls = new Set<string>(),
  } = policy;
  const shouldKeep = (part: Content[number]) =>
    part.type === "tool-call"
      ? keepMissingToolCalls.has(part.toolCallId) &&
        !next.some(
          (incoming) =>
            incoming.type === "tool-call" &&
            incoming.toolCallId === part.toolCallId,
        )
      : part.type === "reasoning"
        ? showThinking && !snapshotHasReasoning
        : part.type === "data" && !isActivityPart(part)
          ? !next.some(
              (incoming) =>
                incoming.type === "data" && incoming.name === part.name,
            )
          : isActivityPart(part) && !snapshotHasActivity;
  const kept = previous.filter(shouldKeep);
  const merged = reconcileSnapshotNestedContent(
    previous,
    preserveToolInteractions(previous, next),
    policy,
  );
  if (kept.length === 0) return merged;

  const mergedByType = new Map<string, number[]>();
  const mergedTools = new Map<string, number>();
  for (const [index, part] of merged.entries()) {
    if (part.type === "tool-call") {
      mergedTools.set(part.toolCallId, index);
    } else {
      const indexes = mergedByType.get(part.type) ?? [];
      indexes.push(index);
      mergedByType.set(part.type, indexes);
    }
  }

  const previousOrdinals = new Map<string, number>();
  const insertions: (typeof kept)[] = Array.from(
    { length: merged.length + 1 },
    () => [],
  );
  let predecessorIndex = -1;
  for (const part of previous) {
    if (shouldKeep(part)) {
      insertions[predecessorIndex + 1]!.push(part);
      continue;
    }

    let matchedIndex: number | undefined;
    if (part.type === "tool-call") {
      matchedIndex = mergedTools.get(part.toolCallId);
    } else {
      const ordinal = previousOrdinals.get(part.type) ?? 0;
      matchedIndex = mergedByType.get(part.type)?.[ordinal];
      previousOrdinals.set(part.type, ordinal + 1);
    }
    if (matchedIndex !== undefined) predecessorIndex = matchedIndex;
  }

  const result: Content[number][] = [];
  for (const [index, part] of merged.entries()) {
    result.push(...insertions[index]!, part);
  }
  result.push(...insertions[merged.length]!);
  return result;
}

function reconcileSnapshotNestedContent(
  previous: Content,
  next: Content,
  policy: TranscriptPolicy,
): Content {
  const nestedIds = new Set<string>();
  for (const part of previous) {
    if (part.type !== "tool-call" || !part.messages) continue;
    for (const nested of part.messages) {
      if (nested.role !== "assistant") continue;
      for (const call of iterateToolCallParts(nested.content)) {
        nestedIds.add(call.toolCallId);
      }
    }
  }

  const flattened = new Map<string, ToolCallMessagePart>();
  for (const part of next) {
    if (part.type === "tool-call" && nestedIds.has(part.toolCallId)) {
      flattened.set(part.toolCallId, part);
    }
  }
  const carried =
    flattened.size === 0
      ? previous
      : mapToolCallPartsDeep(previous, (part) => {
          const snapshot = flattened.get(part.toolCallId);
          if (!snapshot) return part;
          return {
            ...part,
            ...(snapshot.result !== undefined
              ? { result: snapshot.result }
              : {}),
            ...(snapshot.isError !== undefined
              ? { isError: snapshot.isError }
              : {}),
            ...(snapshot.artifact !== undefined
              ? { artifact: snapshot.artifact }
              : {}),
          };
        }).content;
  const previousCalls = new Map<string, ToolCallMessagePart>();
  for (const part of carried) {
    if (part.type !== "tool-call") continue;
    previousCalls.set(part.toolCallId, part);
  }

  return next.flatMap<Content[number]>((part) => {
    if (part.type === "tool-call" && flattened.has(part.toolCallId)) {
      return [];
    }
    if (part.type !== "tool-call") return [part];
    const prior = previousCalls.get(part.toolCallId);
    if (prior?.messages === undefined) return [part];
    if (part.messages === undefined)
      return [{ ...part, messages: prior.messages }];
    if (part.messages.length === 0) return [part];
    return [
      {
        ...part,
        messages: mergeNestedTranscripts(prior.messages, part.messages, policy),
      },
    ];
  });
}

function mergeNestedTranscripts(
  prior: readonly ThreadMessage[],
  next: readonly ThreadMessage[],
  policy: TranscriptPolicy,
): readonly ThreadMessage[] {
  const priorById = new Map(prior.map((message) => [message.id, message]));
  const merged = next.map((message) => {
    const previous = priorById.get(message.id);
    if (previous?.role !== "assistant" || message.role !== "assistant")
      return message;
    let content = mergeSnapshotAssistantContent(
      previous.content,
      preserveToolResults(previous.content, message.content),
      {
        ...policy,
        snapshotHasReasoning: message.content.some(
          (part) => part.type === "reasoning",
        ),
        snapshotHasActivity: message.content.some(isActivityPart),
        keepMissingToolCalls: new Set(
          Array.from(
            iterateToolCallParts(previous.content),
            (call) => call.toolCallId,
          ),
        ),
      },
    );
    const priorText = textOf(previous.content);
    const incomingText = textOf(message.content);
    if (
      priorText.length > incomingText.length &&
      priorText.startsWith(incomingText)
    ) {
      content = replaceTextParts(content, previous.content);
    }
    const status = !policy.keepPriorTranscripts
      ? message.status
      : previous.status.type === "running" ||
          previous.status.type === "incomplete" ||
          (message.status.type === "requires-action" &&
            message.status.reason === "tool-calls" &&
            !Array.from(iterateToolCallParts(content)).some(
              (call) => !isResolvedToolCall(call),
            ))
        ? previous.status
        : message.status;
    return {
      ...message,
      status,
      content,
      metadata: {
        ...message.metadata,
        custom: mergeAgUiNamespace(
          previous.metadata.custom,
          message.metadata.custom,
        ),
      },
    };
  });
  if (!policy.keepPriorTranscripts) return merged;
  const mergedById = new Map(merged.map((message) => [message.id, message]));
  return [
    ...prior.map((message) => mergedById.get(message.id) ?? message),
    ...merged.filter((message) => !priorById.has(message.id)),
  ];
}
