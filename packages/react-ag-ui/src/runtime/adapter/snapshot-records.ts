import {
  generateId,
  type ThreadMessageLike as CoreThreadMessageLike,
  type ReasoningMessagePart,
} from "@assistant-ui/core";
import {
  applyA2uiOperations,
  surfaceToPresentToolCall,
  type A2uiState,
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
import {
  a2uiBucketKey,
  mergeA2uiBuckets,
  replaceA2uiBucket,
} from "./run-message-buffer";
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
  const a2uiOwners = new Map<string, number>();
  const a2uiBuckets = new Map<number, Map<string, A2uiState>>();
  const pendingA2ui = new Set<number>();
  const activityParts = new Map<
    string,
    { ownerIndex: number; part: { type: "data"; name: string; data: unknown } }
  >();
  type ActivityDataPart = { type: "data"; name: string; data: unknown };
  // Activities seen after a turn boundary and before that turn's first
  // assistant record, in arrival order, until an assistant record claims them.
  const deferredActivityParts = new Map<string, ActivityDataPart>();
  const deferredA2uiBuckets = new Map<string, A2uiState>();

  const replacePlacedActivityPart = (
    bucketKey: string,
    part: ActivityDataPart,
  ) => {
    const existing = activityParts.get(bucketKey);
    const existingOwner = existing && converted[existing.ownerIndex];
    const existingIndex =
      existingOwner && Array.isArray(existingOwner.content)
        ? existingOwner.content.indexOf(existing.part)
        : -1;
    if (!existing || !existingOwner || existingIndex === -1) return false;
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
    return true;
  };

  const claimDeferredActivities = () => {
    if (deferredActivityParts.size === 0 && deferredA2uiBuckets.size === 0)
      return;
    let ownerIndex = -1;
    for (let i = converted.length - 1; i >= 0; i--) {
      const candidate = converted[i];
      if (!candidate) continue;
      if (candidate.role === "user" || candidate.role === "system") break;
      if (candidate.role === "assistant") {
        ownerIndex = i;
        break;
      }
    }
    if (ownerIndex === -1) return;
    if (deferredActivityParts.size > 0) {
      const owner = converted[ownerIndex]!;
      const content = Array.isArray(owner.content) ? owner.content : [];
      const parts = [...deferredActivityParts.values()];
      for (const [bucketKey, part] of deferredActivityParts) {
        activityParts.set(bucketKey, { ownerIndex, part });
      }
      converted[ownerIndex] = {
        ...owner,
        content: [...content, ...parts],
      };
      deferredActivityParts.clear();
    }
    if (deferredA2uiBuckets.size > 0) {
      let buckets = a2uiBuckets.get(ownerIndex);
      if (!buckets) {
        buckets = new Map();
        a2uiBuckets.set(ownerIndex, buckets);
      }
      for (const [bucketKey, state] of deferredA2uiBuckets) {
        a2uiOwners.set(bucketKey, ownerIndex);
        replaceA2uiBucket(buckets, bucketKey, state);
      }
      pendingA2ui.add(ownerIndex);
      deferredA2uiBuckets.clear();
    }
  };

  const dropDeferredActivities = () => {
    deferredActivityParts.clear();
    deferredA2uiBuckets.clear();
  };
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

  // Tool results can target a panel and ordinary activities append after it.
  const flushPendingA2ui = () => {
    for (const index of pendingA2ui) {
      converted[index] = attachA2uiSurfaces(
        converted[index]!,
        mergeA2uiBuckets(a2uiBuckets.get(index)!),
      );
    }
    pendingA2ui.clear();
  };

  const flushPendingReasoning = () => {
    for (const { id, part } of pendingReasoning) {
      converted.push({
        id: id ?? generateId(),
        role: "assistant",
        content: [part],
      });
    }
    const released = pendingReasoning.length > 0;
    pendingReasoning.length = 0;
    if (released) claimDeferredActivities();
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
      flushPendingA2ui();
      applyToolResult(rawMessage, converted);
      claimDeferredActivities();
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

      // An activity that arrives before its turn's assistant record (a
      // progress snapshot ahead of the first text, say) belongs to the
      // assistant that follows it, not to the previous turn's assistant
      // across the user message, so the search stops at a turn boundary and
      // the activity waits for the assistant record that follows.
      let ownerIndex = -1;
      for (let i = converted.length - 1; i >= 0; i--) {
        const candidate = converted[i];
        if (!candidate) continue;
        if (candidate.role === "user" || candidate.role === "system") break;
        if (candidate.role === "assistant") {
          ownerIndex = i;
          break;
        }
      }

      if (activityType !== A2UI_SURFACE_ACTIVITY_TYPE) {
        flushPendingA2ui();
        const bucketKey =
          getString(rawMessage, "id") ?? `agui-activity:${activityType}`;
        const part = {
          type: "data" as const,
          name: `agui-activity/${activityType}`,
          data: rawMessage.content,
        };
        if (ownerIndex === -1) {
          const placed = activityParts.get(bucketKey);
          if (placed && !deferredActivityParts.has(bucketKey)) {
            replacePlacedActivityPart(bucketKey, part);
          } else {
            deferredActivityParts.set(bucketKey, part);
          }
          continue;
        }
        const owner = converted[ownerIndex]!;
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
      const activityId = getString(rawMessage, "id");
      if (ownerIndex === -1 && activityId === undefined) {
        // Without an id the bucket is keyed by its owner, which is not known
        // yet; such a surface keeps the earlier behavior of needing an owner.
        continue;
      }
      const bucketKey = a2uiBucketKey(
        getString(rawMessage, "subagentRunId"),
        activityId ?? ownerIndex,
      );
      if (ownerIndex === -1 && !a2uiOwners.has(bucketKey)) {
        const { state } = applyA2uiOperations(new Map(), operations);
        deferredA2uiBuckets.set(bucketKey, state);
        continue;
      }
      const targetOwnerIndex = a2uiOwners.get(bucketKey) ?? ownerIndex;
      deferredA2uiBuckets.delete(bucketKey);
      a2uiOwners.set(bucketKey, targetOwnerIndex);
      let buckets = a2uiBuckets.get(targetOwnerIndex);
      if (!buckets) {
        buckets = new Map();
        a2uiBuckets.set(targetOwnerIndex, buckets);
      }
      const { state } = applyA2uiOperations(new Map(), operations);
      replaceA2uiBucket(buckets, bucketKey, state);
      pendingA2ui.add(targetOwnerIndex);
      continue;
    }

    if (role === "assistant") {
      converted.push(
        withPendingReasoning(toAssistantSnapshotMessage(rawMessage)),
      );
      claimDeferredActivities();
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
      // Released reasoning above claims them; otherwise the turn they belong
      // to ends here with no assistant record, as before.
      dropDeferredActivities();
      converted.push(toUserOrSystemSnapshotMessage(role, rawMessage));
    }
  }

  flushPendingReasoning();
  flushPendingA2ui();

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
