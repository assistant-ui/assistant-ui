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
import type { PartMethods } from "../../store/scopes/part";

/**
 * Scopes the subtree to the message part at `index`: descendants read the part
 * through `s.part`.
 *
 * `parts` is rebuilt on every streaming chunk, so a part that is being replaced
 * by its final form briefly resolves an index the new array does not have.
 * `createLastValidCache` serves the last valid part across that window; if the
 * index is still out of bounds on the next microtask after that update, the
 * cache is dropped and reported, and the next resolution throws.
 */
export const PartByIndexProvider: FC<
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

  const cache = useMemo(
    () =>
      createLastValidCache<PartMethods>(
        createStaleReporter({
          name: "PartByIndexProvider",
          index,
          isCurrent: () => !disposedRef.current && indexRef.current === index,
          isValid: () => index < auiRef.current.message.getState().parts.length,
        }),
        queueMicrotask,
      ),
    [index],
  );

  const config = AuiConfig({
    part: Derived({
      source: "message",
      query: { type: "index", index },
      get: (aui) =>
        cache.resolve(index < aui.message.getState().parts.length, () =>
          aui.message.part({ index }),
        ),
    }),
  });

  return (
    <AuiProvider extends={aui} config={config}>
      {children}
    </AuiProvider>
  );
};
