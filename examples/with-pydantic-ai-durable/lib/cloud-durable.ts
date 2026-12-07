import { useEffect } from "react";
import {
  ExportedMessageRepository,
  type AssistantRuntime,
  type ExportedMessageRepositoryItem,
  type ThreadHistoryAdapter,
  type ThreadMessage,
} from "@assistant-ui/react";
import {
  fromAgUiMessages,
  type FromAgUiMessagesOptions,
} from "@assistant-ui/react-ag-ui";
import type { DurableThread as StoredThread } from "./durable-agent";

/** What the durable server reports for a thread (`GET /threads/{id}`). */
type DurableThread = Pick<StoredThread, "messages" | "running">;

/**
 * Pairs a history adapter that stores messages itself (Assistant Cloud's)
 * with a durable AG-UI server that keeps runs going after the tab closes.
 *
 * - `withDurableRuns` wraps the history's `load()`: a thread opened while its
 *   run is still going drops the stored partial reply and returns
 *   `unstable_resume`, so the runtime rejoins the run through `connect()`. A
 *   run that ended while no tab was open has its answer stored in place of
 *   the interrupted reply.
 * - `useDurableTakeover` covers a reply another tab was writing: once that
 *   tab's run lease goes stale, it reads the thread again and calls
 *   `resumeRun`, which follows the run through `connect()`. A thread that
 *   ends with the user's message has no stored reply to judge; the takeover
 *   resumes it once the thread's reply state reads `interrupted`, so a run
 *   another tab still holds the lease for is left to that tab.
 *
 * Only the stored branch's turn is matched, by position: the server and the
 * store give messages different ids, so the stored last user message is the
 * server's user message with the same index. When they disagree on the turn
 * count or on that message's text, the thread is left as stored.
 */

type Item = ExportedMessageRepositoryItem;
type DurableSource = {
  readonly threadId: string;
  getThread(threadId: string): Promise<DurableThread | null>;
};

type Decision =
  | { type: "keep" }
  | { type: "resume"; messages: Item[]; headId: string; remove: Item[] }
  | {
      type: "replace";
      messages: Item[];
      headId: string;
      remove: Item[];
      add: Item[];
    };

type TailState = "missing" | "settled" | "stale" | "elsewhere";

// Error codes Assistant Cloud gives a reply whose run lease is fresh or stale.
const RUN_STALE = "run_stale";
const RUN_IN_PROGRESS = "run_in_progress";
// The status AG-UI gives a reply whose stream ended without RUN_FINISHED; a durable run can still be going.
// This is the controller's error text, not a stable code: if its wording changes, such replies count as settled again.
const CONNECTION_ENDED = "The connection ended before the answer finished.";

const lastIndexOf = <T>(items: readonly T[], test: (item: T) => boolean) => {
  for (let i = items.length - 1; i >= 0; i--) if (test(items[i]!)) return i;
  return -1;
};

const tailStateOf = (tail: readonly ThreadMessage[]): TailState => {
  const last = tail.at(-1);
  if (!last) return "missing";
  if (last.role !== "assistant") return "settled";
  const status = last.status;
  if (status?.type === "running") return "stale";
  if (status?.type !== "incomplete" || status.reason !== "error")
    return "settled";
  const error = status.error as unknown;
  if (error === CONNECTION_ENDED) return "stale";
  const code =
    typeof error === "object" && error !== null
      ? (error as { code?: unknown }).code
      : undefined;
  if (code === RUN_IN_PROGRESS) return "elsewhere";
  if (code === RUN_STALE) return "stale";
  return "settled";
};

const headBranch = (repository: ExportedMessageRepository): Item[] => {
  const byId = new Map(repository.messages.map((i) => [i.message.id, i]));
  const branch: Item[] = [];
  let id = repository.headId ?? repository.messages.at(-1)?.message.id;
  while (id) {
    const item = byId.get(id);
    if (!item || branch.includes(item)) break;
    branch.unshift(item);
    id = item.parentId ?? undefined;
  }
  return branch;
};

const textOf = (message: ThreadMessage) =>
  message.content
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("")
    .trim();

const splitTurn = (branch: readonly Item[]) => {
  const userIndex = lastIndexOf(branch, (i) => i.message.role === "user");
  return userIndex === -1
    ? undefined
    : {
        userIndex,
        user: branch[userIndex]!,
        tail: branch.slice(userIndex + 1),
      };
};

/** How a stored thread meets its durable run. Elsewhere-written replies are kept: the tab writing them owns them. */
export const decideDurableThread = (
  repository: ExportedMessageRepository,
  durable: DurableThread | null,
  options?: FromAgUiMessagesOptions,
): Decision => {
  if (!durable) return { type: "keep" };
  const branch = headBranch(repository);
  const turnOf = splitTurn(branch);
  if (!turnOf) return { type: "keep" };
  const { userIndex, user, tail } = turnOf;
  const state = tailStateOf(tail.map((i) => i.message));
  if (state === "settled" || state === "elsewhere") return { type: "keep" };

  const turn = branch
    .slice(0, userIndex + 1)
    .filter((i) => i.message.role === "user").length;
  const server = ExportedMessageRepository.fromArray(
    fromAgUiMessages(durable.messages, options),
  ).messages;
  const serverUsers = server.filter((i) => i.message.role === "user");
  if (serverUsers.length !== turn) return { type: "keep" };
  const serverUser = serverUsers[turn - 1]!;
  // Text is the only content compared, so a prompt without text can't be matched.
  const storedText = textOf(user.message);
  if (!storedText || storedText !== textOf(serverUser.message))
    return { type: "keep" };

  const removeIds = new Set(tail.map((i) => i.message.id));
  const kept = repository.messages.filter((i) => !removeIds.has(i.message.id));
  if (durable.running)
    return {
      type: "resume",
      messages: kept,
      headId: user.message.id,
      remove: tail,
    };

  const answer = server.slice(server.indexOf(serverUser) + 1);
  const keptIds = new Set(kept.map((i) => i.message.id));
  if (answer.length === 0 || answer.some((i) => keptIds.has(i.message.id)))
    return { type: "keep" };
  const add = answer.map((item, index) => ({
    ...item,
    parentId: index === 0 ? user.message.id : answer[index - 1]!.message.id,
  }));
  return {
    type: "replace",
    messages: [...kept, ...add],
    headId: add.at(-1)!.message.id,
    remove: tail,
    add,
  };
};

// Loads that returned the thread as stored because the durable server could not be read; the takeover tries those again.
const failedLookups = new WeakSet<object>();
const LOOKUP_RETRY_MS = 5_000;
// The takeover in flight for each runtime, shared across effect runs: a remount or a reply state change waits for it and checks again instead of starting a second one.
const takingOver = new WeakMap<object, Promise<void>>();
// Loads a thread that ends with the user's message as one to resume; only the takeover asks for it.
const TAKE_OVER = Symbol("takeOver");
type TakeOverHistory = ThreadHistoryAdapter & {
  [TAKE_OVER]?: () => ReturnType<ThreadHistoryAdapter["load"]>;
};

/** Wraps `history.load()` so a reopened thread meets its durable run. */
export const withDurableRuns = (
  history: ThreadHistoryAdapter,
  agent: DurableSource,
  options?: FromAgUiMessagesOptions,
): ThreadHistoryAdapter => {
  const loadWith = async (takeOver: boolean) => {
    const repository = await history.load();
    // Replacing the stored reply needs a way to delete it.
    if (repository.unstable_resume || !history.delete) return repository;
    const turn = splitTurn(headBranch(repository));
    if (!turn) return repository;
    const state = tailStateOf(turn.tail.map((i) => i.message));
    if (state === "settled" || state === "elsewhere") return repository;
    // No stored reply: another tab may hold the thread's run lease, which only the takeover can see.
    if (state === "missing" && !takeOver) return repository;

    let thread: DurableThread | null;
    try {
      thread = await agent.getThread(agent.threadId);
    } catch (error) {
      console.warn("[durable] could not read the thread", error);
      failedLookups.add(repository);
      return repository;
    }
    const decision = decideDurableThread(repository, thread, options);
    if (decision.type === "keep") return repository;
    try {
      // The partial reply goes first, so a reply stored under the same id starts a new row.
      if (decision.remove.length > 0) await history.delete(decision.remove);
    } catch (error) {
      console.warn("[durable] could not delete the interrupted reply", error);
      return repository;
    }
    const reconciled = {
      ...repository,
      headId: decision.headId,
      messages: decision.messages,
    };
    if (decision.type === "resume")
      return { ...reconciled, unstable_resume: true };

    const stored: Item[] = [];
    try {
      for (const item of decision.add) {
        await history.append(item);
        stored.push(item);
      }
    } catch (error) {
      // Take back what was stored, so the next load sees no reply and tries again.
      console.warn("[durable] could not store the answer", error);
      const rolledBack = await history.delete(stored).then(
        () => true,
        () => false,
      );
      // If that fails too, show what the store now holds.
      const shown = rolledBack ? [] : stored;
      return {
        ...repository,
        headId: shown.at(-1)?.message.id ?? decision.add[0]!.parentId!,
        messages: decision.messages.filter(
          (i) => !decision.add.includes(i) || shown.includes(i),
        ),
      };
    }
    return reconciled;
  };
  const load: ThreadHistoryAdapter["load"] = () => loadWith(false);
  const takeOver = () => loadWith(true);

  return new Proxy(history, {
    get(target, property) {
      if (property === "load") return load;
      if (property === TAKE_OVER) return takeOver;
      const value = Reflect.get(target, property, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
};

/**
 * Rejoins a run another tab was following once that tab stops: when the
 * shown reply turns stale (the Cloud run tracker refreshes it), or the thread
 * ends with the user's message and its `runState` reads `interrupted`, it
 * reads the thread again through `history` and resumes the run if it is still
 * going.
 */
export const useDurableTakeover = (
  runtime: AssistantRuntime,
  history: ThreadHistoryAdapter | undefined,
) => {
  useEffect(() => {
    if (!history) return;
    const thread = runtime.thread;
    let disposed = false;
    // A reply is taken over at most once per mount: every load decodes new objects, so the guard is the id.
    let checkedId: string | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const check = () => {
      if (disposed) return;
      const pending = takingOver.get(runtime);
      if (pending) {
        void pending.then(check);
        return;
      }
      const { isRunning, isLoading, messages, runState } = thread.getState();
      if (isRunning || isLoading) return;
      const userIndex = lastIndexOf(messages, (m) => m.role === "user");
      if (userIndex === -1) return;
      const last = messages.at(-1);
      if (!last || last.id === checkedId) return;
      const state = tailStateOf(messages.slice(userIndex + 1));
      const unanswered = state === "missing" && runState === "interrupted";
      if (state !== "stale" && !unanswered) return;
      checkedId = last.id;
      const task = (async () => {
        try {
          const takeOver = (history as TakeOverHistory)[TAKE_OVER];
          const repository = await (unanswered && takeOver
            ? takeOver()
            : history.load());
          if (disposed || thread.getState().isRunning) return;
          if (failedLookups.has(repository)) {
            checkedId = undefined;
            retry = setTimeout(check, LOOKUP_RETRY_MS);
            return;
          }
          thread.import(repository);
          // The imported tail is this takeover's own; resuming from it must not read as another interrupted reply.
          checkedId = thread.getState().messages.at(-1)?.id;
          if (repository.unstable_resume && repository.headId)
            thread.resumeRun({ parentId: repository.headId });
        } catch (error) {
          // A failed read may be tried again on the thread's next change.
          checkedId = undefined;
          console.warn("[durable] could not take the run over", error);
        } finally {
          takingOver.delete(runtime);
        }
      })();
      takingOver.set(runtime, task);
    };
    const unsubscribe = thread.subscribe(check);
    check();
    return () => {
      disposed = true;
      clearTimeout(retry);
      unsubscribe();
    };
  }, [runtime, history]);
};
