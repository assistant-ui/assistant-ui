import type { AssistantClient } from "@assistant-ui/react";
import { isRecord, isStringArray } from "../utils/common";
import {
  sanitizeAndRedact,
  sanitizeForMessage,
  serializeModelContext,
} from "../utils/serialization";
import type { ApiInfo, EventLogEntry } from "./types";

interface DevToolsApiEntry {
  api: Partial<AssistantClient>;
  logs: ReadonlyArray<EventLogEntry>;
}

const eventIds = new WeakMap<EventLogEntry, string>();
let nextEventId = 0;

const eventIdOf = (log: EventLogEntry): string => {
  let id = eventIds.get(log);
  if (id === undefined) {
    id = `event-${nextEventId++}`;
    eventIds.set(log, id);
  }
  return id;
};

/**
 * Lists the method names of a client proxy. The client proxy throws from its
 * `getOwnPropertyDescriptor` trap, so `Object.keys` is best-effort and isolated
 * from state extraction.
 */
const readMethods = (scopeValue: unknown): string[] => {
  if (
    !scopeValue ||
    (typeof scopeValue !== "object" && typeof scopeValue !== "function")
  )
    return [];
  try {
    return Object.keys(scopeValue).filter(
      (key) =>
        typeof (scopeValue as Record<string, unknown>)[key] === "function",
    );
  } catch {
    return [];
  }
};

type ThreadsClientMethods = {
  __internal_getAssistantRuntime?: () => {
    threads: {
      getById: (threadId: string) => {
        getState: () => {
          messages: unknown;
          isRunning?: boolean;
          isLoading?: boolean;
          isDisabled?: boolean;
          suggestions: unknown;
          capabilities: unknown;
        };
        composer: { getState: () => unknown };
      };
    };
  };
};

/**
 * Reads cached thread states for every listed thread except those whose
 * `state.threads.threadItems` entry has `isMounted: false`. A listed thread
 * that is not mounted is omitted, so DevTools shows it as not loaded and still
 * lists it from `state.threads.threadItems`.
 */
const collectThreadSnapshots = (
  entry: DevToolsApiEntry,
  state: Record<string, unknown>,
): Record<string, unknown> | undefined => {
  const threadsState = state.threads;
  if (!isRecord(threadsState)) return undefined;

  const threadsScope = entry.api.threads;
  if (typeof threadsScope !== "function") return undefined;

  let threadsClient: ThreadsClientMethods;
  try {
    threadsClient = threadsScope() as ThreadsClientMethods;
  } catch {
    return undefined;
  }

  const assistantRuntime = threadsClient.__internal_getAssistantRuntime?.();
  if (!assistantRuntime) return undefined;

  // An `@assistant-ui/react` older than `isMounted` leaves it out; DevTools
  // then reads every listed thread, as it did before the field.
  const unmountedThreadIds = new Set<unknown>();
  if (Array.isArray(threadsState.threadItems)) {
    for (const item of threadsState.threadItems) {
      if (isRecord(item) && item.isMounted === false)
        unmountedThreadIds.add(item.id);
    }
  }
  const threadIds = [
    ...isStringArray(threadsState.threadIds),
    ...isStringArray(threadsState.archivedThreadIds),
  ].filter((threadId) => !unmountedThreadIds.has(threadId));
  if (threadIds.length === 0) return undefined;

  const snapshots: Record<string, unknown> = Object.create(null);
  for (const threadId of threadIds) {
    try {
      const threadRuntime = assistantRuntime.threads.getById(threadId);
      const threadState = threadRuntime.getState();
      snapshots[threadId] = sanitizeForMessage({
        messages: threadState.messages,
        isRunning: threadState.isRunning,
        isLoading: threadState.isLoading,
        isDisabled: threadState.isDisabled,
        suggestions: threadState.suggestions,
        capabilities: threadState.capabilities,
        composer: threadRuntime.composer.getState(),
      });
    } catch {
      // An id the thread list does not know, such as a thread removed since `state` was read: getById throws `Thread "…" not found.`
    }
  }

  return Object.keys(snapshots).length > 0 ? { ...snapshots } : undefined;
};

/**
 * Projects a live DevToolsHooks api entry into the plain, render-ready shape the
 * views consume. This is the in-process equivalent of the old
 * DevToolsHost.sendUpdate(): it walks the scope accessors for root-scope state
 * and the scope graph, normalizes the model context, and redacts credentials.
 *
 * `state` and each `log.data` are passed through sanitizeForMessage so the JSON
 * renderers cannot crash on circular references or non-serializable values;
 * `log.time` is kept as a Date for the clock formatter.
 */
export const projectApi = (apiId: number, entry: DevToolsApiEntry): ApiInfo => {
  const state: Record<string, unknown> = {};
  const scopes: Array<{
    name: string;
    source: string | null;
    query: Record<string, unknown> | null;
    methods: string[];
  }> = [];

  for (const [name, scope] of Object.entries(entry.api)) {
    if (typeof scope !== "function" || !("source" in scope)) continue;

    let methods: string[] = [];
    try {
      const scopeValue = scope();
      if (scope.source === "root") {
        state[name] =
          (scopeValue as { getState?: () => unknown })?.getState?.() ??
          scopeValue;
      }
      methods = readMethods(scopeValue);
    } catch {
      // scope() may throw for derived scopes before the client is mounted.
    }

    scopes.push({
      name,
      source: scope.source,
      query: scope.query,
      methods,
    });
  }

  let modelContext: ApiInfo["modelContext"];
  try {
    modelContext = serializeModelContext(
      entry.api.thread?.().getModelContext(),
    );
  } catch {
    // A throwing thread()/getModelContext() should not drop the whole api;
    // show partial data (state, scopes, logs) without the model context.
  }

  const sanitizedState = sanitizeForMessage(state) as Record<string, unknown>;
  const threadSnapshots = collectThreadSnapshots(entry, sanitizedState);

  return {
    id: apiId,
    state: sanitizedState,
    logs: entry.logs.map((log) => ({
      id: eventIdOf(log),
      time: log.time,
      event: log.event,
      data: sanitizeForMessage(log.data),
    })),
    modelContext,
    scopes: sanitizeAndRedact(scopes),
    ...(threadSnapshots ? { threadSnapshots } : {}),
  };
};
