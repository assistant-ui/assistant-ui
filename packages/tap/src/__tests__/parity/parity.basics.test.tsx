/** @vitest-environment jsdom */
/**
 * Baseline parity scenarios: mount/render counts, strict-mode ghost
 * invocations, memo caching, effect lifecycles, setState batching, async
 * updates, unmount. Runs in dev and prod via the vitest projects.
 */
import { useEffect, useMemo, useRef } from "react";
import { describeParity, type Scenario } from "./describeParity";
import * as shared from "./scenarios";

const scenarios: Scenario[] = [
  {
    name: "mount: render count, useState initializer ghost-invoked, first result kept",
    use: shared.useStateInitializers,
  },
  {
    name: "useMemo: ghost-invoked when computing, cached across passes and re-renders",
    use: shared.useMemoOnUpdate,
  },
  {
    name: "useMemo: first returned instance is the one kept",
    use: (log) => {
      let instance = 0;
      const obj = useMemo(() => ({ instance: ++instance }), []);
      const first = useRef(obj);
      log(`instance=${obj.instance} identity-stable=${first.current === obj}`);
    },
  },
  {
    name: "useReducer: initializer ghost-invoked, first result kept",
    use: shared.useReducerInitializer,
  },
  {
    name: "useReducer: dispatch reducer ghost-invoked",
    use: shared.useReducerDispatch,
    drive: async ({ api, act }) => {
      await act(() => api().dispatch(1));
    },
  },
  {
    name: "effects cycle mount, strict remount, deps",
    use: shared.useEffectLifecycles,
  },
  {
    name: "setState in effect",
    use: shared.useStateUpdateInEffect,
  },
  {
    name: "event-handler setState: single re-render, updater ghost-invoked",
    use: shared.useEventUpdater,
    drive: async ({ api, act }) => {
      await act(() => api().increment());
    },
  },
  {
    name: "event-handler setState: multiple setStates batch into one render",
    use: shared.useBatchedUpdates,
    drive: async ({ api, act }) => {
      await act(() => api().both());
    },
  },
  {
    name: "async setState from a promise scheduled in an effect",
    use: shared.usePromiseUpdate,
    drive: ({ settle }) => settle(),
  },
  {
    name: "async setState from a setTimeout scheduled in an effect",
    use: shared.useTimeoutUpdate,
    drive: ({ settle }) => settle(),
  },
  {
    name: "setState from the first strict effect mount survives its cleanup",
    use: shared.useFirstMountUpdate,
  },
  {
    name: "setState from both strict effect mounts: last value wins",
    use: shared.useBothMountUpdates,
  },
  {
    name: "updater setState from both strict effect mounts chains",
    react18ReplaysUpdaters: true,
    use: shared.useChainedMountUpdaters,
  },
  {
    name: "useReducer: dispatching the same state",
    use: shared.useSameStateReducer,
    drive: async ({ api, act }) => {
      await act(() => api().dispatch(0));
    },
  },
  {
    name: "updater returning a different value per invocation",
    react18ReplaysUpdaters: true,
    divergence: { bridge: "multiset" },
    use: shared.useImpureUpdater,
  },
  {
    name: "render-phase update: setState during render re-renders before committing",
    use: shared.useRenderPhaseUpdate,
  },
  {
    name: "unmount runs cleanups",
    use: (log) => {
      useEffect(() => {
        log("mount-1");
        return () => log("unmount-1");
      }, []);
      useEffect(() => {
        log("mount-2");
        return () => log("unmount-2");
      }, []);
    },
    unmountAtEnd: true,
  },
];

describeParity(scenarios);
