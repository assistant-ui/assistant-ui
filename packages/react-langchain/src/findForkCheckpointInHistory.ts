import type { LangChainBaseMessage } from "./types";

type ForkCheckpointHistoryState = {
  values?: Record<string, unknown> | undefined;
  checkpoint?: { checkpoint_id?: string | null | undefined } | undefined;
};

type ForkHistoryCursor = { configurable: { checkpoint_id: string } };

export type ForkCheckpointClient = {
  threads: {
    getHistory: (
      threadId: string,
      options?: { limit?: number; before?: ForkHistoryCursor },
    ) => Promise<readonly ForkCheckpointHistoryState[]>;
  };
};

// Forking the newest turn usually needs only the newest few checkpoints, and
// every state in a page carries all of the thread's values.
const FIRST_PAGE_SIZE = 10;

export const findForkCheckpointInHistory = async (
  client: ForkCheckpointClient,
  threadId: string,
  messagesUpToParent: readonly LangChainBaseMessage[],
  messagesKey: string,
  pageSize = 100,
  minimumPrefixLength = messagesUpToParent.length,
): Promise<{ checkpointId: string; messageCount: number } | null> => {
  if (!messagesUpToParent.every((m) => typeof m.id === "string")) return null;

  const scanned = new Set<string>();
  let before: ForkHistoryCursor | undefined;
  let bestCheckpointId: string | null = null;
  let bestLength = minimumPrefixLength - 1;
  let limit = Math.min(FIRST_PAGE_SIZE, pageSize);

  for (;;) {
    const page = await client.threads.getHistory(
      threadId,
      before ? { limit, before } : { limit },
    );

    let oldestCheckpointId: string | undefined;
    let advanced = false;
    for (const state of page) {
      const checkpointId = state.checkpoint?.checkpoint_id;
      if (typeof checkpointId === "string") {
        oldestCheckpointId = checkpointId;
        if (!scanned.has(checkpointId)) {
          scanned.add(checkpointId);
          advanced = true;
        }
      }
      const stateMessages = state.values?.[messagesKey] as
        | readonly LangChainBaseMessage[]
        | undefined;
      if (
        !Array.isArray(stateMessages) ||
        stateMessages.length <= bestLength ||
        stateMessages.length > messagesUpToParent.length
      )
        continue;
      if (!stateMessages.every((m) => typeof m.id === "string")) continue;
      const isMatch = stateMessages.every(
        (m, i) => m.id === messagesUpToParent[i]?.id,
      );
      if (isMatch && checkpointId) {
        if (stateMessages.length === messagesUpToParent.length)
          return { checkpointId, messageCount: stateMessages.length };
        bestCheckpointId = checkpointId;
        bestLength = stateMessages.length;
      }
    }

    // `advanced` halts paging if the backend ignores `before` and repeats a page
    if (page.length < limit || oldestCheckpointId === undefined || !advanced)
      return bestCheckpointId === null
        ? null
        : { checkpointId: bestCheckpointId, messageCount: bestLength };
    // `langgraphjs dev` before @langchain/langgraph-api 1.7.1 answers 400 to a
    // `before` config, so a thread under `pageSize` checkpoints never sends one.
    if (limit < pageSize) {
      limit = pageSize;
      continue;
    }
    before = { configurable: { checkpoint_id: oldestCheckpointId } };
  }
};
