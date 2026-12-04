/* oxlint-disable react/set-state-in-effect, react/void-use-memo -- The event logs measure memo invocations and effect-triggered renders. */
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { Log } from "./describeParity";

export function useStateInitializers(log: Log) {
  const [a] = useState(() => {
    log("init-a");
    return 1;
  });
  const [b] = useState(() => {
    log("init-b");
    return 2;
  });
  log(`render a=${a} b=${b}`);
}

export function useMemoOnUpdate(log: Log) {
  const [n, setN] = useState(0);
  useMemo(() => {
    log(`memo n=${n}`);
    return n;
  }, [n]);
  log(`render n=${n}`);
  useEffect(() => {
    if (n === 0) setN(1);
  }, [n]);
}

export function useReducerInitializer(log: Log) {
  let initCount = 0;
  const [state] = useReducer(
    (s: number, a: number) => s + a,
    0,
    (arg: number) => {
      initCount++;
      log(`init-${initCount}`);
      return arg + initCount * 10;
    },
  );
  log(`render state=${state}`);
}

export function useReducerDispatch(log: Log) {
  const countRef = useRef(0);
  const [state, dispatch] = useReducer((s: number, _a: number) => {
    countRef.current++;
    const value = countRef.current * 100;
    log(`reducer-${countRef.current} state=${s} -> ${value}`);
    return value;
  }, 0);
  log(`render state=${state}`);
  return { dispatch };
}

export function useEffectLifecycles(log: Log) {
  const [n] = useState(0);
  useEffect(() => {
    log("e1-mount");
    return () => log("e1-unmount");
  });
  useEffect(() => {
    log("e2-mount");
    return () => log("e2-unmount");
  }, []);
  useEffect(() => {
    log(`e3-mount n=${n}`);
    return () => log(`e3-unmount n=${n}`);
  }, [n]);
}

export function useStateUpdateInEffect(log: Log) {
  const [count, setCount] = useState(0);
  log(`render ${count}`);
  useEffect(() => {
    log(`effect ${count}`);
    if (count === 0) setCount(1);
    return () => log(`cleanup ${count}`);
  }, [count]);
}

export function useEventUpdater(log: Log) {
  const [count, setCount] = useState(0);
  log(`render ${count}`);
  return {
    increment: () =>
      setCount((prev) => {
        log(`updater prev=${prev}`);
        return prev + 1;
      }),
  };
}

export function useBatchedUpdates(log: Log) {
  const [a, setA] = useState(0);
  const [b, setB] = useState(0);
  log(`render a=${a} b=${b}`);
  return {
    both: () => {
      setA(1);
      setB(2);
    },
  };
}

export function usePromiseUpdate(log: Log) {
  const [count, setCount] = useState(0);
  log(`render ${count}`);
  useEffect(() => {
    if (count === 0) {
      void Promise.resolve().then(() => {
        log("promise");
        setCount(1);
      });
    }
  }, [count]);
}

export function useTimeoutUpdate(log: Log) {
  const [count, setCount] = useState(0);
  log(`render ${count}`);
  useEffect(() => {
    if (count === 0) {
      // The cleanup matters: without it the strict double effect-mount
      // schedules two timers, and whether their dispatches batch into one
      // render is a race between the timer phase and the schedulers.
      const timer = setTimeout(() => {
        log("timeout");
        setCount(1);
      }, 5);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [count]);
}

export function useFirstMountUpdate(log: Log) {
  const [count, setCount] = useState(0);
  const runs = useRef(0);
  log(`render ${count}`);
  useEffect(() => {
    runs.current++;
    const n = runs.current;
    log(`mount#${n} count=${count}`);
    if (n === 1) setCount(1);
    return () => log(`cleanup#${n}`);
  }, []);
}

export function useBothMountUpdates(log: Log) {
  const [count, setCount] = useState(0);
  const runs = useRef(0);
  log(`render ${count}`);
  useEffect(() => {
    runs.current++;
    const n = runs.current;
    log(`mount#${n} count=${count}`);
    setCount(n === 1 ? 1 : 2);
    return () => log(`cleanup#${n}`);
  }, []);
}

export function useChainedMountUpdaters(log: Log) {
  const [count, setCount] = useState(0);
  const runs = useRef(0);
  log(`render ${count}`);
  useEffect(() => {
    runs.current++;
    const n = runs.current;
    setCount((prev) => {
      log(`updater#${n} prev=${prev}`);
      return prev + n;
    });
  }, []);
}

export function useSameStateReducer(log: Log) {
  const [state, dispatch] = useReducer((s: number) => s, 42);
  log(`render ${state}`);
  return { dispatch };
}

export function useImpureUpdater(log: Log) {
  const [count, setCount] = useState(0);
  const calls = useRef(0);
  log(`render ${count}`);
  useEffect(() => {
    log("effect mount");
    setCount((prev) => {
      calls.current++;
      log(`updater call #${calls.current} with prev=${prev}`);
      return calls.current === 1 ? 100 : 200;
    });
    return () => log("effect cleanup");
  }, []);
}

export function useRenderPhaseUpdate(log: Log) {
  const [count, setCount] = useState(0);
  log(`render ${count}`);
  if (count === 0) setCount(1);
}
