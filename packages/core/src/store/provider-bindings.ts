import type {
  AssistantClient,
  AssistantClientSource,
  AssistantEventCallback,
  AssistantEventName,
  AssistantEventSelector,
  Unsubscribe,
} from "@assistant-ui/store/client";
import { isDevelopment } from "./env";

export const resolveAuiParent = ({
  injected,
  extends: parent,
  missingExtendsError,
}: {
  injected: { aui: AssistantClient; source: AssistantClientSource } | null;
  extends: AssistantClient | null | undefined;
  missingExtendsError: string;
}): AssistantClient | AssistantClientSource | undefined => {
  if (parent === undefined) {
    if (injected && isDevelopment) {
      throw new Error(missingExtendsError);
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
  const eventSelector =
    typeof selector === "string"
      ? selector
      : { scope: selector.scope, event: selector.event };

  let bound: AssistantClient | undefined;
  let off: Unsubscribe | undefined;

  const bind = () => {
    const client = source.getClient();
    if (client === bound) return;
    let next: Unsubscribe;
    try {
      next = client.on(eventSelector, callback);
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
