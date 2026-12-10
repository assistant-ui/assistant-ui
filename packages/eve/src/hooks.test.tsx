// @vitest-environment jsdom

import { renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { extrasRef } = vi.hoisted(() => ({
  extrasRef: { current: undefined as unknown },
}));

vi.mock("@assistant-ui/store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@assistant-ui/store")>()),
  useAui: (() => ({
    thread: { getState: () => ({ extras: extrasRef.current }) },
  })) as unknown as typeof import("@assistant-ui/store").useAui,
  useAuiState: ((selector: (s: unknown) => unknown) =>
    selector({
      thread: { extras: extrasRef.current },
    })) as typeof import("@assistant-ui/store").useAuiState,
}));

import { eveExtras, type EveRuntimeExtras } from "./eveExtras";
import {
  useEveError,
  useEveEvents,
  useEveReset,
  useEveRespond,
  useEveSend,
  useEveSession,
  useEveView,
} from "./hooks";

const provideExtras = (over: Partial<EveRuntimeExtras>) =>
  eveExtras.provide({
    error: undefined,
    events: [],
    session: {} as EveRuntimeExtras["session"],
    view: {} as EveRuntimeExtras["view"],
    respond: vi.fn() as unknown as EveRuntimeExtras["respond"],
    send: vi.fn() as unknown as EveRuntimeExtras["send"],
    reset: () => {},
    ...over,
  });

afterEach(() => {
  extrasRef.current = undefined;
});

describe("Eve accessor hooks", () => {
  it("reads the session error from the runtime extras", () => {
    const error = new Error("boom");
    extrasRef.current = provideExtras({ error });

    expect(renderHook(() => useEveError()).result.current).toBe(error);
  });

  it("reads the session cursor from the runtime extras", () => {
    const session = {
      sessionId: "s1",
    } as unknown as EveRuntimeExtras["session"];
    extrasRef.current = provideExtras({ session });

    expect(renderHook(() => useEveSession()).result.current).toBe(session);
  });

  it("reads the server event stream from the runtime extras", () => {
    const events = [
      { type: "session.started" },
    ] as unknown as EveRuntimeExtras["events"];
    extrasRef.current = provideExtras({ events });

    expect(renderHook(() => useEveEvents()).result.current).toBe(events);
  });

  it("reads the current Eve session view from the runtime extras", () => {
    const view = { turn: "active" } as unknown as EveRuntimeExtras["view"];
    extrasRef.current = provideExtras({ view });

    expect(renderHook(() => useEveView()).result.current).toBe(view);
  });

  it("forwards native turn policy options through useEveSend", async () => {
    const send = vi.fn();
    extrasRef.current = provideExtras({
      send: send as unknown as EveRuntimeExtras["send"],
    });

    await renderHook(() => useEveSend()).result.current("follow-up", {
      turnPolicy: "queue",
    });

    expect(send).toHaveBeenCalledWith("follow-up", { turnPolicy: "queue" });
  });

  it("forwards answers through useEveRespond", async () => {
    const respond = vi.fn();
    extrasRef.current = provideExtras({
      respond: respond as unknown as EveRuntimeExtras["respond"],
    });
    const answers = [{ interactionId: "req_1", text: "answer" }] as Parameters<
      EveRuntimeExtras["respond"]
    >[0];

    await renderHook(() => useEveRespond()).result.current(answers);

    expect(respond).toHaveBeenCalledWith(answers);
  });

  it("reads reset from the runtime extras", () => {
    const reset = vi.fn();
    extrasRef.current = provideExtras({ reset });

    renderHook(() => useEveReset()).result.current();

    expect(reset).toHaveBeenCalledTimes(1);
  });

  it("supplies fallbacks outside an Eve runtime, and defers the reset throw to invocation", () => {
    expect(renderHook(() => useEveError()).result.current).toBeUndefined();
    expect(renderHook(() => useEveSession()).result.current).toBeUndefined();

    const events = renderHook(() => useEveEvents()).result.current;
    expect(events).toEqual([]);
    expect(renderHook(() => useEveEvents()).result.current).toBe(events);
    expect(Object.isFrozen(events)).toBe(true);

    expect(renderHook(() => useEveView()).result.current).toBeUndefined();

    const reset = renderHook(() => useEveReset()).result.current;
    expect(() => reset()).toThrow("useEveAgentRuntime");

    const send = renderHook(() => useEveSend()).result.current;
    expect(() => send("follow-up")).toThrow("useEveAgentRuntime");

    const respond = renderHook(() => useEveRespond()).result.current;
    expect(() => respond([])).toThrow("useEveAgentRuntime");
  });
});
