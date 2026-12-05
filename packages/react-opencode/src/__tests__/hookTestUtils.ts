import { vi, afterEach } from "vitest";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";

const { extrasRef } = vi.hoisted(() => ({
  extrasRef: { current: undefined as unknown },
}));

vi.mock("@assistant-ui/store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@assistant-ui/store")>()),
  useAuiState: ((selector: (s: unknown) => unknown) =>
    selector({
      thread: { extras: extrasRef.current },
    })) as typeof import("@assistant-ui/store").useAuiState,
}));

import { openCodeExtras } from "../openCodeExtras";
import { EMPTY_OPENCODE_THREAD_STATE } from "../openCodeThreadState";
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | undefined;

export const renderHookValue = <T>(useHook: () => T): T => {
  let captured!: T;
  const Probe = () => {
    captured = useHook();
    return null;
  };
  root ??= createRoot(document.createElement("div"));
  act(() => {
    root!.render(createElement(Probe));
  });
  return captured;
};

export const provideExtras = (over: Record<string, unknown>) => {
  extrasRef.current = openCodeExtras.provide({
    session: null,
    state: EMPTY_OPENCODE_THREAD_STATE,
    permissions: {},
    questions: {},
    fork: async () => "",
    revert: async () => {},
    unrevert: async () => {},
    cancel: async () => {},
    refresh: async () => {},
    replyToPermission: async () => {},
    replyToQuestion: async () => {},
    rejectQuestion: async () => {},
    ...over,
  } as Parameters<typeof openCodeExtras.provide>[0]);
};

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  extrasRef.current = undefined;
});
