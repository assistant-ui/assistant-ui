import type { RefObject } from "react";
import { type AssistantClient, getClientId } from "@assistant-ui/store";
import { type AssistantCloud, CloudMessagePersistence } from "assistant-cloud";
import type { KeyedThreadListItem as CloudThreadListItem } from "../keyedThreadListItem";

type ScopedPersistence = {
  cloudRef: { current: RefObject<AssistantCloud> };
  persistence: CloudMessagePersistence;
  scope: unknown;
};

export type CloudScopeSnapshot = {
  cloud: AssistantCloud;
  scope: unknown;
};

export type CloudScopeContext = CloudScopeSnapshot & {
  persistence: CloudMessagePersistence;
};

const threadPersistenceByList = new WeakMap<
  getClientId.ClientId,
  Map<string, ScopedPersistence>
>();

export async function resolveExistingRemoteId(
  threadListItem: CloudThreadListItem,
): Promise<string | undefined> {
  if (!threadListItem.getState().remoteId) return undefined;
  return (await threadListItem.initialize()).remoteId;
}

export class CloudHistoryScope {
  private readonly cloudRef: RefObject<AssistantCloud>;
  private readonly scopeRef: RefObject<unknown>;
  private readonly getAui: () => AssistantClient;
  private readonly getStaleAfter: () => number | undefined;

  constructor(
    cloudRef: RefObject<AssistantCloud>,
    getAui: () => AssistantClient,
    scopeRef: RefObject<unknown>,
    getStaleAfter: () => number | undefined,
  ) {
    this.cloudRef = cloudRef;
    this.scopeRef = scopeRef;
    this.getAui = getAui;
    this.getStaleAfter = getStaleAfter;
  }

  get aui(): AssistantClient {
    return this.getAui();
  }

  snapshot(): CloudScopeSnapshot {
    return {
      cloud: this.cloudRef.current,
      scope: this.scopeRef.current,
    };
  }

  get cloud(): AssistantCloud {
    return this.cloudRef.current;
  }

  get scope(): unknown {
    return this.scopeRef.current;
  }

  isCurrent({ scope }: CloudScopeSnapshot): boolean {
    return Object.is(this.scopeRef.current, scope);
  }

  assertCurrent(snapshot: CloudScopeSnapshot): void {
    if (!this.isCurrent(snapshot)) {
      throw new Error("Cloud scope changed during the persistence operation");
    }
  }

  capture(
    threadListItem: CloudThreadListItem = this.aui.threadListItem,
  ): CloudScopeContext {
    const snapshot = this.snapshot();
    return {
      ...snapshot,
      persistence: this.getPersistence(threadListItem, snapshot),
    };
  }

  getPersistence(
    threadListItem: CloudThreadListItem = this.aui.threadListItem,
    snapshot = this.snapshot(),
  ): CloudMessagePersistence {
    const threadListClientId = getClientId(this.aui.threads);
    const state = threadListItem.getState();
    const threadKeys = [
      `id:${state.id}`,
      ...(state.remoteId ? [`remote:${state.remoteId}`] : []),
    ];
    const cachedThreads = threadPersistenceByList.get(threadListClientId);
    let entry = threadKeys
      .map((threadKey) => cachedThreads?.get(threadKey))
      .find(
        (candidate) => candidate && Object.is(candidate.scope, snapshot.scope),
      );
    if (!entry) {
      const cloudRef = { current: this.cloudRef };
      entry = {
        cloudRef,
        scope: snapshot.scope,
        persistence: new CloudMessagePersistence(
          () => cloudRef.current.current,
          { staleAfter: this.getStaleAfter() },
        ),
      };
    } else {
      // Thread items can outlive the hook that created their persistence, so a
      // later adapter must reconnect the retained mapping to its live client ref.
      entry.cloudRef.current = this.cloudRef;
    }
    let threadCache = cachedThreads;
    if (!threadCache) {
      threadCache = new Map();
      threadPersistenceByList.set(threadListClientId, threadCache);
    }
    for (const threadKey of threadKeys) {
      threadCache.set(threadKey, entry);
    }
    return entry.persistence;
  }
}
