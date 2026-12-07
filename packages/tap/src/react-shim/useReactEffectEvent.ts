import React from "react";

// Read off the default export: React's react-server build lacks
// useInsertionEffect, and a named import of it fails to link in Node.
const ReactRuntime = React as any;

// Keep this local so @assistant-ui/tap stays runtime-dependency-free.
function useReactEffectEventShim<T extends (...args: any[]) => any>(
  callback: T,
): T {
  const callbackRef = ReactRuntime.useRef(callback);

  ReactRuntime.useInsertionEffect(() => {
    callbackRef.current = callback;
  });

  return ReactRuntime.useCallback(
    ((...args: Parameters<T>) => callbackRef.current(...args)) as T,
    [],
  );
}

export const useReactEffectEvent: typeof useReactEffectEventShim =
  ReactRuntime.useEffectEvent ?? useReactEffectEventShim;
