import { onDestroy } from "svelte";
import type {
  AssistantEventCallback,
  AssistantEventName,
  AssistantEventSelector,
} from "@assistant-ui/store/client";
import { bindAuiEvent } from "@assistant-ui/store/internal";
import { getAuiContext } from "./context";

/**
 * Subscribes to an assistant event for the lifetime of the current
 * component. Call during component initialization.
 *
 * The subscription follows the provider's current client across structural
 * changes. Use `scope: "*"` to receive emissions from any descendant scope.
 *
 * @example
 * ```ts
 * useAuiEvent("thread.modelContextUpdate", ({ threadId }) => {
 *   analytics.track("model_context_update", { threadId });
 * });
 * ```
 */
export const useAuiEvent = <TEvent extends AssistantEventName>(
  selector: AssistantEventSelector<TEvent>,
  callback: AssistantEventCallback<TEvent>,
): void => {
  const { source } = getAuiContext();
  onDestroy(bindAuiEvent(source, selector, callback));
};
