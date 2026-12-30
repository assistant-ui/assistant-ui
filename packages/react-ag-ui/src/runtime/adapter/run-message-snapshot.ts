import type {
  ThreadMessage,
  ToolCallMessagePart,
  ThreadAssistantMessagePart,
} from "@assistant-ui/core";
import {
  AG_UI_METADATA_NAMESPACE,
  MAX_SUBAGENT_DEPTH,
  type AgUiOpaqueReasoning,
} from "../types";
import {
  withAgUiPartMessageMetadata,
  withAgUiToolCallEncryptedValues,
} from "./conversion-metadata";
import {
  ROOT_SCOPE,
  type MessageBuffer,
  type PartOrderEntry,
  type RunMessageContext,
} from "./run-message-buffer";

type ToolApproval = NonNullable<ToolCallMessagePart["approval"]>;

type BuildContext = {
  buffer: MessageBuffer;
  showThinking: boolean;
  subagentsByParentToolCallId: Map<string, string[]>;
  reachable: Set<string>;
  approvals: ReadonlyMap<string, ToolApproval>;
  // partOrder bucketed by the scope each part renders in, so one emit walks
  // every part once however many subagents the run spawned.
  partsByScope: Map<string, { index: number; part: PartOrderEntry }[]>;
  // Present only for the root walk: the pass that builds the snapshot is also
  // the one that decides where a retracted reasoning signature anchors, so the
  // two can never disagree about what materialized.
  root?: {
    opaqueCandidates: (AgUiOpaqueReasoning & { anchor: number })[];
    lastMaterializedIndex: number;
    // partOrder indices of the root parts that made it into the snapshot, in
    // order, so an anchor can be turned into the content slot it precedes.
    materializedIndices: number[];
  };
};

function nesting(buffer: MessageBuffer): {
  subagentsByParentToolCallId: Map<string, string[]>;
  reachable: Set<string>;
} {
  if (!buffer.nestingMemo) {
    const subagentsByParentToolCallId = groupSubagentsByParent(buffer);
    buffer.nestingMemo = {
      subagentsByParentToolCallId,
      reachable: reachableSubagentRunIds(buffer, subagentsByParentToolCallId),
    };
  }
  return buffer.nestingMemo;
}

export function renderedScopeOf(buffer: MessageBuffer, scope: string): string {
  return scope === ROOT_SCOPE || nesting(buffer).reachable.has(scope)
    ? scope
    : ROOT_SCOPE;
}

function groupSubagentsByParent(buffer: MessageBuffer): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const run of buffer.subagentRuns.values()) {
    if (!run.parentToolCallId) continue;
    const list = map.get(run.parentToolCallId) ?? [];
    list.push(run.subagentRunId);
    map.set(run.parentToolCallId, list);
  }
  return map;
}

// A subagent nests under its spawning tool call only when that call is itself
// reachable from the root scope. A run with no parentToolCallId, one naming a
// call this run never saw, or one in a cycle has nowhere to hang; the visited
// set also keeps a malformed chain to one visit per run instead of branching
// at every level.
function reachableSubagentRunIds(
  buffer: MessageBuffer,
  subagentsByParentToolCallId: Map<string, string[]>,
): Set<string> {
  const reachable = new Set<string>();
  const walk = (scope: string, depth: number): void => {
    if (depth > MAX_SUBAGENT_DEPTH) return;
    for (const entry of buffer.toolCalls.values()) {
      if ((entry.subagentRunId ?? ROOT_SCOPE) !== scope) continue;
      for (const id of subagentsByParentToolCallId.get(entry.toolCallId) ??
        []) {
        if (reachable.has(id)) continue;
        reachable.add(id);
        walk(id, depth + 1);
      }
    }
  };
  walk(ROOT_SCOPE, 0);
  return reachable;
}

// Nested messages rather than a discovery hook (the shape react-langchain
// uses): ToolCallMessagePart.messages is the contract core consumers already
// walk, and SUBAGENT_STARTED.parentToolCallId names the spawning call
// outright, so the join needs no namespace scheme of its own.
function materializeSubagentMessage(
  subagentRunId: string,
  depth: number,
  ctx: BuildContext,
): ThreadMessage | undefined {
  const run = ctx.buffer.subagentRuns.get(subagentRunId);
  if (!run || depth > MAX_SUBAGENT_DEPTH) return undefined;
  const content = buildParts(subagentRunId, depth + 1, ctx);
  return {
    id: run.subagentRunId,
    role: "assistant",
    createdAt: run.createdAt,
    status: run.status,
    content,
    metadata: {
      unstable_state: null,
      unstable_annotations: [],
      unstable_data: [],
      steps: [],
      custom: {
        [AG_UI_METADATA_NAMESPACE]: {
          name: run.name,
          ...(run.description !== undefined
            ? { description: run.description }
            : {}),
          ...(run.parentSubagentRunId !== undefined
            ? { parentSubagentRunId: run.parentSubagentRunId }
            : {}),
          ...(run.result !== undefined ? { result: run.result } : {}),
          ...(run.interruptIds !== undefined
            ? { interruptIds: run.interruptIds }
            : {}),
          ...(run.errorCode !== undefined ? { errorCode: run.errorCode } : {}),
        },
      },
    },
  } as ThreadMessage;
}

function buildParts(
  scope: string,
  depth: number,
  ctx: BuildContext,
): ThreadAssistantMessagePart[] {
  const snapshot: ThreadAssistantMessagePart[] = [];
  const isRoot = scope === ROOT_SCOPE;

  for (const { index, part } of ctx.partsByScope.get(scope) ?? []) {
    const materialized = () => {
      if (isRoot && ctx.root) {
        ctx.root.lastMaterializedIndex = index;
        ctx.root.materializedIndices.push(index);
      }
    };

    if (part.kind === "tool-call") {
      const entry = ctx.buffer.toolCalls.get(part.toolCallId);
      if (!entry) continue;
      const approval = ctx.approvals.get(entry.toolCallId);
      const nestedMessages = (
        ctx.subagentsByParentToolCallId.get(entry.toolCallId) ?? []
      )
        .filter((id) => ctx.reachable.has(id))
        .map((id) => materializeSubagentMessage(id, depth, ctx))
        .filter((m): m is ThreadMessage => m !== undefined);
      const toolPart: ToolCallMessagePart = {
        type: "tool-call",
        toolCallId: entry.toolCallId,
        toolName: entry.toolCallName,
        args: (entry.parsedArgs ?? {}) as any,
        argsText: entry.argsText,
        ...(approval ? { approval } : {}),
        ...(entry.result !== undefined ? { result: entry.result } : {}),
        ...(entry.artifact !== undefined ? { artifact: entry.artifact } : {}),
        ...(entry.modelContent !== undefined
          ? { modelContent: entry.modelContent }
          : {}),
        ...(entry.isError !== undefined ? { isError: entry.isError } : {}),
        ...(entry.mcpAppResourceUri
          ? {
              mcp: {
                app: {
                  resourceUri: entry.mcpAppResourceUri,
                  ...(entry.mcpAppServerId
                    ? { serverId: entry.mcpAppServerId }
                    : {}),
                },
              },
            }
          : {}),
        ...(entry.parentMessageId ? { parentId: entry.parentMessageId } : {}),
        ...(entry.toolMessageId
          ? { unstable_toolMessageId: entry.toolMessageId }
          : {}),
        ...(entry.resultMetadata !== undefined ||
        entry.encryptedValue !== undefined ||
        entry.resultEncryptedValue !== undefined
          ? {
              providerMetadata: withAgUiPartMessageMetadata(
                withAgUiToolCallEncryptedValues(undefined, {
                  encryptedValue: entry.encryptedValue,
                  resultEncryptedValue: entry.resultEncryptedValue,
                }),
                entry.resultMetadata,
              ),
            }
          : {}),
        ...(nestedMessages.length > 0 ? { messages: nestedMessages } : {}),
      } as ToolCallMessagePart & { unstable_toolMessageId?: string };
      snapshot.push(toolPart);
      materialized();
      continue;
    }

    const rawScope =
      "subagentRunId" in part ? (part.subagentRunId ?? ROOT_SCOPE) : ROOT_SCOPE;

    if (part.kind === "reasoning") {
      if (ctx.showThinking) {
        const entry = ctx.buffer.reasoningParts.get(part.key);
        const buffer = entry?.buffer ?? "";
        const isActive =
          ctx.buffer.activeReasoningKeyByScope.get(rawScope) === part.key;
        if (buffer.length > 0 || isActive) {
          const encryptedValue = ctx.buffer.reasoningSignatures.get(part.key);
          const reasoningId = ctx.buffer.reasoningMessageIds.get(part.key);
          const meta = {
            ...(reasoningId !== undefined ? { reasoningId } : {}),
            ...(encryptedValue !== undefined ? { encryptedValue } : {}),
          };
          snapshot.push({
            type: "reasoning",
            text: buffer,
            ...(entry?.timing ? { timing: entry.timing } : {}),
            ...(Object.keys(meta).length > 0
              ? { providerMetadata: { [AG_UI_METADATA_NAMESPACE]: meta } }
              : {}),
          } as const);
          materialized();
        } else if (isRoot && ctx.root) {
          // A retracted empty block still carries transport state: without
          // a part to live on, its signature rides the message metadata,
          // matching the shape a snapshot reload produces.
          const encryptedValue = ctx.buffer.reasoningSignatures.get(part.key);
          const id = ctx.buffer.reasoningSignatureIds.get(part.key);
          if (id?.trim() && encryptedValue?.trim()) {
            ctx.root.opaqueCandidates.push({
              id,
              encryptedValue,
              ...(ctx.buffer.stepOpeningReasoning.has(part.key)
                ? { opensStep: true }
                : {}),
              anchor: index + 1,
            });
          }
        }
      }
      continue;
    }

    if (part.kind === "text") {
      const entry = ctx.buffer.textParts.get(part.key);
      if (entry && entry.buffer.trim().length > 0) {
        snapshot.push({ type: "text", text: entry.buffer } as const);
        materialized();
      }
      continue;
    }

    if (part.kind === "data") {
      snapshot.push({
        type: "data",
        name: part.name,
        data: part.value,
      });
      materialized();
      continue;
    }
  }

  return snapshot;
}

export function buildMessageSnapshot(
  message: RunMessageContext,
  approvals: ReadonlyMap<string, ToolApproval>,
) {
  const { subagentsByParentToolCallId, reachable } = nesting(message.buffer);
  const root = {
    opaqueCandidates: Array.from(
      message.buffer.hiddenSignatures,
      ([id, encryptedValue]) => ({
        id,
        encryptedValue,
        ...(message.buffer.stepOpeningReasoning.has(id)
          ? { opensStep: true }
          : {}),
        anchor: message.buffer.hiddenSignatureAnchors.get(id)!,
      }),
    ) as (AgUiOpaqueReasoning & { anchor: number })[],
    lastMaterializedIndex: -1,
    materializedIndices: [] as number[],
  };
  const partsByScope = new Map<
    string,
    { index: number; part: PartOrderEntry }[]
  >();
  for (const [index, part] of message.buffer.partOrder.entries()) {
    const rawScope =
      part.kind === "tool-call"
        ? (message.buffer.toolCalls.get(part.toolCallId)?.subagentRunId ??
          ROOT_SCOPE)
        : "subagentRunId" in part
          ? (part.subagentRunId ?? ROOT_SCOPE)
          : ROOT_SCOPE;
    const bucketScope = renderedScopeOf(message.buffer, rawScope);
    const bucket = partsByScope.get(bucketScope);
    if (bucket) bucket.push({ index, part });
    else partsByScope.set(bucketScope, [{ index, part }]);
  }
  const ctx: BuildContext = {
    subagentsByParentToolCallId,
    reachable,
    partsByScope,
    approvals,
    buffer: message.buffer,
    showThinking: message.showThinking,
    root,
  };
  const snapshot = buildParts(ROOT_SCOPE, 0, ctx);
  const { opaqueCandidates, lastMaterializedIndex, materializedIndices } = root;

  const toolMessageIds = new Set<string>();
  for (const call of message.buffer.toolCalls.values()) {
    if (call.toolMessageId) toolMessageIds.add(call.toolMessageId);
  }
  opaqueCandidates.sort((a, b) => a.anchor - b.anchor);
  const publishableOpaqueReasoning = opaqueCandidates
    .filter((entry) => {
      const collides =
        message.buffer.textParts.has(entry.id) ||
        entry.id === message.buffer.reportedServerMessageId ||
        toolMessageIds.has(entry.id);
      if (collides && !message.buffer.loggedDroppedOpaqueIds.has(entry.id)) {
        message.buffer.loggedDroppedOpaqueIds.add(entry.id);
        message.logger.debug?.(
          "[agui] aggregator dropped opaque reasoning signature: id collides with a message id",
          entry.id,
        );
      }
      return !collides;
    })
    .map(({ anchor, ...entry }) =>
      lastMaterializedIndex < anchor
        ? { ...entry, after: true }
        : {
            ...entry,
            // The content slot it arrived ahead of: joined content holds
            // several steps, and the block has to replay inside its own.
            index: materializedIndices.filter((i) => i < anchor).length,
          },
    );
  if (publishableOpaqueReasoning.length > 0)
    message.buffer.hasEmittedOpaqueReasoning = true;
  // Once an opaque entry has been published this run, the key keeps being
  // emitted (empty when withdrawn) so the namespace merge can retract it.
  const includeOpaque = message.buffer.hasEmittedOpaqueReasoning;
  return { snapshot, includeOpaque, publishableOpaqueReasoning };
}
