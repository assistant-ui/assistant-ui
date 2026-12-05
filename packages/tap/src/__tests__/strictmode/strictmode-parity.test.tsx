/** @vitest-environment jsdom */
/**
 * Differential StrictMode parity suite.
 *
 * tap's hooks are React's hooks (imported from "react" and resolved through the
 * dispatcher inside resource renders), so the same scenario body can run in
 * three worlds:
 *
 *  1. react    — as a component under <StrictMode>
 *  2. bridge   — as a resource hosted via useResource inside <StrictMode>
 *  3. tap root — as a resource under createTapRoot (self-emulated strict mode)
 *
 * Each scenario runs in the react world to capture the expected event log,
 * then the tests assert the tap worlds produce the identical log. React is the
 * source of truth; there are no hand-maintained expected sequences to drift.
 */

import { describe, it, expect, afterEach } from "vitest";
import { StrictMode, useEffect, useMemo, useRef, version } from "react";
import { render, act, cleanup } from "@testing-library/react";
import { resource } from "../../core/resource";
import { createTapRoot } from "../../core/createTapRoot";
import { flushTapSync, scheduleTask } from "../../core/scheduler";
import { useResource } from "../../index";
import { cleanupAllResources } from "../test-utils";
import * as shared from "../parity/scenarios";

const onReact18 = version.startsWith("18.");

type Log = (event: string) => void;

type DriveContext = {
  /** Latest value returned by the scenario body. */
  api: () => any;
  /** Dispatch an update like an event handler would (act / flushTapSync). */
  act: (fn: () => void) => void;
  /** Wait for async work (promises, scheduler flushes) to settle. */
  settle: () => Promise<void>;
};

type Scenario = {
  name: string;
  use: (log: Log) => any;
  drive?: (ctx: DriveContext) => void | Promise<void>;
  unmountAtEnd?: boolean;
  /**
   * Documented divergence: in the bridge world, a dispatch rides through the
   * host's React reducer so tap state stays replayable under concurrent React.
   * The dispatch-time eager invocation of an updater is therefore deferred to
   * the host's next render. Only the ORDER of invocations differs (and only
   * for impure updaters, which the log is a detector for); the invocation
   * multiset and final state must still match React exactly.
   */
  bridgeDefersEagerInvocation?: boolean;
  /**
   * React 18's StrictMode replay re-runs the updaters this scenario logs,
   * which React 19's replay and the bridge do not, so the bridge's log
   * differs on React 18.
   */
  react18ReplaysUpdaters?: boolean;
};

const settleDelay = () => new Promise<void>((r) => setTimeout(r, 30));

// A timer that expires in the same timers phase as the delay queues tap's flush
// behind it; a scheduled task drains that flush, as act drains React's.
const settleTapRoot = async () => {
  await settleDelay();
  await new Promise<void>((resolve) => scheduleTask(resolve));
};

/** Shared React driver for the `react` and `bridge` worlds. */
const runInReact = async (
  scenario: Scenario,
  useBody: (log: Log) => any,
): Promise<string[]> => {
  const events: string[] = [];
  // The run ends before the view is torn down; stop logging so the teardown's
  // effect cleanups don't leak into the captured log.
  let done = false;
  const log: Log = (e) => void (done || events.push(e));
  let api: any;
  function Probe() {
    api = useBody(log);
    return null;
  }
  const view = render(
    <StrictMode>
      <Probe />
    </StrictMode>,
  );
  await scenario.drive?.({
    api: () => api,
    act: (fn) => act(fn),
    settle: () => act(settleDelay),
  });
  if (scenario.unmountAtEnd) view.unmount();
  done = true;
  return events;
};

const runReact = (scenario: Scenario) =>
  runInReact(scenario, (log) => scenario.use(log));

const runBridge = (scenario: Scenario) => {
  const useScenario = (props: { log: Log }) => scenario.use(props.log);
  const Scenario = resource(useScenario);
  return runInReact(scenario, (log) => useResource(Scenario({ log })));
};

const runTapRoot = async (scenario: Scenario): Promise<string[]> => {
  const events: string[] = [];
  const log: Log = (e) => events.push(e);
  const root = createTapRoot(function Root() {
    return scenario.use(log);
  });
  await scenario.drive?.({
    api: () => root.getValue(),
    act: (fn) => flushTapSync(fn),
    settle: settleTapRoot,
  });
  if (scenario.unmountAtEnd) root.unmount();
  return events;
};

const scenarios: Scenario[] = [
  {
    name: "mount: double render, useState initializer ghost-invoked, first result kept",
    use: shared.useStateInitializers,
  },
  {
    name: "useMemo: ghost-invoked when computing, cached across passes and re-renders",
    use: shared.useMemoOnUpdate,
  },
  {
    name: "memo identity is stable across the strict double render",
    use: (log) => {
      const obj = useMemo(() => ({}), []);
      const first = useRef(obj);
      log(`identity-stable=${first.current === obj}`);
    },
  },
  {
    name: "useReducer: initializer ghost-invoked, first result kept",
    use: shared.useReducerInitializer,
  },
  {
    name: "useReducer: dispatch reducer ghost-invoked",
    use: shared.useReducerDispatch,
    drive: ({ api, act }) => {
      act(() => api().dispatch(1));
    },
  },
  {
    name: "effects cycle mount → unmount → mount",
    use: shared.useEffectLifecycles,
  },
  {
    name: "setState in effect",
    use: shared.useStateUpdateInEffect,
  },
  {
    name: "event-handler setState: single double render, updater ghost-invoked",
    use: shared.useEventUpdater,
    drive: ({ api, act }) => {
      act(() => api().increment());
    },
  },
  {
    name: "event-handler setState: multiple setStates batch into one render",
    use: shared.useBatchedUpdates,
    drive: ({ api, act }) => {
      act(() => api().both());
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
    drive: ({ api, act }) => {
      act(() => api().dispatch(0));
    },
  },
  {
    name: "updater returning a different value per invocation",
    react18ReplaysUpdaters: true,
    bridgeDefersEagerInvocation: true,
    use: shared.useImpureUpdater,
  },
  {
    name: "unmount runs cleanups",
    use: (log) => {
      useEffect(() => {
        log("mount");
        return () => log("unmount");
      }, []);
    },
    unmountAtEnd: true,
  },
];

describe("StrictMode parity (React vs tap)", () => {
  afterEach(() => {
    cleanupAllResources();
    cleanup();
  });

  for (const scenario of scenarios) {
    describe(scenario.name, () => {
      let reactLog: Promise<string[]> | undefined;
      const getReactLog = () => (reactLog ??= runReact(scenario));

      it.skipIf(onReact18 && scenario.react18ReplaysUpdaters)(
        "tap-in-React bridge matches React",
        async () => {
          const expected = await getReactLog();
          cleanup();
          const bridgeLog = await runBridge(scenario);
          if (scenario.bridgeDefersEagerInvocation) {
            expect([...bridgeLog].sort()).toEqual([...expected].sort());
          } else {
            expect(bridgeLog).toEqual(expected);
          }
        },
      );

      // The tap root emulates React 19's StrictMode replay, which reuses hook state that React 18's replay recomputes.
      it.skipIf(onReact18)("tap root matches React", async () => {
        const expected = await getReactLog();
        cleanup();
        const tapLog = await runTapRoot(scenario);
        expect(tapLog).toEqual(expected);
      });
    });
  }
});

describe("render-phase update: setState during render", () => {
  afterEach(() => {
    cleanupAllResources();
    cleanup();
  });

  const scenario = {
    name: "render-phase update",
    use: shared.useRenderPhaseUpdate,
  };

  // React 18's StrictMode replay starts over from the initial state, so it repeats the render-phase update pass.
  it.skipIf(onReact18)("React re-renders with the new state", async () => {
    const events = await runReact(scenario);
    expect(events).toEqual(["render 0", "render 1", "render 1"]);
  });

  it("tap matches", async () => {
    const events = await runTapRoot(scenario);
    expect(events).toEqual(["render 0", "render 1", "render 1"]);
  });
});
