// React 18's act holds renders until its callback settles, so a task that waits on a render starts inside act and settles outside it, where React can commit what the task waits on.
export function createSettleOutsideAct(act, waitFor) {
  return async function settleOutsideAct(task) {
    let pending;
    await act(async () => {
      pending = task();
      pending.catch(() => {});
    });
    await waitFor(() => pending.then(settled, settled));
    await act(async () => {});
    return pending;
  };
}

const settled = () => {};

export function installFastRefresh(vi) {
  const rendererState = { current: undefined };
  const fiberRoots = new Set();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("__REACT_DEVTOOLS_GLOBAL_HOOK__", {
    supportsFiber: true,
    inject: (internals) => {
      rendererState.current = internals;
      return 1;
    },
    onScheduleFiberRoot: () => {},
    onCommitFiberRoot: (_id, root) => fiberRoots.add(root),
    onCommitFiberUnmount: () => {},
  });

  function scheduleRefresh(before, after, act) {
    const renderer = rendererState.current;
    if (!renderer) {
      throw new Error(
        "installFastRefresh must run before react-dom loads; no renderer was injected",
      );
    }
    const family = { current: after };
    renderer.setRefreshHandler((type) =>
      type === before || type === after ? family : undefined,
    );

    const schedule = () => {
      for (const root of fiberRoots) {
        renderer.scheduleRefresh(root, {
          staleFamilies: new Set(),
          updatedFamilies: new Set([family]),
        });
      }
    };
    if (act) return act(async () => schedule());
    schedule();
  }

  return { rendererState, fiberRoots, scheduleRefresh };
}

export function createRefreshRenderer(createRoot, act) {
  const roots = new Set();

  function render(element) {
    const root = createRoot(document.createElement("div"));
    roots.add(root);
    act(() => root.render(element));
    return {
      rerender: (next) => act(() => root.render(next)),
      unmount: () => {
        act(() => root.unmount());
        roots.delete(root);
      },
    };
  }

  function cleanup() {
    for (const root of roots) act(() => root.unmount());
    roots.clear();
  }

  return { render, cleanup };
}
