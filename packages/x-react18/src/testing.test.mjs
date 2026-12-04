import assert from "node:assert/strict";
import test from "node:test";
import {
  createRefreshRenderer,
  createSettleOutsideAct,
  installFastRefresh,
} from "./testing.mjs";

function harness() {
  const calls = [];
  return {
    calls,
    act: async (callback) => {
      calls.push("act:start");
      await callback();
      calls.push("act:end");
    },
    waitFor: async (callback) => {
      calls.push("waitFor:start");
      await callback();
      calls.push("waitFor:end");
    },
  };
}

test("settles the task between the initial and final act calls", async () => {
  const { calls, act, waitFor } = harness();
  const settleOutsideAct = createSettleOutsideAct(act, waitFor);

  const result = await settleOutsideAct(async () => {
    calls.push("task");
    return 42;
  });

  assert.equal(result, 42);
  assert.deepEqual(calls, [
    "act:start",
    "task",
    "act:end",
    "waitFor:start",
    "waitFor:end",
    "act:start",
    "act:end",
  ]);
});

test("propagates a task rejection from the returned promise", async () => {
  const { act, waitFor } = harness();
  const settleOutsideAct = createSettleOutsideAct(act, waitFor);
  const rejection = new Error("task failed");

  await assert.rejects(
    settleOutsideAct(() => Promise.reject(rejection)),
    (error) => {
      assert.equal(error, rejection);
      return true;
    },
  );
});

function stubVi() {
  const globals = new Map();
  return { globals, stubGlobal: (name, value) => globals.set(name, value) };
}

test("installFastRefresh captures the renderer and committed roots", () => {
  const vi = stubVi();
  const { rendererState, fiberRoots } = installFastRefresh(vi);
  const hook = vi.globals.get("__REACT_DEVTOOLS_GLOBAL_HOOK__");
  const renderer = {};

  assert.equal(vi.globals.get("IS_REACT_ACT_ENVIRONMENT"), true);
  assert.equal(hook.inject(renderer), 1);
  hook.onCommitFiberRoot(1, "root");

  assert.equal(rendererState.current, renderer);
  assert.deepEqual([...fiberRoots], ["root"]);
});

test("scheduleRefresh refreshes every root with one family, inside act when given", async () => {
  const vi = stubVi();
  const { scheduleRefresh } = installFastRefresh(vi);
  const hook = vi.globals.get("__REACT_DEVTOOLS_GLOBAL_HOOK__");
  const scheduled = [];
  let resolve;
  hook.inject({
    setRefreshHandler: (handler) => (resolve = handler),
    scheduleRefresh: (root, update) => scheduled.push([root, update]),
  });
  hook.onCommitFiberRoot(1, "a");
  hook.onCommitFiberRoot(1, "b");
  const Before = () => null;
  const After = () => null;

  scheduleRefresh(Before, After);
  assert.deepEqual(
    scheduled.map(([root]) => root),
    ["a", "b"],
  );
  const family = resolve(Before);
  assert.equal(family.current, After);
  assert.equal(resolve(After), family);
  assert.equal(
    resolve(() => null),
    undefined,
  );
  assert.deepEqual([...scheduled[0][1].updatedFamilies], [family]);

  const acts = [];
  await scheduleRefresh(Before, After, async (callback) => {
    acts.push("act");
    await callback();
  });
  assert.deepEqual(acts, ["act"]);
  assert.equal(scheduled.length, 4);
});

test("scheduleRefresh fails clearly when react-dom loaded first", () => {
  const { scheduleRefresh } = installFastRefresh(stubVi());
  assert.throws(() => scheduleRefresh(1, 2), /before react-dom loads/);
});

test("createRefreshRenderer unmounts every root it still tracks", () => {
  const previous = globalThis.document;
  globalThis.document = { createElement: () => ({}) };
  try {
    const calls = [];
    let next = 0;
    const createRoot = () => {
      const id = next++;
      return {
        render: () => calls.push(`render:${id}`),
        unmount: () => calls.push(`unmount:${id}`),
      };
    };
    const { render, cleanup } = createRefreshRenderer(createRoot, (cb) => cb());

    const first = render("a");
    render("b");
    first.rerender("c");
    first.unmount();
    cleanup();
    cleanup();

    assert.deepEqual(calls, [
      "render:0",
      "render:1",
      "render:0",
      "unmount:0",
      "unmount:1",
    ]);
  } finally {
    globalThis.document = previous;
  }
});
