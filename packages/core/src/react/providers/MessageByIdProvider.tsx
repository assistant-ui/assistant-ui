import {
  type FC,
  type PropsWithChildren,
  useEffect,
  useInsertionEffect,
  useMemo,
  useRef,
} from "react";
import { useAui, AuiConfig, AuiProvider, Derived } from "@assistant-ui/store";
import {
  createLastValidCache,
  createStaleReporter,
} from "@assistant-ui/store/client";
import type { MessageMethods } from "../../store/scopes/message";
import type { ComposerMethods } from "../../store/scopes/composer";
import { hasMessageId } from "../../utils/hasMessageId";

/**
 * Scopes the subtree to the thread message with `id`: descendants read the
 * message through `s.message` and its edit composer through `s.composer`.
 *
 * The scope re-resolves inside the store notification, before this component's
 * queued render can unmount it, so a placeholder row swapping for its persisted
 * counterpart briefly resolves an id that `thread.messages` no longer holds.
 * `createLastValidCache` serves the last valid message for exactly that window.
 * If the id is still missing on the next microtask after that update, the cache
 * is dropped and `reportStale` runs once; the next resolution then throws,
 * exactly like a never-valid id does immediately.
 */
export const MessageByIdProvider: FC<
  PropsWithChildren<{
    id: string;
  }>
> = ({ id, children }) => {
  const aui = useAui();

  // Publish in the insertion phase: an abandoned render must not change the
  // identity a pending expiry callback later checks. The caches below still
  // only rebuild when `id` changes.
  const auiRef = useRef(aui);
  const idRef = useRef(id);
  useInsertionEffect(() => {
    auiRef.current = aui;
    idRef.current = id;
  });
  const disposedRef = useRef(false);
  useEffect(() => {
    disposedRef.current = false;
    return () => {
      disposedRef.current = true;
    };
  }, []);

  // Both caches live as long as the id does. A composer cache keyed on `[]`
  // would outlive an `id` change and serve the previous message's composer
  // instead of falling through to the throwing lookup. The composer shares the
  // message's validity predicate, so the sibling reporter already reports;
  // passing null here avoids a duplicate message.
  const { messageCache, composerCache } = useMemo(
    () => ({
      messageCache: createLastValidCache<MessageMethods>(
        createStaleReporter({
          name: "MessageByIdProvider",
          index: id,
          isCurrent: () => !disposedRef.current && idRef.current === id,
          isValid: () =>
            hasMessageId(auiRef.current.thread.getState().messages, id),
        }),
        queueMicrotask,
      ),
      composerCache: createLastValidCache<ComposerMethods>(
        null,
        queueMicrotask,
      ),
    }),
    [id],
  );

  const config = AuiConfig({
    message: Derived({
      source: "thread",
      query: { type: "id", id },
      get: (aui) =>
        messageCache.resolve(
          hasMessageId(aui.thread.getState().messages, id),
          () => aui.thread.message({ id }),
        ),
    }),
    composer: Derived({
      source: "message",
      query: {},
      get: (aui) =>
        composerCache.resolve(
          hasMessageId(aui.thread.getState().messages, id),
          () => aui.thread.message({ id }).composer(),
        ),
    }),
  });

  return (
    <AuiProvider extends={aui} config={config}>
      {children}
    </AuiProvider>
  );
};
