import { generateId } from "@assistant-ui/core";
import { walkToolCallTree } from "@assistant-ui/core/internal";
import { AG_UI_METADATA_NAMESPACE, type AgUiOpaqueReasoning } from "../types";
import { extractText, buildUserContent } from "./conversion-content";
import {
  agUiWireMessageId,
  withAgUiMessageMetadata,
  readAgUiReasoningMeta,
  readOpaqueReasoning,
} from "./conversion-metadata";
import {
  type ThreadMessageLike,
  type NormalizedThreadMessageLike,
  type AgUiToolCall,
  type AgUiMessage,
  isObject,
  getString,
} from "./conversion-shared";
import {
  type ToolCallPart,
  normalizeToolCall,
  isExportableNestedToolCall,
  emitToolResult,
  convertToolMessage,
} from "./conversion-tools";

type AssistantStep = {
  // Content indices, so positioned opaque reasoning can find its step.
  start: number;
  parts: { index: number; part: unknown }[];
};

const isExportedToolCall = (part: unknown): part is ToolCallPart =>
  isObject(part) &&
  part.type === "tool-call" &&
  !(typeof part.toolCallId === "string" && part.toolCallId.startsWith("a2ui:"));

// A model step ends with its tool calls: reasoning or prose after a call
// belongs to the next step, which answered the call's result, and so does a
// call addressed to a different assistant record than the calls before it.
// Joined content keeps parts in arrival order, so these boundaries are the
// steps the backend streamed, and each one goes back out as its own records.
// `stepSlots` are content indices a redacted block that followed a tool
// result arrived ahead of: it rides the metadata, but opens a step all the
// same.
function splitAssistantSteps(
  content: readonly unknown[],
  stepSlots: ReadonlySet<number>,
): AssistantStep[] {
  const steps: AssistantStep[] = [{ start: 0, parts: [] }];
  let stepParentIds: Set<string> | undefined;
  for (const [index, part] of content.entries()) {
    const type = isObject(part) ? part.type : undefined;
    const parentId = isExportedToolCall(part)
      ? getString(part, "parentId")
      : undefined;
    if (
      stepParentIds !== undefined &&
      (type === "reasoning" ||
        type === "text" ||
        stepSlots.has(index) ||
        (parentId !== undefined &&
          stepParentIds.size > 0 &&
          !stepParentIds.has(parentId)))
    ) {
      steps.push({ start: index, parts: [] });
      stepParentIds = undefined;
    }
    steps.at(-1)!.parts.push({ index, part });
    if (isExportedToolCall(part)) {
      stepParentIds ??= new Set();
      if (parentId !== undefined) stepParentIds.add(parentId);
    }
  }
  return steps;
}

// Some providers reject a blank reasoning block, but a blank one carrying a
// signature or wire id is a redacted block the provider needs back verbatim.
function isExportableReasoning(part: Record<string, unknown>): boolean {
  const text = getString(part, "text") ?? "";
  if (text.trim().length > 0) return true;
  const { encryptedValue, reasoningId } = readAgUiReasoningMeta(
    part.providerMetadata,
  );
  return !!encryptedValue?.trim() || !!reasoningId?.trim();
}

function convertAssistantMessage(
  message: NormalizedThreadMessageLike,
  converted: AgUiMessage[],
  positionedReasoning: readonly (AgUiOpaqueReasoning & { index: number })[],
  toOpaqueRecord: (entry: AgUiOpaqueReasoning) => AgUiMessage,
): void {
  const messageId = agUiWireMessageId(message);
  const contentArray = Array.isArray(message.content) ? message.content : [];
  const steps =
    typeof message.content === "string"
      ? [{ start: 0, parts: [] }]
      : splitAssistantSteps(
          contentArray,
          new Set(
            positionedReasoning
              .filter((entry) => entry.opensStep === true)
              .map((entry) => entry.index),
          ),
        );
  const stepOf = (index: number) =>
    Math.max(
      0,
      steps.findLastIndex((step) => step.start <= index),
    );
  const opaqueBySteps = steps.map(
    () => [] as (AgUiOpaqueReasoning & { index: number })[],
  );
  for (const entry of [...positionedReasoning].sort(
    (a, b) => a.index - b.index,
  ))
    opaqueBySteps[stepOf(entry.index)]!.push(entry);

  const stepRecords = steps.map((step) => {
    const toolCallParts = step.parts
      .map(({ part }) => part)
      .filter(isExportedToolCall);
    const content =
      typeof message.content === "string"
        ? message.content
        : extractText(step.parts.map(({ part }) => part));
    return {
      content,
      toolCalls: toolCallParts.map((part) => ({
        ...normalizeToolCall(part),
        part,
      })),
    };
  });
  const firstRecordStep = stepRecords.findIndex(
    (step) => step.content.length > 0 || step.toolCalls.length > 0,
  );
  // The message id goes to the record carrying its prose, as the import fold
  // keeps the id of the last record with text. A step that only called tools
  // leaves as the container a run opens for a call, under that call's id, so
  // a re-import folds it back into this message.
  const lastTextStep = stepRecords.findLastIndex(
    (step) => step.content.length > 0,
  );
  const ownerStep = lastTextStep >= 0 ? lastTextStep : firstRecordStep;
  // A step the backend addressed keeps the id it streamed the calls under,
  // unless another record of this message already goes out under it.
  const parentIdCounts = new Map<string, number>();
  const stepParentIds = stepRecords.map((step) => {
    const ids = new Set(
      step.toolCalls.flatMap(({ part }) => {
        const id = getString(part, "parentId");
        return id?.trim() ? [id] : [];
      }),
    );
    const id = ids.size === 1 ? [...ids][0]! : undefined;
    if (id !== undefined)
      parentIdCounts.set(id, (parentIdCounts.get(id) ?? 0) + 1);
    return id;
  });
  const stepParentId = (stepIndex: number) => {
    const id = stepParentIds[stepIndex];
    return id !== undefined && id !== messageId && parentIdCounts.get(id) === 1
      ? id
      : undefined;
  };

  let reasoningIndex = 0;
  for (const [stepIndex, step] of steps.entries()) {
    const { content, toolCalls } = stepRecords[stepIndex]!;
    const recordId =
      stepIndex === ownerStep || ownerStep < 0
        ? messageId
        : (stepParentId(stepIndex) ??
          (content.length === 0 && toolCalls[0] !== undefined
            ? toolCalls[0].id
            : `${messageId}:step-${stepIndex}`));

    // An AG-UI assistant record has no reasoning field, so reasoning leaves as
    // the standalone record it arrived as, ahead of the assistant it belongs
    // to. A redacted block that rode the metadata goes back to the slot it
    // arrived in among them.
    const shellIsDropped = content.length === 0 && toolCalls.length === 0;
    // A block that arrived after one of the step's calls cannot ride ahead of
    // them, so it trails the step's results, where the next step would open.
    const firstCallIndex = step.parts.find(({ part }) =>
      isExportedToolCall(part),
    )?.index;
    const trailing = opaqueBySteps[stepIndex]!.filter(
      (entry) => firstCallIndex !== undefined && entry.index > firstCallIndex,
    );
    const opaque = opaqueBySteps[stepIndex]!.filter(
      (entry) => !trailing.includes(entry),
    );
    let opaqueCursor = 0;
    const flushOpaqueBefore = (index: number) => {
      while (
        opaqueCursor < opaque.length &&
        opaque[opaqueCursor]!.index <= index
      )
        converted.push(toOpaqueRecord(opaque[opaqueCursor++]!));
    };
    for (const { index, part } of step.parts) {
      if (!isObject(part) || part.type !== "reasoning") continue;
      flushOpaqueBefore(index);
      if (!isExportableReasoning(part)) continue;
      const text = getString(part, "text") ?? "";
      const { encryptedValue, reasoningId, messageMetadata } =
        readAgUiReasoningMeta(part.providerMetadata);
      converted.push({
        // The wire id is what a signature was issued against, so it wins over
        // a synthesized one whenever the run carried it.
        id: reasoningId?.trim()
          ? reasoningId
          : shellIsDropped && firstRecordStep < 0 && reasoningIndex === 0
            ? messageId
            : `${messageId}:reasoning-${reasoningIndex}`,
        role: "reasoning",
        content: text,
        ...(encryptedValue !== undefined ? { encryptedValue } : {}),
        ...(messageMetadata ? { metadata: messageMetadata } : {}),
      });
      reasoningIndex++;
    }
    flushOpaqueBefore(Number.POSITIVE_INFINITY);

    // Some providers reject a replayed blank assistant turn, even when it carries metadata.
    if (shellIsDropped) {
      for (const entry of trailing) converted.push(toOpaqueRecord(entry));
      continue;
    }

    // A subagent's tool calls live on nested assistant messages. Before
    // subagent attribution they flattened to root and went out with this
    // assistant record as their antecedent, so the resume payload restores
    // exactly that shape: the calls join this record's toolCalls and their
    // results follow as tool records — never a tool record without its call.
    // The nested assistant content itself is backend-owned state and is not
    // re-sent.
    const nestedToolCalls: {
      id: string;
      call: AgUiToolCall;
      part: ToolCallPart;
    }[] = [];
    for (const { part } of toolCalls) {
      for (const { part: nestedToolCall } of walkToolCallTree(
        part.messages ?? [],
        { shouldDescend: isExportableNestedToolCall },
      )) {
        if (!isExportableNestedToolCall(nestedToolCall)) continue;
        nestedToolCalls.push({
          ...normalizeToolCall(nestedToolCall),
          part: nestedToolCall,
        });
      }
    }

    converted.push({
      id: recordId,
      role: "assistant",
      content,
      ...(message.name ? { name: message.name } : {}),
      ...(recordId === messageId
        ? withAgUiMessageMetadata(message.metadata)
        : {}),
      ...(toolCalls.length + nestedToolCalls.length > 0
        ? {
            toolCalls: [...toolCalls, ...nestedToolCalls].map(
              (entry) => entry.call,
            ),
          }
        : {}),
    });

    for (const { id: toolCallId, part } of toolCalls) {
      emitToolResult(toolCallId, part, converted);
    }
    for (const { id: toolCallId, part } of nestedToolCalls) {
      // A result recorded while the call's approval gate is still open must
      // not reach the backend as if the gate had been decided.
      const gateOpen =
        part.approval != null &&
        part.approval.approved === undefined &&
        part.approval.resolution === undefined;
      if (gateOpen) continue;
      emitToolResult(toolCallId, part, converted);
    }
    for (const entry of trailing) converted.push(toOpaqueRecord(entry));
  }
}

export function toAgUiMessages(
  messages: readonly ThreadMessageLike[],
): AgUiMessage[] {
  const converted: AgUiMessage[] = [];

  for (const rawMessage of messages) {
    const message: NormalizedThreadMessageLike = {
      ...rawMessage,
      id: rawMessage.id ?? generateId(),
    };
    const messageId = agUiWireMessageId(message);
    const opaqueReasoning = readOpaqueReasoning(message.metadata);
    const toOpaqueRecord = (entry: AgUiOpaqueReasoning): AgUiMessage => ({
      id: entry.id,
      role: "reasoning",
      content: "",
      encryptedValue: entry.encryptedValue,
      ...(entry.metadata ? { metadata: entry.metadata } : {}),
    });
    // Inside an assistant message, an entry that knows its content slot goes
    // back to the step it arrived in; anywhere else it leads the message.
    const positioned =
      message.role === "assistant"
        ? opaqueReasoning.filter(
            (entry): entry is AgUiOpaqueReasoning & { index: number } =>
              entry.after !== true && entry.index !== undefined,
          )
        : [];
    for (const entry of opaqueReasoning) {
      if (entry.after !== true && !positioned.includes(entry as never))
        converted.push(toOpaqueRecord(entry));
    }
    const flushTrailingOpaqueReasoning = () => {
      for (const entry of opaqueReasoning) {
        if (entry.after === true) converted.push(toOpaqueRecord(entry));
      }
    };

    if (message.role === "assistant") {
      convertAssistantMessage(message, converted, positioned, toOpaqueRecord);
      flushTrailingOpaqueReasoning();
      continue;
    }

    if (message.role === "tool") {
      convertToolMessage(message, converted);
      flushTrailingOpaqueReasoning();
      continue;
    }

    if (message.role === "user") {
      converted.push({
        id: messageId,
        role: "user",
        content: buildUserContent(message),
        ...(message.name ? { name: message.name } : {}),
        ...withAgUiMessageMetadata(message.metadata),
      });
      flushTrailingOpaqueReasoning();
      continue;
    }

    if (message.role === "system" || message.role === "developer") {
      const custom = isObject(message.metadata)
        ? message.metadata.custom
        : undefined;
      const namespaced = isObject(custom)
        ? custom[AG_UI_METADATA_NAMESPACE]
        : undefined;
      const wireRole =
        message.role === "system" &&
        isObject(namespaced) &&
        namespaced.role === "developer"
          ? ("developer" as const)
          : message.role;
      converted.push({
        id: messageId,
        role: wireRole,
        content: extractText(message.content),
        ...(message.name ? { name: message.name } : {}),
        ...withAgUiMessageMetadata(message.metadata),
      });
      flushTrailingOpaqueReasoning();
      continue;
    }

    if (message.role === "reasoning") {
      converted.push({
        id: messageId,
        role: "reasoning",
        content: extractText(message.content),
        ...withAgUiMessageMetadata(message.metadata),
      });
      flushTrailingOpaqueReasoning();
      continue;
    }

    flushTrailingOpaqueReasoning();
  }

  return converted;
}
