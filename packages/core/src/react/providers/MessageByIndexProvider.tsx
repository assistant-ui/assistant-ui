import {
  type FC,
  type PropsWithChildren,
  useEffect,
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
 * for exactly that window; if the index is still out of bounds once the render
 * flush settles, the cache is dropped and reported, and the next resolution
 * throws like a never-valid index does immediately.
 */
export const MessageByIndexProvider: FC<
  PropsWithChildren<{
    index: number;
  }>
> = ({ index, children }) => {
  const aui = useAui();

  const auiRef = useRef(aui);
  auiRef.current = aui;
  const indexRef = useRef(index);
  indexRef.current = index;
  const disposedRef = useRef(false);
  useEffect(() => {
    disposedRef.current = false;
    return () => {
      disposedRef.current = true;
    };
  }, []);

  const messageCache = useMemo(
    () =>
      createLastValidCache<MessageMethods>(
        createStaleReporter({
          name: "MessageByIndexProvider",
          index,
          isCurrent: () => !disposedRef.current && indexRef.current === index,
          isValid: () =>
            index < auiRef.current.thread.getState().messages.length,
        }),
        queueMicrotask,
      ),
    [index],
  );

  const composerCache = useMemo(
    () => createLastValidCache<ComposerMethods>(null, queueMicrotask),
    [],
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
