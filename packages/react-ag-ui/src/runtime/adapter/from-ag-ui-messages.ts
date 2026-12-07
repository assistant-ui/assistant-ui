import {
  fromThreadMessageLike,
  type MessageStatus,
  type ThreadMessage,
  type ThreadMessageLike as CoreThreadMessageLike,
} from "@assistant-ui/core";
import { getAutoStatus } from "@assistant-ui/core/internal";
import { AG_UI_METADATA_NAMESPACE, MAX_SUBAGENT_DEPTH } from "../types";
import {
  readPersistedInterrupts,
  readCustomMetadata,
  readNamespacedMetadata,
  withPendingToolCallIds,
} from "./conversion-metadata";
import { isObject, getString } from "./conversion-shared";
import { getToolCallId, extractAssistantToolCalls } from "./conversion-tools";
import {
  type FromAgUiMessagesOptions,
  convertAgUiMessages,
} from "./snapshot-records";
import {
  foldTurnRecords,
  admittedUnresolvedToolCallIds,
} from "./snapshot-turns";

const readSubagentRunId = (record: Record<string, unknown>) => {
  const runId = getString(record, "subagentRunId");
  return runId?.trim() ? runId : undefined;
};

const readToolCallIds = (record: Record<string, unknown>) =>
  extractAssistantToolCalls(record).flatMap((part) =>
    part.toolCallId ? [part.toolCallId] : [],
  );

export function fromAgUiMessages(
  messages: readonly unknown[],
  options?: FromAgUiMessagesOptions,
): CoreThreadMessageLike[] {
  return fromAgUiSnapshotMessages(messages, options);
}

/**
 * Converts AG-UI messages, nesting each subagent run's messages under the tool
 * call `SUBAGENT_STARTED.parentToolCallId` announced for it. A message's
 * `subagentRunId` names its run; a run with no announced spawning call in
 * `messages` stays in the parent thread.
 */
export function fromAgUiSnapshotMessages(
  messages: readonly unknown[],
  options?: FromAgUiMessagesOptions,
  subagentParentToolCallIds?: ReadonlyMap<string, string | undefined>,
  preservedAssistantIds?: ReadonlySet<string>,
): CoreThreadMessageLike[] {
  const records = messages.filter(isObject);
  const callOwners = new Map<string, string | undefined>();
  for (const record of records) {
    if (getString(record, "role") !== "assistant") continue;
    for (const toolCallId of readToolCallIds(record)) {
      callOwners.set(toolCallId, readSubagentRunId(record));
    }
  }

  const spawningCalls = new Map<string, string>();
  for (const record of records) {
    const runId = readSubagentRunId(record);
    if (runId === undefined || spawningCalls.has(runId)) continue;
    const toolCallId = subagentParentToolCallIds?.get(runId);
    if (toolCallId !== undefined && callOwners.has(toolCallId))
      spawningCalls.set(runId, toolCallId);
  }
  if (spawningCalls.size === 0)
    return convertAgUiMessages(messages, options, preservedAssistantIds);

  const reachesRoot = (runId: string) => {
    let current: string | undefined = runId;
    for (let depth = 0; current !== undefined; depth++) {
      const toolCallId = spawningCalls.get(current);
      if (toolCallId === undefined || depth > MAX_SUBAGENT_DEPTH) return false;
      current = callOwners.get(toolCallId);
    }
    return true;
  };
  const nestedRuns = new Set([...spawningCalls.keys()].filter(reachesRoot));

  const groups = new Map<string | undefined, unknown[]>();
  for (const record of records) {
    const ownRunId = readSubagentRunId(record);
    const answered =
      getString(record, "role") === "tool" ? getToolCallId(record) : undefined;
    const runId =
      answered !== undefined && callOwners.has(answered)
        ? callOwners.get(answered)
        : ownRunId;
    const role = getString(record, "role");
    const group =
      role !== "user" &&
      role !== "system" &&
      role !== "developer" &&
      runId !== undefined &&
      nestedRuns.has(runId)
        ? runId
        : undefined;
    const members = groups.get(group) ?? [];
    members.push(record);
    groups.set(group, members);
  }

  const runsBySpawningCall = new Map<string, string[]>();
  for (const runId of nestedRuns) {
    const toolCallId = spawningCalls.get(runId)!;
    runsBySpawningCall.set(toolCallId, [
      ...(runsBySpawningCall.get(toolCallId) ?? []),
      runId,
    ]);
  }

  const convertGroup = (group: string | undefined): CoreThreadMessageLike[] =>
    convertAgUiMessages(
      groups.get(group) ?? [],
      options,
      preservedAssistantIds,
    ).map((message) => {
      if (message.role !== "assistant" || !Array.isArray(message.content))
        return message;
      const nested: ThreadMessage[] = [];
      const content = message.content.map((part) => {
        if (part.type !== "tool-call") return part;
        const runIds = runsBySpawningCall.get(part.toolCallId);
        if (!runIds) return part;
        const subagents = runIds.map(toSubagentMessage);
        nested.push(...subagents);
        return { ...part, messages: [...(part.messages ?? []), ...subagents] };
      });
      return liftSubagentState({ ...message, content }, nested);
    });

  const toSubagentMessage = (runId: string): ThreadMessage => {
    const messages = convertGroup(runId).filter(
      (message) => message.role === "assistant",
    );
    const folded = messages
      .map((message) =>
        typeof message.content === "string"
          ? {
              ...message,
              content: message.content
                ? [{ type: "text" as const, text: message.content }]
                : [],
            }
          : message,
      )
      .reduce<CoreThreadMessageLike | undefined>(
        (merged, message) =>
          // Pending-call admission is taken from the original records below.
          // Merging lists in this fold would union ids that admission skips.
          merged ? foldTurnRecords(merged, message, false) : message,
        undefined,
      );
    const content = Array.isArray(folded?.content) ? folded.content : [];
    const pendingToolCallIds = new Set(
      messages
        .filter(
          (message) =>
            message.status?.type === "requires-action" &&
            message.status.reason === "tool-calls",
        )
        .flatMap((message) => admittedUnresolvedToolCallIds(message, true)),
    );
    const metadata = pendingToolCallIds.size
      ? withPendingToolCallIds(folded?.metadata, pendingToolCallIds)
      : folded?.metadata;
    return fromThreadMessageLike(
      {
        id: runId,
        role: "assistant",
        content,
        ...(metadata ? { metadata } : {}),
      },
      runId,
      subagentStatus(folded?.metadata, messages),
    );
  };

  return convertGroup(undefined);
}

const hasUnresolvedToolCall = (content: readonly unknown[]) =>
  content.some(
    (part) =>
      isObject(part) && part.type === "tool-call" && part.result === undefined,
  );

function subagentStatus(
  metadata: unknown,
  messages: readonly CoreThreadMessageLike[],
): MessageStatus {
  const hasInterrupt = readPersistedInterrupts(metadata) !== undefined;
  const hasPendingToolCall = messages.some(
    (message) =>
      message.status?.type === "requires-action" &&
      message.status.reason === "tool-calls",
  );
  return hasInterrupt || hasPendingToolCall
    ? getAutoStatus(false, false, hasInterrupt, hasPendingToolCall, undefined)
    : { type: "complete", reason: "unknown" };
}

/**
 * A nested run's open interrupts and unanswered calls surface on the message
 * that spawned it, as the live run does.
 */
function liftSubagentState(
  message: CoreThreadMessageLike,
  nested: readonly ThreadMessage[],
): CoreThreadMessageLike {
  const waiting = nested.filter(
    (subagent) => subagent.status?.type === "requires-action",
  );
  if (waiting.length === 0) return message;
  const interrupts = [
    ...(readPersistedInterrupts(message.metadata) ?? []),
    ...waiting.flatMap(
      (subagent) => readPersistedInterrupts(subagent.metadata) ?? [],
    ),
  ];
  const custom = readCustomMetadata(message.metadata);
  const metadata = {
    ...(isObject(message.metadata) ? message.metadata : {}),
    custom: {
      ...custom,
      [AG_UI_METADATA_NAMESPACE]: {
        ...readNamespacedMetadata(message.metadata),
        ...(interrupts.length > 0 ? { interrupts } : {}),
      },
    },
  };
  const hasInterrupt = interrupts.length > 0;
  const hasPendingToolCall =
    waiting.some(
      (subagent) =>
        subagent.status?.type === "requires-action" &&
        subagent.status.reason === "tool-calls",
    ) ||
    (Array.isArray(message.content) && hasUnresolvedToolCall(message.content));
  const pendingToolCallIds = new Set([
    ...admittedUnresolvedToolCallIds(message, false),
    ...waiting.flatMap((subagent) =>
      subagent.status?.type === "requires-action" &&
      subagent.status.reason === "tool-calls"
        ? admittedUnresolvedToolCallIds(subagent, true)
        : [],
    ),
  ]);
  return {
    ...message,
    metadata: pendingToolCallIds.size
      ? withPendingToolCallIds(metadata, pendingToolCallIds)
      : metadata,
    status: getAutoStatus(
      false,
      false,
      hasInterrupt,
      hasPendingToolCall,
      undefined,
    ),
  };
}
