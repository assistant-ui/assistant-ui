import type { AssistantClientSource } from "../createAssistantClient";
import type { AssistantClient, Unsubscribe } from "../types/client";
import {
  normalizeEventSelector,
  type AssistantEventCallback,
  type AssistantEventName,
  type AssistantEventSelector,
} from "../types/events";
import { isDevelopment } from "./env";

export const resolveAuiParent = ({
  injected,
  extends: parent,
}: {
  injected: { aui: AssistantClient; source: AssistantClientSource } | null;
  extends: AssistantClient | null | undefined;
}): AssistantClient | AssistantClientSource | undefined => {
  if (parent === undefined) {
    if (injected && isDevelopment) {
      throw new Error(
        "A parent AuiProvider exists. Pass extends={aui} to inherit it or extends={null} to isolate.",
      );
    }
    return injected?.source;
  }
  if (injected && parent === injected.aui) return injected.source;
  return parent ?? undefined;
};

export const reportAuiDestroyError = (provider: string, error: unknown) => {
  console.error(`[assistant-ui] ${provider} cleanup threw an error`, error);
};

export const bindAuiEvent = <TEvent extends AssistantEventName>(
  source: AssistantClientSource,
  selector: AssistantEventSelector<TEvent>,
  callback: AssistantEventCallback<TEvent>,
): Unsubscribe => {
  const { scope, event } = normalizeEventSelector(selector);

  let bound: AssistantClient | undefined;
  let off: Unsubscribe | undefined;

  const bind = () => {
    const client = source.getClient();
    if (client === bound) return;
    let next: Unsubscribe;
    try {
      next = client.on(
        { scope, event } as AssistantEventSelector<TEvent>,
        callback,
      );
    } catch (error) {
      // A live config may restore the missing scope on a later update.
      if (isDevelopment) console.warn(error);
      return;
    }
    off?.();
    bound = client;
    off = next;
  };

  bind();
  const unsubscribe = source.subscribe(bind);
  return () => {
    unsubscribe();
    off?.();
  };
};
