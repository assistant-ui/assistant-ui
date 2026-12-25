import {
  generateId,
  type ThreadMessageLike as CoreThreadMessageLike,
  type ReasoningMessagePart,
} from "@assistant-ui/core";
import {
  applyA2uiOperations,
  surfaceToPresentToolCall,
  type A2uiState,
  type A2uiSurfaceState,
} from "@assistant-ui/generative-ui/a2ui";
import type { ReadonlyJSONObject } from "assistant-stream/utils";
import {
  AG_UI_METADATA_NAMESPACE,
  A2UI_SURFACE_ACTIVITY_TYPE,
  MCP_APPS_ACTIVITY_TYPE,
  type AgUiOpaqueReasoning,
} from "../types";
import {
  extractText,
  toUserContentLayout,
  toSnapshotAttachments,
} from "./conversion-content";
import {
  toAgUiWireMetadata,
  toSnapshotCustom,
  readPersistedInterrupts,
  readOpaqueReasoning,
  withOpaqueReasoning,
} from "./conversion-metadata";
import { isObject, getString } from "./conversion-shared";
import {
  type ToolCallPart,
  extractAssistantToolCalls,
  applyToolResult,
} from "./conversion-tools";
import { foldSnapshotTurns } from "./snapshot-turns";
import { projectAgUiToolApprovals } from "./tool-approval";

export type FromAgUiMessagesOptions = {
  /**
   * Whether to convert `reasoning` messages into visible reasoning parts.
   * Matches the `showThinking` option of `useAgUiRuntime`. Defaults to `true`.
   */
  showThinking?: boolean;
  /**
   * Whether to join every run of adjacent assistant records into one message,
   * for a backend whose history splits one turn across records with ids of
   * their own. The merged message keeps the id of the record carrying the
   * answer, with the parts in wire order. Records that belong to separate runs
   * are joined too when no user message separates them. Matches the
   * `joinAdjacentAssistantMessages` option of `useAgUiRuntime`. Defaults to
   * `false`.
   */
  joinAdjacentAssistantMessages?: boolean;
};

function toAssistantSnapshotMessage(
  rawMessage: Record<string, unknown>,
): CoreThreadMessageLike {
  const text = extractText(rawMessage.content);
  const custom = toSnapshotCustom(rawMessage.metadata);
  const interrupts = readPersistedInterrupts({ custom });
  const restoredToolCalls = extractAssistantToolCalls(rawMessage);
  const approvals = projectAgUiToolApprovals(
    interrupts,
    new Set(
      restoredToolCalls
        .map((part) => part.toolCallId)
        .filter((id): id is string => !!id),
    ),
  );
  const toolCallParts = restoredToolCalls.map((part) => {
    const approval = part.toolCallId
      ? approvals.get(part.toolCallId)
      : undefined;
    return approval ? { ...part, approval } : part;
  });
  const assistantContent = [
    ...(text.length > 0 ? [{ type: "text" as const, text }] : []),
    ...toolCallParts,
  ];
  const messageName = getString(rawMessage, "name");
  const namespaced = isObject(custom[AG_UI_METADATA_NAMESPACE])
    ? { ...custom[AG_UI_METADATA_NAMESPACE] }
    : {};
  if (interrupts) namespaced.interrupts = interrupts;
  else delete namespaced.interrupts;
  const messageCustom = { ...custom };
  if (Object.keys(namespaced).length > 0) {
    messageCustom[AG_UI_METADATA_NAMESPACE] = namespaced;
  } else {
    delete messageCustom[AG_UI_METADATA_NAMESPACE];
  }
  return {
    id: getString(rawMessage, "id") ?? generateId(),
    role: "assistant",
    content: assistantContent.length > 0 ? assistantContent : "",
    ...(messageName !== undefined ? { name: messageName } : {}),
    ...(Object.keys(messageCustom).length > 0
      ? { metadata: { custom: messageCustom } }
      : {}),
  };
}

function toUserOrSystemSnapshotMessage(
  role: "user" | "system" | "developer",
  rawMessage: Record<string, unknown>,
): CoreThreadMessageLike {
  const messageName = getString(rawMessage, "name");
  const { fileSourceParts, textParts } =
    role === "user"
      ? toUserContentLayout(rawMessage.content)
      : { fileSourceParts: [], textParts: [] };
  const custom = toSnapshotCustom(rawMessage.metadata, {
    ...(role === "developer" ? { role: "developer" } : {}),
    ...(fileSourceParts.length > 0 ? { fileSourceParts } : {}),
    ...(textParts.length > 0 ? { textParts } : {}),
  });
  const attachments =
    role === "user" ? toSnapshotAttachments(rawMessage.content) : [];
  return {
    id: getString(rawMessage, "id") ?? generateId(),
    // The internal message model has no developer role; it rides as a system
    // message with its wire role kept in metadata so the export restores it.
    role: role === "developer" ? "system" : role,
    content: extractText(rawMessage.content),
    ...(messageName !== undefined ? { name: messageName } : {}),
    ...(attachments.length > 0 ? { attachments } : {}),
    ...(Object.keys(custom).length > 0 ? { metadata: { custom } } : {}),
  };
}

function attachA2uiSurfaces(
  message: CoreThreadMessageLike,
  state: A2uiState,
): CoreThreadMessageLike {
  const a2uiParts: ToolCallPart[] = [];
  for (const [surfaceId, surface] of state) {
    const { toolCall } = surfaceToPresentToolCall(surfaceId, surface);
    if (!toolCall) continue;
    a2uiParts.push({
      type: "tool-call",
      ...toolCall,
    });
  }

  const content = Array.isArray(message.content) ? message.content : [];
  const preserved = content.filter(
    (part) =>
      !(
        isObject(part) &&
        part.type === "tool-call" &&
        typeof part.toolCallId === "string" &&
        part.toolCallId.startsWith("a2ui:")
      ),
  );
  return { ...message, content: [...preserved, ...a2uiParts] };
}

export function convertAgUiMessages(
  messages: readonly unknown[],
  options?: FromAgUiMessagesOptions,
  preservedAssistantIds?: ReadonlySet<string>,
): CoreThreadMessageLike[] {
  const showThinking = options?.showThinking ?? true;
  const joinAdjacentAssistantMessages =
    options?.joinAdjacentAssistantMessages ?? false;
  const converted: CoreThreadMessageLike[] = [];
  const a2uiBuckets = new Map<string, A2uiState>();
  const a2uiBucketOwnerIndices = new Map<string, number>();
  const activityParts = new Map<
    string,
    { ownerIndex: number; part: { type: "data"; name: string; data: unknown } }
  >();
  // A zero-data-retention run carries its payload in encryptedValue with no
  // readable content, so the record has no part to become and rides on the
  // neighbouring message instead of being dropped. The anchor is the index the
  // next pushed message will occupy, which is where it sat on the wire.
  const opaqueReasoning: (AgUiOpaqueReasoning & { anchor: number })[] = [];
  // A reasoning record belongs to the assistant record that follows it, which is
  // the binding the export writes and the one the reference integrations read
  // back. Holding it until that assistant arrives rebuilds the pair as the
  // single message the live run produced.
  const pendingReasoning: {
    id: string | undefined;
    part: ReasoningMessagePart;
  }[] = [];

  const flushPendingReasoning = () => {
    for (const { id, part } of pendingReasoning) {
      converted.push({
        id: id ?? generateId(),
        role: "assistant",
        content: [part],
      });
    }
    pendingReasoning.length = 0;
  };

  const withPendingReasoning = (
    message: CoreThreadMessageLike,
  ): CoreThreadMessageLike => {
    if (pendingReasoning.length === 0) return message;
    const parts = pendingReasoning.map(({ part }) => part);
    pendingReasoning.length = 0;
    return {
      ...message,
      content: [
        ...parts,
        ...(Array.isArray(message.content) ? message.content : []),
      ],
    };
  };

  // Whether the last record that was not reasoning is a tool result: a
  // redacted block after one opens the step that answered it.
  let followsToolResult = false;
  for (const rawMessage of messages) {
    if (!isObject(rawMessage)) continue;
    const role = getString(rawMessage, "role");
    if (!role) continue;
    const opensStep = followsToolResult;
    if (role === "tool") followsToolResult = true;
    else if (
      role === "assistant" ||
      role === "user" ||
      role === "system" ||
      role === "developer"
    )
      followsToolResult = false;

    if (role === "tool") {
      flushPendingReasoning();
      applyToolResult(rawMessage, converted);
      continue;
    }

    if (role === "activity") {
      const activityType = getString(rawMessage, "activityType");
      if (activityType === undefined || activityType === MCP_APPS_ACTIVITY_TYPE)
        continue;

      // A surface belongs to the turn that painted it, and held reasoning is a
      // nearer antecedent than the previous turn's assistant record, so it is
      // released here rather than folded past this record.
      flushPendingReasoning();

      let ownerIndex = -1;
      for (let i = converted.length - 1; i >= 0; i--) {
        const candidate = converted[i];
        if (candidate && candidate.role === "assistant") {
          ownerIndex = i;
          break;
        }
      }
      if (ownerIndex === -1) continue;

      const owner = converted[ownerIndex]!;
      if (activityType !== A2UI_SURFACE_ACTIVITY_TYPE) {
        const bucketKey =
          getString(rawMessage, "id") ?? `agui-activity:${activityType}`;
        const part = {
          type: "data" as const,
          name: `agui-activity/${activityType}`,
          data: rawMessage.content,
        };
        const existing = activityParts.get(bucketKey);
        const existingOwner = existing && converted[existing.ownerIndex];
        const existingIndex =
          existingOwner && Array.isArray(existingOwner.content)
            ? existingOwner.content.indexOf(existing.part)
            : -1;
        if (existing && existingOwner && existingIndex !== -1) {
          const content = [...(existingOwner.content as unknown[])];
          content[existingIndex] = part;
          converted[existing.ownerIndex] = {
            ...existingOwner,
            content: content as typeof existingOwner.content,
          };
          activityParts.set(bucketKey, {
            ownerIndex: existing.ownerIndex,
            part,
          });
          continue;
        }

        const content = Array.isArray(owner.content) ? owner.content : [];
        activityParts.set(bucketKey, { ownerIndex, part });
        converted[ownerIndex] = {
          ...owner,
          content: [...content, part],
        };
        continue;
      }

      const activityContent = isObject(rawMessage.content)
        ? (rawMessage.content as Record<string, unknown>)
        : null;
      const operations = activityContent?.["a2ui_operations"];
      if (!Array.isArray(operations)) continue;
      const rawId = getString(rawMessage, "id");
      const bucketKey = rawId ?? "a2ui:anonymous";
      const existingOwnerIndex =
        rawId !== undefined ? a2uiBucketOwnerIndices.get(bucketKey) : undefined;
      const targetOwnerIndex =
        existingOwnerIndex !== undefined && converted[existingOwnerIndex]
          ? existingOwnerIndex
          : ownerIndex;
      const targetOwner = converted[targetOwnerIndex]!;
      const { state } = applyA2uiOperations(new Map(), operations);
      a2uiBuckets.delete(bucketKey);
      a2uiBucketOwnerIndices.delete(bucketKey);
      a2uiBuckets.set(bucketKey, state);
      a2uiBucketOwnerIndices.set(bucketKey, targetOwnerIndex);

      const ownerState = new Map<string, A2uiSurfaceState>();
      for (const [candidateBucketKey, candidateState] of a2uiBuckets) {
        if (a2uiBucketOwnerIndices.get(candidateBucketKey) !== targetOwnerIndex)
          continue;
        for (const [surfaceId, surface] of candidateState) {
          ownerState.set(surfaceId, surface);
        }
      }
      converted[targetOwnerIndex] = attachA2uiSurfaces(targetOwner, ownerState);
      continue;
    }

    if (role === "assistant") {
      converted.push(
        withPendingReasoning(toAssistantSnapshotMessage(rawMessage)),
      );
      continue;
    }

    if (role === "reasoning") {
      const text = extractText(rawMessage.content);
      const encryptedValue = getString(rawMessage, "encryptedValue");
      const messageMetadata = toAgUiWireMetadata(rawMessage.metadata);
      if (text.trim().length === 0) {
        // showThinking hides reasoning; this record is never rendered anyway,
        // and dropping it would deny the provider the payload it needs to
        // accept the next run.
        const opaqueId = getString(rawMessage, "id");
        if (opaqueId?.trim() && encryptedValue?.trim()) {
          // The anchor counts materialized messages, so anything still held
          // takes its own slot rather than folding past this record.
          flushPendingReasoning();
          opaqueReasoning.push({
            id: opaqueId,
            encryptedValue,
            ...(messageMetadata ? { metadata: messageMetadata } : {}),
            ...(opensStep ? { opensStep: true } : {}),
            anchor: converted.length,
          });
        }
        continue;
      }
      // Gate visible reasoning on showThinking so a cold reload matches the
      // live run: the aggregator never stores reasoning parts when it is off.
      // A signature on a hidden record is still transport state, so it is kept
      // opaque rather than discarded with the text.
      if (!showThinking) {
        const hiddenId = getString(rawMessage, "id");
        if (hiddenId?.trim() && encryptedValue?.trim()) {
          opaqueReasoning.push({
            id: hiddenId,
            encryptedValue,
            ...(messageMetadata ? { metadata: messageMetadata } : {}),
            ...(opensStep ? { opensStep: true } : {}),
            anchor: converted.length,
          });
        }
        continue;
      }
      const rawReasoningId = getString(rawMessage, "id");
      // A blank id still wins over a synthesized one on export, which would put
      // an unaddressable record on the wire.
      const reasoningId = rawReasoningId?.trim() ? rawReasoningId : undefined;
      // The fold costs the record its own message id, so it rides the part
      // instead: the export re-emits each block under the id it arrived with.
      const meta = {
        ...(reasoningId !== undefined ? { reasoningId } : {}),
        ...(encryptedValue !== undefined ? { encryptedValue } : {}),
        ...(messageMetadata
          ? { messageMetadata: messageMetadata as ReadonlyJSONObject }
          : {}),
      };
      pendingReasoning.push({
        id: reasoningId,
        part: {
          type: "reasoning",
          text,
          ...(Object.keys(meta).length > 0
            ? { providerMetadata: { [AG_UI_METADATA_NAMESPACE]: meta } }
            : {}),
        },
      });
      continue;
    }

    if (role === "user" || role === "system" || role === "developer") {
      flushPendingReasoning();
      converted.push(toUserOrSystemSnapshotMessage(role, rawMessage));
    }
  }

  flushPendingReasoning();

  for (const { anchor, ...entry } of opaqueReasoning) {
    // Nothing followed it on the wire, so it trails the last message instead.
    const trailing = anchor >= converted.length;
    const index = trailing ? converted.length - 1 : anchor;
    const target = converted[index];
    if (!target) continue;
    converted[index] = withOpaqueReasoning(target, [
      ...readOpaqueReasoning(target.metadata),
      ...(trailing ? [{ ...entry, after: true }] : [entry]),
    ]);
  }

  return foldSnapshotTurns(
    converted,
    joinAdjacentAssistantMessages,
    preservedAssistantIds,
  );
}
