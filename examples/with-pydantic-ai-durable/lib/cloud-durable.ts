import type {
  ExportedMessageRepository,
  ThreadHistoryAdapter,
  ThreadMessage,
} from "@assistant-ui/react";

/**
 * `unstable_serverRuns` for a durable AG-UI server. The server stores a
 * run's reply under the id the run gave its first message. The tab that
 * started the run keeps that id next to the message, and a tab that joined
 * the run uses it as the message's id.
 */
export const durableServerRuns = {
  replyId: (message: ThreadMessage) => {
    const id = (message.metadata.custom["agui"] as { messageId?: unknown })
      ?.messageId;
    return typeof id === "string" ? id : undefined;
  },
};

/** What the durable server reports for a thread (`GET /threads/{id}`). */
type DurableSource = {
  readonly threadId: string;
  getThread(threadId: string): Promise<{ running: boolean } | null>;
};

const headOf = (repository: ExportedMessageRepository) =>
  repository.headId
    ? repository.messages.find((i) => i.message.id === repository.headId)
    : repository.messages.at(-1);

/**
 * Pairs Assistant Cloud's history with a durable AG-UI server that holds the
 * Cloud run leases and stores the replies (`DurableAGUI(cloud=...)`, with
 * `unstable_serverRuns` on the Cloud thread list). No tab owns a run: the
 * Cloud history already loads a thread opened mid-run without its partial
 * reply and with `unstable_resume`, so the runtime follows the run through
 * `connect()`.
 *
 * This wrapper adds the durable server's own word. It reads the thread there
 * before every load, which tells the agent the id of the run to stop. And a
 * run the server reports before Cloud shows its lease (the lease opens once
 * the user's message is stored) is followed from the user's message.
 */
export const withDurableRuns = (
  history: ThreadHistoryAdapter,
  agent: DurableSource,
): ThreadHistoryAdapter => {
  const load: ThreadHistoryAdapter["load"] = async () => {
    // The server ends its Cloud run before it reports the thread as not running, so it is read first: a finished run is never resumed.
    const thread = await agent.getThread(agent.threadId).catch(() => null);
    const repository = await history.load();
    if (repository.unstable_resume || !thread?.running) return repository;
    const head = headOf(repository);
    return head?.message.role === "user"
      ? { ...repository, headId: head.message.id, unstable_resume: true }
      : repository;
  };
  return new Proxy(history, {
    get(target, property) {
      if (property === "load") return load;
      const value = Reflect.get(target, property, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
};
