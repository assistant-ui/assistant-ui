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

/**
 * Scopes the subtree to the thread message at `index`.
 *
 * A shrink (a streaming placeholder collapsing into its persisted row, a branch
 * switch) leaves this scope pointing one slot past the collection until the
 * owning list re-renders. `createLastValidCache` serves the last valid message
 * for exactly that window; if the index is still out of bounds on the next
 * microtask after that update, the cache is dropped and reported, and the next
 * resolution throws like a never-valid index does immediately.
 */
export const MessageByIndexProvider: FC<
  PropsWithChildren<{
    index: number;
  }>
> = ({ index, children }) => {
  const aui = useAui();

  // Publish in the insertion phase: an abandoned render must not change the
  // identity a pending expiry callback later checks.
  const auiRef = useRef(aui);
  const indexRef = useRef(index);
  useInsertionEffect(() => {
    auiRef.current = aui;
    indexRef.current = index;
  });
  const disposedRef = useRef(false);
  useEffect(() => {
    disposedRef.current = false;
    return () => {
      disposedRef.current = true;
    };
  }, []);

  // Both caches live as long as the index does: a composer cache keyed on `[]`
  // would outlive an index change and serve the previous message's composer.
  const { messageCache, composerCache } = useMemo(
    () => ({
      messageCache: createLastValidCache<MessageMethods>(
        createStaleReporter({
          name: "MessageByIndexProvider",
          index,
          isCurrent: () => !disposedRef.current && indexRef.current === index,
          isValid: () =>
            index < auiRef.current.thread.getState().messages.length,
        }),
        queueMicrotask,
      ),
      composerCache: createLastValidCache<ComposerMethods>(
        null,
        queueMicrotask,
      ),
    }),
    [index],
  );

  const config = AuiConfig({
    message: Derived({
      source: "thread",
      query: { type: "index", index },
      get: (aui) =>
        messageCache.resolve(
          index < aui.thread.getState().messages.length,
          () => aui.thread.message({ index }),
        ),
    }),
    composer: Derived({
      source: "message",
      query: {},
      get: (aui) =>
        composerCache.resolve(
          index < aui.thread.getState().messages.length,
          () => aui.thread.message({ index }).composer(),
        ),
    }),
  });

  return (
    <AuiProvider extends={aui} config={config}>
      {children}
    </AuiProvider>
  );
};
