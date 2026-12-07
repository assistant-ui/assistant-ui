/* oxlint-disable react/rules-of-hooks -- this module deliberately routes hook calls between tap and React at runtime */
/* oxlint-disable react/exhaustive-deps -- dependency arrays are forwarded verbatim from the caller */
// Runtime drop-in for "react": forward everything from react, then override the
// hooks that have a tap equivalent so they route to tap inside a resource render
// and to React otherwise. Alias `react` to this module (build `output.paths` /
// vitest resolver) in code that can run inside a tap resource.
//
// This subpath ships no type declarations: the build reverts the aliased
// specifier back to `"react"` in emitted `.d.ts`, so consumer types resolve to
// React's own. The source-level TS2498 from the `export *` below is suppressed.
import React from "react";
import { peekResourceFiber } from "../core/helpers/execution-context";
import * as hooks from "../react-hooks";
import {
  attachDefaultValueToContext,
  isReadableTapContext,
} from "../core/context";
import { useReactEffectEvent } from "./useReactEffectEvent";
import { useId as useTapId } from "../react-hooks/useId";
import { useImperativeHandle as useTapImperativeHandle } from "../react-hooks/useImperativeHandle";

// @ts-expect-error -- @types/react uses `export =`; this is valid at runtime.
export * from "react";
export { default } from "react";

const inTap = () => peekResourceFiber() !== null;
const ReactRuntime = React as any;

// --- hooks with a tap equivalent: override the star-exported react hooks ---
export const useState = (initialState?: any) =>
  inTap() ? hooks.useState(initialState) : ReactRuntime.useState(initialState);

export const useReducer = (reducer: any, initialArg: any, init?: any) =>
  inTap()
    ? hooks.useReducer(reducer, initialArg, init)
    : ReactRuntime.useReducer(reducer, initialArg, init);

export const useRef = (initialValue?: any) =>
  inTap() ? hooks.useRef(initialValue) : ReactRuntime.useRef(initialValue);

export const useMemo = (factory: any, deps: any) =>
  inTap() ? hooks.useMemo(factory, deps) : ReactRuntime.useMemo(factory, deps);

export const useCallback = (callback: any, deps: any) =>
  inTap()
    ? hooks.useCallback(callback, deps)
    : ReactRuntime.useCallback(callback, deps);

export const useEffect = (effect: any, deps?: any) =>
  inTap()
    ? hooks.useEffect(effect, deps)
    : ReactRuntime.useEffect(effect, deps);

export const useLayoutEffect = (effect: any, deps?: any) =>
  inTap()
    ? hooks.useEffect(effect, deps)
    : ReactRuntime.useLayoutEffect(effect, deps);

export const useEffectEvent = (callback: any) =>
  inTap() ? hooks.useEffectEvent(callback) : useReactEffectEvent(callback);

export const useSyncExternalStore = (
  subscribe: any,
  getSnapshot: any,
  getServerSnapshot?: any,
) =>
  inTap()
    ? hooks.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
    : ReactRuntime.useSyncExternalStore(
        subscribe,
        getSnapshot,
        getServerSnapshot,
      );

export const useDebugValue = (value: any, format?: any) =>
  inTap()
    ? hooks.useDebugValue(value, format)
    : ReactRuntime.useDebugValue(value, format);

export const useInsertionEffect = (effect: any, deps?: any) =>
  inTap()
    ? hooks.useInsertionEffect(effect, deps)
    : ReactRuntime.useInsertionEffect(effect, deps);

export const useId = () => (inTap() ? useTapId() : ReactRuntime.useId());

export const useImperativeHandle = (ref: any, create: any, deps?: any) =>
  inTap()
    ? useTapImperativeHandle(ref, create, deps)
    : ReactRuntime.useImperativeHandle(ref, create, deps);

// Bundlers that pre-bundle this module with esbuild (Vite dev's optimizeDeps)
// drop the `export *` above because react is CommonJS, so every runtime export
// of React 18 and 19 is re-exported explicitly. Reading them off the default
// export leaves names a React version lacks undefined instead of failing to link.
export const {
  Activity,
  Component,
  Profiler,
  PureComponent,
  StrictMode,
  ViewTransition,
  act,
  addTransitionType,
  cache,
  cacheSignal,
  captureOwnerStack,
  createFactory,
  createRef,
  startTransition,
  unstable_act,
  unstable_useCacheRefresh,
  useActionState,
  useOptimistic,
  useTransition,
  version,
  __CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE,
  __COMPILER_RUNTIME,
  __SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED,
} = ReactRuntime;

export const forwardRef = (render: any) => ReactRuntime.forwardRef(render);

export const memo = (type: any, compare?: any) =>
  ReactRuntime.memo(type, compare);

export const Fragment = ReactRuntime.Fragment;

export const createElement = (...args: any[]) =>
  ReactRuntime.createElement(...args);

export const cloneElement = (...args: any[]) =>
  ReactRuntime.cloneElement(...args);

export const isValidElement = (value: any) =>
  ReactRuntime.isValidElement(value);

export const lazy = (load: any) => ReactRuntime.lazy(load);

export const Children = ReactRuntime.Children;

export const Suspense = ReactRuntime.Suspense;

export const useDeferredValue = (value: any, initialValue?: any) =>
  ReactRuntime.useDeferredValue(value, initialValue);

// React's react-server build has no createContext; a context made there is one
// only tap reads, like the standalone shim's.
export const createContext = (defaultValue: any) => {
  const context = ReactRuntime.createContext
    ? ReactRuntime.createContext(defaultValue)
    : {};
  attachDefaultValueToContext(context, defaultValue);
  return context;
};

export const use = (usable: any) => {
  if (inTap() && isReadableTapContext(usable)) return hooks.use(usable);
  if (ReactRuntime.use) return ReactRuntime.use(usable);
  if (isReadableTapContext(usable)) return ReactRuntime.useContext(usable);
  throw new Error("React.use() requires React 19 outside a tap resource.");
};

export const useContext = (context: any) =>
  inTap() && isReadableTapContext(context)
    ? hooks.use(context)
    : ReactRuntime.useContext(context);
