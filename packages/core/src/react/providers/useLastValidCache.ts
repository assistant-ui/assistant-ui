import { useEffect, useInsertionEffect, useMemo, useRef } from "react";
import type { AssistantClient } from "@assistant-ui/store";
import {
  createLastValidCache,
  createStaleReporter,
} from "@assistant-ui/store/client";

type LastValidCacheOptions = {
  name: string;
  key: number | string;
  isValid: (aui: AssistantClient) => boolean;
};

const useStaleReporter = (
  aui: AssistantClient,
  { name, key, isValid }: LastValidCacheOptions,
) => {
  // Publish in the insertion phase so an abandoned render cannot change the
  // identity a pending expiry callback later checks.
  const auiRef = useRef(aui);
  const keyRef = useRef(key);
  const isValidRef = useRef(isValid);
  useInsertionEffect(() => {
    auiRef.current = aui;
    keyRef.current = key;
    isValidRef.current = isValid;
  });

  const disposedRef = useRef(false);
  useEffect(() => {
    disposedRef.current = false;
    return () => {
      disposedRef.current = true;
    };
  }, []);

  return useMemo(
    () =>
      createStaleReporter({
        name,
        index: key,
        isCurrent: () => !disposedRef.current && keyRef.current === key,
        isValid: () => isValidRef.current(auiRef.current),
      }),
    [name, key],
  );
};

export const useLastValidCache = <T>(
  aui: AssistantClient,
  options: LastValidCacheOptions,
) => {
  const reportStale = useStaleReporter(aui, options);
  return useMemo(
    () => createLastValidCache<T>(reportStale, queueMicrotask),
    [reportStale],
  );
};

export const useLastValidCachePair = <TPrimary, TSibling>(
  aui: AssistantClient,
  options: LastValidCacheOptions,
) => {
  const reportStale = useStaleReporter(aui, options);
  return useMemo(
    () =>
      [
        createLastValidCache<TPrimary>(reportStale, queueMicrotask),
        createLastValidCache<TSibling>(null, queueMicrotask),
      ] as const,
    [reportStale],
  );
};
