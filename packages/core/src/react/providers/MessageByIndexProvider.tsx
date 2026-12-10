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
import { useLastValidCachePair } from "./useLastValidCache";

/**
 * Scopes the subtree to the thread message at `index`.
 *
 * A shrink (a streaming placeholder collapsing into its persisted row, a branch
 * switch) leaves this scope pointing one slot past the collection until the
 * owning list re-renders. The cache serves the last valid message for that
 * window; if the index is still out of bounds on the next microtask, the
 * cache is dropped and reported, and the next resolution throws like a
 * never-valid index does immediately.
 */
export const MessageByIndexProvider: FC<
  PropsWithChildren<{
    index: number;
  }>
> = ({ index, children }) => {
  const aui = useAui();
  const isValid = (client: AssistantClient) =>
    index < client.thread.getState().messages.length;

  const [messageCache, composerCache] = useLastValidCachePair<
    MessageMethods,
    ComposerMethods
  >(aui, {
    name: "MessageByIndexProvider",
    key: index,
    isValid,
  });

  const config = AuiConfig({
    message: Derived({
      source: "thread",
      query: { type: "index", index },
      get: (aui) =>
        messageCache.resolve(isValid(aui), () => aui.thread.message({ index })),
    }),
    composer: Derived({
      source: "message",
      query: {},
      get: (aui) =>
        composerCache.resolve(isValid(aui), () =>
          aui.thread.message({ index }).composer(),
        ),
    }),
  });

  return (
    <AuiProvider extends={aui} config={config}>
      {children}
    </AuiProvider>
  );
};
