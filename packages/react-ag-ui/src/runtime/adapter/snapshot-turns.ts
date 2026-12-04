import type { ThreadMessageLike as CoreThreadMessageLike } from "@assistant-ui/core";
import { getAutoStatus, walkToolCallTree } from "@assistant-ui/core/internal";
import { AG_UI_METADATA_NAMESPACE, type AgUiCustomMetadata } from "../types";
import {
  readPersistedInterrupts,
  readPersistedPendingToolCallIds,
  readOpaqueReasoning,
  readCustomMetadata,
  readNamespacedMetadata,
} from "./conversion-metadata";
import { isObject, getString } from "./conversion-shared";

// A tool call that arrives without a `parentMessageId` has no record to join, so
// the client opens one keyed by the call id. An assistant record whose own id is
// a call it carries is that container: an id the client invented for the call
// rather than a boundary an agent drew. The prose of the turn lands in records
// of its own on either side of it, and nothing on the wire binds them to the
// run that produced them.
function isSyntheticToolCallContainer(message: CoreThreadMessageLike): boolean {
  if (message.role !== "assistant" || !Array.isArray(message.content))
    return false;
  let carriesOwnId = false;
  for (const part of message.content) {
    if (!isObject(part)) continue;
    // The container is opened empty, so text on the record means an agent
    // addressed it and the id is one it chose.
    if (part.type === "text") return false;
    if (
      part.type === "tool-call" &&
      getString(part, "toolCallId") === message.id
    ) {
      carriesOwnId = true;
    }
  }
  return carriesOwnId;
}

function carriesPart(message: CoreThreadMessageLike, type: string): boolean {
  return (
    Array.isArray(message.content) &&
    message.content.some((part) => isObject(part) && part.type === type)
  );
}

function carriesText(message: CoreThreadMessageLike): boolean {
  return carriesPart(message, "text");
}

// A container joins the assistant record ahead of it when that record holds
// prose or calls of the turn. A released reasoning record holds neither: its
// part leaves the export under the record's own id, so a message merged under
// that id would put two records with one id on the wire.
function opensTurn(message: CoreThreadMessageLike): boolean {
  return (
    message.role === "assistant" &&
    (carriesText(message) || carriesPart(message, "tool-call"))
  );
}

// The parts of the answer fold onto the container ahead of them. A record
// carrying a tool call an agent addressed is a boundary of its own and keeps
// its message.
function answersToolCallContainer(message: CoreThreadMessageLike): boolean {
  if (message.role !== "assistant" || !Array.isArray(message.content))
    return false;
  if (message.content.length === 0) return false;
  return !message.content.some(
    (part) => isObject(part) && part.type === "tool-call",
  );
}

export function foldTurnRecords(
  previous: CoreThreadMessageLike,
  message: CoreThreadMessageLike,
  mergePendingToolCallIds: boolean,
): CoreThreadMessageLike {
  const interrupts = [
    ...(readPersistedInterrupts(previous.metadata) ?? []),
    ...(readPersistedInterrupts(message.metadata) ?? []),
  ];
  // An entry keeps the content slot it arrived ahead of, so the export puts
  // it back in its own step: one that rode the record behind the turn's
  // calls opens the step that answered them, and one that trailed the
  // earlier record now sits ahead of the content joined after it.
  const offset = Array.isArray(previous.content) ? previous.content.length : 0;
  const opaqueReasoning = [
    ...readOpaqueReasoning(previous.metadata).map(({ after, ...entry }) =>
      after ? { ...entry, index: offset } : entry,
    ),
    ...readOpaqueReasoning(message.metadata).map((entry) =>
      entry.after ? entry : { ...entry, index: offset + (entry.index ?? 0) },
    ),
  ];
  const previousPending = readPersistedPendingToolCallIds(previous.metadata);
  const messagePending = readPersistedPendingToolCallIds(message.metadata);
  const pendingToolCallIds =
    !mergePendingToolCallIds ||
    (previousPending === undefined && messagePending === undefined)
      ? []
      : [
          ...admittedUnresolvedToolCallIds(previous, false),
          ...admittedUnresolvedToolCallIds(message, false),
        ];
  const namespaced = {
    ...readNamespacedMetadata(previous.metadata),
    ...readNamespacedMetadata(message.metadata),
    ...(interrupts.length > 0 ? { interrupts } : {}),
    ...(pendingToolCallIds.length > 0 ? { pendingToolCallIds } : {}),
    ...(opaqueReasoning.length > 0 ? { opaqueReasoning } : {}),
  } satisfies AgUiCustomMetadata & Record<string, unknown>;
  const custom = {
    ...readCustomMetadata(previous.metadata),
    ...readCustomMetadata(message.metadata),
    ...(Object.keys(namespaced).length > 0
      ? { [AG_UI_METADATA_NAMESPACE]: namespaced }
      : {}),
  };
  const metadata = {
    ...(isObject(previous.metadata) ? previous.metadata : {}),
    ...(isObject(message.metadata) ? message.metadata : {}),
    ...(Object.keys(custom).length > 0 ? { custom } : {}),
  };
  return {
    ...previous,
    ...message,
    // A container's id names a call rather than the turn, so the record the
    // agent addressed its prose to wins: that is the id the next run has to
    // carry for the agent to recognize the message it wrote.
    id: carriesText(message) ? message.id : previous.id,
    content: [
      ...(Array.isArray(previous.content) ? previous.content : []),
      ...(Array.isArray(message.content) ? message.content : []),
    ],
    ...(Object.keys(metadata).length > 0 ? { metadata } : {}),
  } as CoreThreadMessageLike;
}

export function admittedUnresolvedToolCallIds(
  message: CoreThreadMessageLike,
  includeNested: boolean,
): string[] {
  if (message.role !== "assistant" || !Array.isArray(message.content))
    return [];
  const listed = readPersistedPendingToolCallIds(message.metadata);
  if (listed) return listed;
  return message.content.flatMap((part) => {
    if (part.type !== "tool-call") return [];
    const calls = includeNested
      ? [
          part,
          ...Array.from(
            walkToolCallTree(part.messages ?? []),
            ({ part }) => part,
          ),
        ]
      : [part];
    return calls.flatMap((call) =>
      call.result === undefined && call.toolCallId ? [call.toolCallId] : [],
    );
  });
}

export function foldSnapshotTurns(
  converted: readonly CoreThreadMessageLike[],
  joinAdjacentAssistantMessages: boolean,
  preservedAssistantIds?: ReadonlySet<string>,
): CoreThreadMessageLike[] {
  // A turn that called a tool without addressing a record sits on the wire as
  // a container beside the records around it, which the live run renders as
  // one message: the container joins the assistant record ahead of it, and
  // what follows a container joins it until the turn carries text, where a
  // further text record opens a message of its own as it does live. An app
  // that knows its backend splits a turn across records it named itself opts
  // into joining every assistant record that follows one opening a turn.
  const folded: CoreThreadMessageLike[] = [];
  for (const message of converted) {
    const previous = folded[folded.length - 1];
    const foldedId = carriesText(message) ? message.id : previous?.id;
    const dropsPreservedAssistantId =
      joinAdjacentAssistantMessages &&
      [previous?.id, message.id].some(
        (id) =>
          id !== undefined && id !== foldedId && preservedAssistantIds?.has(id),
      );
    if (
      previous !== undefined &&
      !dropsPreservedAssistantId &&
      (isSyntheticToolCallContainer(message)
        ? opensTurn(previous)
        : (isSyntheticToolCallContainer(previous) &&
            answersToolCallContainer(message)) ||
          (joinAdjacentAssistantMessages &&
            message.role === "assistant" &&
            opensTurn(previous)))
    ) {
      folded[folded.length - 1] = foldTurnRecords(
        previous,
        message,
        joinAdjacentAssistantMessages,
      );
      continue;
    }
    folded.push(message);
  }

  for (let i = 0; i < folded.length; i++) {
    const message = folded[i]!;
    if (message.role !== "assistant") continue;

    const hasInterrupt =
      readPersistedInterrupts(message.metadata) !== undefined;
    const pendingToolCallIds = readPersistedPendingToolCallIds(
      message.metadata,
    );
    const hasPendingToolCall =
      Array.isArray(message.content) &&
      message.content.some(
        (part) =>
          isObject(part) &&
          part.type === "tool-call" &&
          part.result === undefined &&
          (pendingToolCallIds === undefined ||
            pendingToolCallIds.includes(getString(part, "toolCallId") ?? "")),
      );

    if (hasInterrupt || hasPendingToolCall) {
      folded[i] = {
        ...message,
        status: getAutoStatus(
          false,
          false,
          hasInterrupt,
          hasPendingToolCall,
          undefined,
        ),
      };
    }
  }

  return folded;
}
