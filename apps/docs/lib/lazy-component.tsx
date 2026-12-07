"use client";

import { lazy, type ComponentType, type ReactNode } from "react";
import { FallbackBoundary } from "./fallback-boundary";

/**
 * Guards a lazily loaded component at its definition: whatever `lazy(…)` or
 * `next/dynamic` returns renders inside a `FallbackBoundary`, so a chunk that
 * fails to load shows `fallback` (nothing by default) wherever the component
 * renders, instead of taking down the page. `lib/lazy-component.test.tsx`
 * fails on a `lazy(` or `dynamic(` call that is not wrapped in it.
 *
 * The result is a plain function component, not the lazy object: a client
 * reference already resolves through a lazy wrapper on the client, and React
 * rejects a lazy that resolves to another lazy (error #306).
 *
 * There is no Suspense boundary here on purpose. During hydration React keeps
 * the server HTML until the chunk arrives, and during a client navigation the
 * transition keeps the previous page up, so nothing flashes or shifts; a
 * Suspense boundary here would blank the component during a navigation
 * instead. Add one only where a click or state change swaps the component in.
 */
export function guardLazy<P extends object>(
  Lazy: ComponentType<P>,
  fallback: (props: P) => ReactNode = () => null,
): ComponentType<P> {
  const Guarded = (props: P) => (
    <FallbackBoundary fallback={fallback(props)}>
      <Lazy {...props} />
    </FallbackBoundary>
  );
  return Guarded;
}

/** Code-splits a component with `React.lazy`, guarded by `guardLazy`. */
export function lazyComponent<P extends object>(
  load: () => Promise<ComponentType<P>>,
  fallback?: (props: P) => ReactNode,
): ComponentType<P> {
  return guardLazy(
    lazy(() => load().then((component) => ({ default: component }))),
    fallback,
  );
}
