import type { FC, PropsWithChildren } from "react";
import {
  useAui,
  AuiConfig,
  AuiProvider,
  Derived,
  type AssistantClient,
} from "@assistant-ui/store";
import type { PartMethods } from "../../store/scopes/part";
import { useLastValidCache } from "./useLastValidCache";

/**
 * Scopes the subtree to the message part at `index`: descendants read the part
 * through `s.part`.
 *
 * `parts` is rebuilt on every streaming chunk, so a part that is being replaced
 * by its final form briefly resolves an index the new array does not have. The
 * cache serves the last valid part across that window; if the index is still
 * out of bounds on the next microtask, the cache is dropped and reported,
 * and the next resolution throws.
 */
export const PartByIndexProvider: FC<
  PropsWithChildren<{
    index: number;
  }>
> = ({ index, children }) => {
  const aui = useAui();
  const isValid = (client: AssistantClient) =>
    index < client.message.getState().parts.length;

  const cache = useLastValidCache<PartMethods>(aui, {
    name: "PartByIndexProvider",
    key: index,
    isValid,
  });

  const config = AuiConfig({
    part: Derived({
      source: "message",
      query: { type: "index", index },
      get: (aui) =>
        cache.resolve(isValid(aui), () => aui.message.part({ index })),
    }),
  });

  return (
    <AuiProvider extends={aui} config={config}>
      {children}
    </AuiProvider>
  );
};
