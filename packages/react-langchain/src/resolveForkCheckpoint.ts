import type { LangChainBaseMessage } from "./types";
import { getMessageType } from "./convertMessages";
import {
  findForkCheckpointInHistory,
  type ForkCheckpointClient,
} from "./findForkCheckpointInHistory";

/**
 * Matches the fork point against the thread's history by message id when a
 * regenerate or an edit asks for it, for the newest message too. Reading
 * `useMessageMetadata`'s `parentCheckpointId` while rendering would instead
 * read the history whenever a run ends or a thread loads. Tool messages at the
 * fork parent may have been sent with the next input, as cancellation stubs
 * are, so a checkpoint before them still forks the same turn. A `null`
 * `parentId` edits the first human message and forks from the thread's
 * initial (empty-message) checkpoint.
 */
export const resolveForkCheckpoint = async (
  client: ForkCheckpointClient,
  threadId: string,
  messages: readonly LangChainBaseMessage[],
  parentId: string | null,
  sourceId: string | null | undefined,
  messagesKey: string,
  useSourceBoundary = true,
): Promise<string | null> => {
  const sourceIndex =
    !useSourceBoundary || sourceId == null
      ? -1
      : messages.findIndex((message) => message.id === sourceId);
  const parentIndex =
    parentId == null ? -1 : messages.findIndex((m) => m.id === parentId);
  if (sourceIndex === -1 && parentId != null && parentIndex === -1) return null;
  let minimumIndex = parentIndex;
  while (
    minimumIndex >= 0 &&
    getMessageType(messages[minimumIndex]!) === "tool"
  )
    minimumIndex--;
  try {
    return await findForkCheckpointInHistory(
      client,
      threadId,
      sourceIndex === -1
        ? messages.slice(0, parentIndex + 1)
        : messages.slice(0, sourceIndex),
      messagesKey,
      100,
      minimumIndex + 1,
    );
  } catch {
    return null;
  }
};
