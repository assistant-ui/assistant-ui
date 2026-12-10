import type { FC, PropsWithChildren } from "react";
import {
  useAui,
  AuiConfig,
  AuiProvider,
  Derived,
  type AssistantClient,
} from "@assistant-ui/store";
import type { MessageMethods } from "../../store/scopes/message";
import type { ComposerMethods } from "../../store/scopes/composer";
import { hasMessageId } from "../../utils/hasMessageId";
import { useLastValidCachePair } from "./useLastValidCache";

/**
 * Scopes the subtree to the thread message with `id`: descendants read the
 * message through `s.message` and its edit composer through `s.composer`.
 *
 * The scope re-resolves inside the store notification, before this component's
 * queued render can unmount it, so a placeholder row swapping for its persisted
 * counterpart briefly resolves an id that `thread.messages` no longer holds.
 * The cache serves the last valid message for that window; if the id is still
 * missing on the next microtask, the cache is dropped and reported once, and
 * the next resolution throws like a never-valid id does immediately.
 */
export const MessageByIdProvider: FC<
  PropsWithChildren<{
    id: string;
  }>
> = ({ id, children }) => {
  const aui = useAui();
  const isValid = (client: AssistantClient) =>
    hasMessageId(client.thread.getState().messages, id);

  const [messageCache, composerCache] = useLastValidCachePair<
    MessageMethods,
    ComposerMethods
  >(aui, {
    name: "MessageByIdProvider",
    key: id,
    isValid,
  });

  const config = AuiConfig({
    message: Derived({
      source: "thread",
      query: { type: "id", id },
      get: (aui) =>
        messageCache.resolve(isValid(aui), () => aui.thread.message({ id })),
    }),
    composer: Derived({
      source: "message",
      query: {},
      get: (aui) =>
        composerCache.resolve(isValid(aui), () =>
          aui.thread.message({ id }).composer(),
        ),
    }),
  });

  return (
    <AuiProvider extends={aui} config={config}>
      {children}
    </AuiProvider>
  );
};
