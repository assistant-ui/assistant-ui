import { tick } from "svelte";
import {
  AuiConfig,
  createAssistantClient,
  createClientFacade,
  type AssistantClientSource,
} from "@assistant-ui/store/client";
import type { AuiContext, ScopeTarget } from "../context";

export const scheduleExpiry = (callback: () => void) =>
  void tick().then(callback);

type ItemScope = {
  /** The item's client without the observation count, for nested items. */
  source: AssistantClientSource;
  /** Counts one observer until the returned function runs, once. */
  observe: () => () => void;
};

const itemScopes = new WeakMap<AssistantClientSource, ItemScope>();

/**
 * Shared machinery for per-index item handles: hosts the built config as a
 * child client of the context and rides observation alone — the scope mounts
 * on the first subscriber, suspends once none remain, and resumes with state
 * intact. There is no destroy pairing (unlike `provideAui`'s lifetime
 * subscription). `build` receives an observation probe for stale reporters.
 *
 * A nested item counts as an observer of its parent item only while it is
 * observed itself: its client drops the parent subscription in a later
 * scheduler task, after the parent's stale check has run.
 */
export const createObservedItem = (
  context: AuiContext,
  build: (isObserved: () => boolean) => AuiConfig.Input,
): ScopeTarget => {
  const parent = itemScopes.get(context.source);
  let observers = 0;
  let releaseParent: (() => void) | undefined;
  const handle = createAssistantClient(AuiConfig(build(() => observers > 0)), {
    parent: parent?.source ?? context.source,
  });

  const observe = () => {
    if (observers++ === 0) releaseParent = parent?.observe();
    return () => {
      if (--observers === 0) releaseParent?.();
    };
  };

  const source = {
    getClient: handle.getClient,
    subscribe: (listener: () => void) => {
      // Count only after a successful subscribe: the first one commits the
      // mount, which throws for a never-valid index and must not latch the
      // observer count
      const release = handle.subscribe(listener);
      const unobserve = observe();
      let subscribed = true;
      return () => {
        if (!subscribed) return;
        subscribed = false;
        unobserve();
        release();
      };
    },
  };
  itemScopes.set(source, {
    source: { getClient: handle.getClient, subscribe: handle.subscribe },
    observe,
  });
  return {
    source,
    aui: createClientFacade(source),
  };
};
