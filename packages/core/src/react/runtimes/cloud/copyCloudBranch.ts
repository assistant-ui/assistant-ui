import {
  CloudAPIError,
  type CloudMessagePersistence,
  listThreadMessagePages,
} from "assistant-cloud";
import type { ThreadMessage } from "../../../types";
import type { Unstable_ToolInteractionLog } from "../../../types/message";
import { mergeToolInteractionLogs } from "../../../runtime/utils/tool-interactions";
import { auiV0DecodeSafely, auiV0Encode } from "./auiV0";
import { tryGetKeyedThreadListItem } from "../keyedThreadListItem";
import type { CloudHistoryScope, CloudScopeContext } from "./CloudHistoryScope";

type CopiedThread = {
  stored: Set<string>;
  refused: Set<string>;
  closed: boolean;
  interactions: Map<string, Unstable_ToolInteractionLog>;
};

const RETRIED_COPY_STATUSES = new Set([401, 403, 408, 429]);
// The thread is gone, or its end user may not write this month.
const THREAD_REFUSAL_STATUSES = new Set([402, 404]);

const isRefusedCopy = (error: unknown): error is CloudAPIError =>
  error instanceof CloudAPIError &&
  error.status >= 400 &&
  error.status < 500 &&
  !RETRIED_COPY_STATUSES.has(error.status);

export function createCloudBranchCopy(scope: CloudHistoryScope) {
  const copiedThreads = new WeakMap<
    CloudMessagePersistence,
    Map<string, Promise<CopiedThread>>
  >();
  const copyQueues = new WeakMap<
    CloudMessagePersistence,
    Map<string, Promise<void>>
  >();

  async function copyBranch(
    context: CloudScopeContext,
    remoteId: string,
    branch: readonly ThreadMessage[],
    messageIds: readonly string[],
  ): Promise<void> {
    let inventories = copiedThreads.get(context.persistence);
    if (!inventories) {
      inventories = new Map();
      copiedThreads.set(context.persistence, inventories);
    }
    let inventory = inventories.get(remoteId);
    if (!inventory) {
      inventory = (async (): Promise<CopiedThread> => {
        const copied: CopiedThread = {
          stored: new Set(),
          refused: new Set(),
          closed: false,
          interactions: new Map(),
        };
        scope.assertCurrent(context);
        for await (const page of listThreadMessagePages(
          context.cloud.threads.messages,
          remoteId,
        )) {
          scope.assertCurrent(context);
          for (const row of page.messages) {
            if (!row.external_id || row.format !== "aui/v0") continue;
            copied.stored.add(row.external_id);
            context.persistence.record(row.external_id, row.id);
            const decoded = auiV0DecodeSafely(
              row as typeof row & { format: "aui/v0" },
            );
            for (const part of decoded?.message.content ?? []) {
              if (part.type !== "tool-call") continue;
              const merged = mergeToolInteractionLogs(
                copied.interactions.get(part.toolCallId),
                part.unstable_interactions,
              );
              if (merged) copied.interactions.set(part.toolCallId, merged);
            }
          }
        }
        return copied;
      })();
      inventories.set(remoteId, inventory);
    }

    let copied: CopiedThread;
    try {
      copied = await inventory;
    } catch (error) {
      if (inventories.get(remoteId) === inventory) {
        inventories.delete(remoteId);
      }
      throw error;
    }
    if (copied.closed) return;

    const eligible = branch.filter(
      (message) => message.id.length > 0 && message.id.length <= 255,
    );
    const changed = new Set(messageIds);
    let next = 0;
    let parent: string | undefined;
    for (let index = 0; index < eligible.length; index++) {
      if (!changed.has(eligible[index]!.id)) continue;
      for (; next <= index; next++) {
        const message = eligible[next]!;
        if (
          next !== index &&
          (copied.stored.has(message.id) || copied.refused.has(message.id))
        ) {
          if (copied.stored.has(message.id)) parent = message.id;
          continue;
        }
        const encoded = auiV0Encode(message);
        const content = {
          ...encoded,
          content: encoded.content.map((part) => {
            if (part.type !== "tool-call") return part;
            const interactions = mergeToolInteractionLogs(
              copied.interactions.get(part.toolCallId),
              part.unstable_interactions,
            );
            return {
              ...part,
              ...(interactions
                ? { unstable_interactions: interactions }
                : undefined),
            };
          }),
        };
        let message_id: string;
        try {
          scope.assertCurrent(context);
          ({ message_id } = await context.cloud.threads.messages.create(
            remoteId,
            {
              parent_id: null,
              format: "aui/v0",
              content,
              external_id: message.id,
              ...(parent ? { parent_external_id: parent } : undefined),
            },
          ));
          scope.assertCurrent(context);
        } catch (error) {
          if (!isRefusedCopy(error)) throw error;
          // Two refusals before any accepted message mean the cloud takes none of the thread, as a server without external ids does; one alone may be an oversized first message.
          if (
            THREAD_REFUSAL_STATUSES.has(error.status) ||
            (copied.stored.size === 0 && copied.refused.size > 0)
          ) {
            copied.closed = true;
            console.warn(
              `[assistant-ui] The cloud refused copies to thread ${remoteId}; the dashboard shows the conversation as far as it was copied.`,
              error,
            );
            return;
          }
          copied.refused.add(message.id);
          console.warn(
            `[assistant-ui] The cloud refused the copy of message ${message.id}; the dashboard shows the conversation without it.`,
            error,
          );
          continue;
        }
        copied.stored.add(message.id);
        copied.refused.delete(message.id);
        parent = message.id;
        context.persistence.record(message.id, message_id);
        for (const part of content.content) {
          if (part.type === "tool-call" && part.unstable_interactions) {
            copied.interactions.set(
              part.toolCallId,
              part.unstable_interactions,
            );
          }
        }
      }
    }
  }

  return async (
    branch: readonly ThreadMessage[],
    messageIds: readonly string[],
  ): Promise<void> => {
    if (messageIds.length === 0) return;

    const threadListItem = tryGetKeyedThreadListItem(scope.aui);
    if (!threadListItem) {
      throw new Error("Cannot copy cloud history without a thread list item.");
    }
    const context = scope.capture(threadListItem);
    const remoteId = (await threadListItem.initialize()).remoteId;
    scope.assertCurrent(context);
    let queues = copyQueues.get(context.persistence);
    if (!queues) {
      queues = new Map();
      copyQueues.set(context.persistence, queues);
    }
    const previous = queues.get(remoteId);
    const task = (previous ?? Promise.resolve())
      .catch(() => undefined)
      .then(() => copyBranch(context, remoteId, branch, messageIds));
    queues.set(remoteId, task);
    try {
      await task;
    } finally {
      if (queues.get(remoteId) === task) {
        queues.delete(remoteId);
      }
    }
  };
}
