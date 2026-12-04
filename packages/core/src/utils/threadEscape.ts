import type { AssistantClient } from "@assistant-ui/store/client";
import { isCompositionKey } from "./isCompositionKey";

const escapeEventThreadRoots = new WeakMap<KeyboardEvent, Element>();

export const createThreadEscapeController = (
  aui: AssistantClient,
  getRoot: () => HTMLElement | null,
) => ({
  handleRootKeyDown(event: KeyboardEvent) {
    if (event.key !== "Escape" || escapeEventThreadRoots.has(event)) return;
    const root = getRoot();
    if (root) escapeEventThreadRoots.set(event, root);
  },

  handleDocumentKeyDown(event: KeyboardEvent) {
    if (event.key !== "Escape" || isCompositionKey(event)) return;
    if (event.defaultPrevented || aui.thread.source === null) return;
    const eventRoot =
      escapeEventThreadRoots.get(event) ??
      event
        .composedPath()
        .find(
          (target) =>
            target instanceof Element &&
            target.hasAttribute("data-aui-thread-root"),
        );
    if (eventRoot && eventRoot !== getRoot()) return;
    if (aui.thread.getState().speech == null) return;
    event.preventDefault();
    try {
      aui.thread.stopSpeaking();
    } catch (error) {
      // Speech can finish after the last rendered snapshot.
      if (
        !(error instanceof Error) ||
        error.message !== "No message is being spoken"
      ) {
        throw error;
      }
    }
  },
});
