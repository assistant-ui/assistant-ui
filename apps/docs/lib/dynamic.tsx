"use client";

import {
  lazy,
  Suspense,
  useSyncExternalStore,
  type ComponentType,
  type ReactNode,
} from "react";
import { preload } from "react-dom";

type Loader<P> = () => Promise<
  ComponentType<P> | { default: ComponentType<P> }
>;

type DynamicOptions = { ssr?: boolean; loading?: () => ReactNode };

const subscribe = () => () => {};
const useMounted = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

function createDynamic<P extends object>(
  load: Loader<P>,
  options: DynamicOptions,
  files: readonly string[],
) {
  const Lazy = lazy(async () => {
    const loaded = await load();
    return "default" in loaded ? loaded : { default: loaded };
  });
  const Loading = options.loading;
  const ssr = options.ssr ?? true;
  return function Dynamic(props: P) {
    // The crossorigin request matches the module fetch, so import() reuses
    // the preloaded file instead of downloading it again.
    if (ssr)
      for (const file of files)
        preload(`/${file}`, {
          as: "script",
          fetchPriority: "low",
          crossOrigin: "",
        });
    const mounted = useMounted();
    const fallback = Loading ? <Loading /> : null;
    if (!ssr && !mounted) return fallback;
    return (
      <Suspense fallback={fallback}>
        <Lazy {...props} />
      </Suspense>
    );
  };
}

/** Code-splits a component the way `next/dynamic` did: a fallback while it loads, and with `ssr: false` none of it on the server. */
export default function dynamic<P extends object>(
  load: Loader<P>,
  options: DynamicOptions = {},
) {
  return createDynamic(load, options, []);
}

/**
 * `dynamic` that also preloads `files`, the client files its import runs with,
 * the way `next/dynamic` did: a server render lists each as a low-priority
 * preload, except with `ssr: false`. `scripts/lazy-chunk-preloads.mts`
 * rewrites `dynamic(() => import("…"))` into this in the production server
 * build.
 */
dynamic.preloading =
  (files: readonly string[]) =>
  <P extends object>(load: Loader<P>, options: DynamicOptions = {}) =>
    createDynamic(load, options, files);
