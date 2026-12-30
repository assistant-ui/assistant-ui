// @vitest-environment jsdom

import { renderHook } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ThreadViewportContext } from "../../../context/react/ThreadViewportContext";
import { useScrollLock } from "../../reasoning/useScrollLock";
import {
  mountTopAnchorReserve,
  type TopAnchorStore,
} from "./mountTopAnchorReserve";
import {
  getThreadViewportAutoScroll,
  makeThreadViewportStore,
} from "../../../context/stores/ThreadViewport";

class ResizeObserverMock {
  static callbacks: (() => void)[] = [];
  constructor(callback: () => void) {
    ResizeObserverMock.callbacks.push(callback);
  }
  observe = vi.fn();
  disconnect = vi.fn();
}

class MutationObserverMock {
  observe = vi.fn();
  disconnect = vi.fn();
}

const defineReadonlyNumber = (
  element: HTMLElement,
  key: "clientHeight" | "scrollHeight" | "offsetHeight" | "offsetTop",
  value: number,
) => {
  Object.defineProperty(element, key, { configurable: true, value });
};

type TestStoreState = Omit<
  ReturnType<TopAnchorStore["getState"]>,
  "registerContentInset"
>;

const makeStore = (initialState: TestStoreState) => {
  const listeners = new Set<() => void>();
  const registerContentInset = () => ({
    setHeight: () => {},
    unregister: () => {},
  });
  let state = { ...initialState, registerContentInset };

  return {
    store: {
      getState: () => state,
      subscribe: (listener: () => void) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    } satisfies TopAnchorStore,
    setState: (nextState: TestStoreState) => {
      state = { ...nextState, registerContentInset };
      for (const listener of listeners) listener();
    },
  };
};

const numericClamp = { tallerThan: 160, visibleHeight: 96 };
const activeTopAnchorTurn = { anchorId: "user-1", targetId: "assistant-1" };

describe("mountTopAnchorReserve", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    ResizeObserverMock.callbacks = [];
    vi.stubGlobal("ResizeObserver", ResizeObserverMock);
    vi.stubGlobal("MutationObserver", MutationObserverMock);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    document.body.replaceChildren();
  });

  it("adds enough stable reserve after the active assistant turn to make the top anchor reachable", () => {
    const viewport = document.createElement("div");
    const anchor = document.createElement("div");
    const target = document.createElement("div");
    const reserveHost = document.createElement("div");
    reserveHost.append(target);
    document.body.append(reserveHost);

    defineReadonlyNumber(viewport, "offsetTop", 0);
    defineReadonlyNumber(viewport, "clientHeight", 400);
    defineReadonlyNumber(viewport, "scrollHeight", 560);
    defineReadonlyNumber(anchor, "offsetTop", 220);
    defineReadonlyNumber(anchor, "offsetHeight", 64);
    viewport.scrollTo = vi.fn();

    const { store } = makeStore({
      turnAnchor: "top",
      element: { viewport, anchor, target },
      targetConfig: numericClamp,
      topAnchorTurn: activeTopAnchorTurn,
    });

    mountTopAnchorReserve(store);
    vi.runOnlyPendingTimers();

    const reserve = reserveHost.querySelector(
      "[data-aui-top-anchor-reserve]",
    ) as HTMLElement;

    expect(reserve).not.toBe(null);
    expect(reserve.previousElementSibling).toBe(target);
    expect(reserve.style.height).toBe("60px");
  });

  it("excludes the reserve from at-bottom state while a reply grows", () => {
    const offsetHeightDescriptor = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "offsetHeight",
    );
    Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
      configurable: true,
      get() {
        return Number.parseFloat(this.style.height || "0px");
      },
    });

    const viewport = document.createElement("div");
    const anchor = document.createElement("div");
    const target = document.createElement("div");
    viewport.append(anchor, target);
    document.body.append(viewport);

    let naturalScrollHeight = 500;
    Object.defineProperty(viewport, "clientHeight", {
      configurable: true,
      value: 560,
    });
    Object.defineProperty(viewport, "scrollHeight", {
      configurable: true,
      get: () => {
        const reserve = viewport.querySelector<HTMLElement>(
          "[data-aui-top-anchor-reserve]",
        );
        return (
          naturalScrollHeight + Number.parseFloat(reserve?.style.height || "0")
        );
      },
    });
    defineReadonlyNumber(viewport, "offsetTop", 0);
    defineReadonlyNumber(anchor, "offsetTop", 182);
    defineReadonlyNumber(anchor, "offsetHeight", 64);
    Object.defineProperty(anchor, "offsetParent", {
      configurable: true,
      value: viewport,
    });
    anchor.dataset.messageId = "msg-1";
    viewport.scrollTo = vi.fn(({ top }) => {
      viewport.scrollTop = Number(top);
    });

    const store = makeThreadViewportStore({ turnAnchor: "top" });
    store.setState({
      element: { viewport, anchor, target },
      targetConfig: numericClamp,
      topAnchorTurn: activeTopAnchorTurn,
    });
    const { controller } = getThreadViewportAutoScroll(store);
    controller.attach(viewport);
    const unmount = mountTopAnchorReserve(store);

    try {
      vi.runOnlyPendingTimers();
      expect(viewport.scrollTop).toBe(0);
      expect(store.getState().isAtBottom).toBe(true);

      vi.runOnlyPendingTimers();

      const reserve = viewport.querySelector<HTMLElement>(
        "[data-aui-top-anchor-reserve]",
      )!;
      expect(reserve.style.height).toBe("242px");
      expect(viewport.scrollTop).toBe(182);

      const footerInset = store.getState().registerContentInset(() => 48);
      footerInset.setHeight(48);
      expect(store.getState().height.inset).toBe(290);
      expect(store.getState().isAtBottom).toBe(true);

      naturalScrollHeight = 676;
      ResizeObserverMock.callbacks[0]!();
      expect(viewport.scrollHeight).toBe(918);
      expect(store.getState().isAtBottom).toBe(true);
      expect(store.getState().height.inset).toBe(290);

      ResizeObserverMock.callbacks[1]!();
      vi.runOnlyPendingTimers();
      expect(reserve.style.height).toBe("66px");
      expect(store.getState().height.inset).toBe(114);
      expect(store.getState().isAtBottom).toBe(true);

      naturalScrollHeight = 840;
      ResizeObserverMock.callbacks[0]!();
      expect(store.getState().isAtBottom).toBe(false);

      store.setState({
        topAnchorTurn: null,
        element: { viewport, anchor: null, target: null },
        targetConfig: null,
      });
      vi.runOnlyPendingTimers();
      expect(
        viewport.querySelector("[data-aui-top-anchor-reserve]"),
      ).toBeNull();
      expect(store.getState().height.inset).toBe(48);

      footerInset.unregister();
      expect(store.getState().height.inset).toBe(0);

      unmount();
      expect(store.getState().height.inset).toBe(0);
    } finally {
      unmount();
      controller.dispose();
      if (offsetHeightDescriptor) {
        Object.defineProperty(
          HTMLElement.prototype,
          "offsetHeight",
          offsetHeightDescriptor,
        );
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, "offsetHeight");
      }
    }
  });

  const mountActiveTurn = () => {
    const viewport = document.createElement("div");
    const anchor = document.createElement("div");
    const target = document.createElement("div");
    const reserveHost = document.createElement("div");
    reserveHost.append(target);
    document.body.append(reserveHost);

    defineReadonlyNumber(viewport, "offsetTop", 0);
    defineReadonlyNumber(viewport, "clientHeight", 400);
    defineReadonlyNumber(viewport, "scrollHeight", 560);
    defineReadonlyNumber(anchor, "offsetTop", 220);
    defineReadonlyNumber(anchor, "offsetHeight", 64);
    viewport.scrollTo = vi.fn();

    const initial = {
      turnAnchor: "top",
      element: { viewport, anchor, target },
      targetConfig: numericClamp,
      topAnchorTurn: activeTopAnchorTurn,
    } satisfies TestStoreState;
    const { store, setState } = makeStore(initial);

    const unmount = mountTopAnchorReserve(store);
    vi.runOnlyPendingTimers();

    const reserve = reserveHost.querySelector<HTMLElement>(
      "[data-aui-top-anchor-reserve]",
    )!;
    expect(reserve.isConnected).toBe(true);
    expect(reserve.style.height).toBe("60px");
    return { initial, reserveHost, reserve, setState, unmount };
  };

  it("preserves the reserve across a transient between-turns anchor gap", () => {
    const { initial, reserveHost, reserve, setState, unmount } =
      mountActiveTurn();
    const { viewport } = initial.element;
    const optimisticUserMessage = document.createElement("div");
    reserveHost.append(optimisticUserMessage);
    const appendSpy = vi.spyOn(reserveHost, "append");

    const betweenTurns = () => ({
      ...initial,
      element: { viewport, anchor: null, target: null },
      targetConfig: null,
    });
    setState(betweenTurns());
    vi.runOnlyPendingTimers();

    expect(reserve.isConnected).toBe(true);
    expect(reserve.style.height).toBe("60px");
    expect(reserve.previousElementSibling).toBe(optimisticUserMessage);
    expect(appendSpy).toHaveBeenCalledTimes(1);

    setState(betweenTurns());
    vi.runOnlyPendingTimers();

    expect(appendSpy).toHaveBeenCalledTimes(1);

    const nextAnchor = document.createElement("div");
    const nextTarget = document.createElement("div");
    reserveHost.append(nextTarget);
    defineReadonlyNumber(nextAnchor, "offsetTop", 236);
    defineReadonlyNumber(nextAnchor, "offsetHeight", 64);

    setState({
      turnAnchor: "top",
      element: { viewport, anchor: nextAnchor, target: nextTarget },
      targetConfig: numericClamp,
      topAnchorTurn: activeTopAnchorTurn,
    });
    vi.runOnlyPendingTimers();

    expect(reserve.previousElementSibling).toBe(nextTarget);

    unmount();
    expect(reserve.isConnected).toBe(false);
  });

  const gap = { anchor: null, target: null };
  const expiredTurn = { targetConfig: null, topAnchorTurn: null };

  it.each([
    ["the active turn is no longer valid", gap, expiredTurn],
    [
      "the viewport disappears during a gap",
      { ...gap, viewport: null },
      { targetConfig: null },
    ],
    [
      "top anchoring is disabled during a gap",
      gap,
      { targetConfig: null, turnAnchor: "bottom" },
    ],
    ["only the registered anchor unmounts", { anchor: null }, {}],
    ["only the registered target unmounts", { target: null }, {}],
    ["the viewport is unavailable", { viewport: null }, {}],
    ["top anchoring is disabled", {}, { turnAnchor: "bottom" }],
    ["the target config is cleared", {}, { targetConfig: null }],
  ] as const)("removes the reserve when %s", (_, elements, state) => {
    const { initial, reserve, setState, unmount } = mountActiveTurn();
    setState({
      ...initial,
      ...state,
      element: { ...initial.element, ...elements },
    });
    vi.runOnlyPendingTimers();
    expect(reserve.isConnected).toBe(false);
    expect(reserve.style.height).toBe("0px");
    unmount();
  });

  const mountPinnedViewport = () => {
    const viewport = document.createElement("div");
    const anchor = document.createElement("div");
    const target = document.createElement("div");
    const reserveHost = document.createElement("div");
    reserveHost.append(target);
    viewport.style.overflowY = "auto";
    viewport.append(anchor, reserveHost);
    document.body.append(viewport);

    let naturalScrollHeight = 560;

    defineReadonlyNumber(viewport, "offsetTop", 0);
    defineReadonlyNumber(viewport, "clientHeight", 400);
    Object.defineProperty(viewport, "scrollHeight", {
      configurable: true,
      get: () => {
        const reserve = document.querySelector<HTMLElement>(
          "[data-aui-top-anchor-reserve]",
        );
        return (
          naturalScrollHeight + Number.parseFloat(reserve?.style.height || "0")
        );
      },
    });
    defineReadonlyNumber(anchor, "offsetTop", 220);
    defineReadonlyNumber(anchor, "offsetHeight", 64);
    anchor.dataset.messageId = "msg-1";
    viewport.scrollTo = vi.fn(({ top }) => {
      viewport.scrollTop = Math.min(
        Number(top),
        viewport.scrollHeight - viewport.clientHeight,
      );
    });

    const store = makeThreadViewportStore({ turnAnchor: "top" });
    store.setState({
      element: { viewport, anchor, target },
      targetConfig: numericClamp,
      topAnchorTurn: activeTopAnchorTurn,
    });

    const unmount = mountTopAnchorReserve(store);
    vi.runOnlyPendingTimers();

    const reserve = reserveHost.querySelector<HTMLElement>(
      "[data-aui-top-anchor-reserve]",
    )!;
    Object.defineProperty(reserve, "offsetHeight", {
      configurable: true,
      get: () => Number.parseFloat(reserve.style.height || "0"),
    });
    vi.runOnlyPendingTimers();

    expect(viewport.scrollTo).toHaveBeenCalledTimes(1);
    expect(viewport.scrollTo).toHaveBeenLastCalledWith({
      top: 220,
      behavior: "smooth",
    });

    expect(viewport.scrollTop).toBe(220);
    viewport.dispatchEvent(new Event("scroll"));

    return {
      viewport,
      anchor,
      target,
      store,
      setState: store.setState,
      unmount,
      notifyLayout: () => ResizeObserverMock.callbacks.at(-1)!(),
      setNaturalScrollHeight: (height: number) => {
        naturalScrollHeight = height;
        viewport.scrollTop = Math.min(
          viewport.scrollTop,
          viewport.scrollHeight - viewport.clientHeight,
        );
      },
    };
  };

  const mountDisclosure = () => {
    const { target, store, unmount, ...turn } = mountPinnedViewport();
    const lock = renderHook(() => useScrollLock({ current: target }, 200), {
      wrapper: ({ children }) =>
        createElement(
          ThreadViewportContext.Provider,
          { value: { useThreadViewport: store } },
          children,
        ),
    });

    return {
      ...turn,
      lock: lock.result.current,
      unmount: () => {
        lock.unmount();
        unmount();
      },
    };
  };

  it("keeps the pin when a disclosure locks after layout but before the scroll event", () => {
    const { viewport, lock, setNaturalScrollHeight, unmount } =
      mountDisclosure();
    setNaturalScrollHeight(450);
    expect(viewport.scrollTop).toBe(110);
    lock();
    setNaturalScrollHeight(560);
    viewport.dispatchEvent(new Event("scroll"));
    vi.runAllTimers();
    expect(viewport.scrollTop).toBe(220);
    unmount();
  });

  it("lets a slow scroll leave a fractional pin", () => {
    // `scrollHeight` and `clientHeight` are whole pixels, so a fractional pin
    // can sit just past their difference.
    const { viewport, setNaturalScrollHeight, unmount } = mountPinnedViewport();
    setNaturalScrollHeight(559);
    viewport.scrollTop = 219.8;
    viewport.dispatchEvent(new Event("scroll"));
    viewport.scrollTop = 218.5;
    viewport.dispatchEvent(new Event("scroll"));
    vi.runAllTimers();
    expect(viewport.scrollTop).toBe(218.5);
    unmount();
  });

  it("keeps the pin across two status removals even if the second scroll event arrives late", () => {
    const { viewport, setNaturalScrollHeight, notifyLayout, unmount } =
      mountPinnedViewport();
    setNaturalScrollHeight(512);
    expect(viewport.scrollTop).toBe(172);
    viewport.dispatchEvent(new Event("scroll"));
    notifyLayout();
    vi.advanceTimersToNextFrame();
    expect(viewport.scrollTop).toBe(220);

    setNaturalScrollHeight(500);
    expect(viewport.scrollTop).toBe(208);
    notifyLayout();
    vi.advanceTimersToNextFrame();
    viewport.dispatchEvent(new Event("scroll"));
    expect(viewport.scrollTop).toBe(220);
    unmount();
  });

  it("respects a reader scroll between a clamp and the reserve update", () => {
    const { viewport, setNaturalScrollHeight, unmount } = mountPinnedViewport();
    setNaturalScrollHeight(512);
    viewport.dispatchEvent(new Event("scroll"));
    viewport.scrollTop = 100;
    viewport.dispatchEvent(new Event("scroll"));
    vi.runAllTimers();
    expect(viewport.scrollTop).toBe(100);
    unmount();
  });

  it("restores the pre-clamp position when the old offset becomes unreachable", () => {
    const { viewport, setNaturalScrollHeight } = mountPinnedViewport();

    setNaturalScrollHeight(400);
    viewport.scrollTop = 60;
    viewport.dispatchEvent(new Event("scroll"));
    setNaturalScrollHeight(560);
    vi.runOnlyPendingTimers();

    expect(viewport.scrollTo).toHaveBeenCalledTimes(2);
    expect(viewport.scrollTo).toHaveBeenLastCalledWith({
      top: 220,
      behavior: "instant",
    });
  });

  it("does not undo a reachable scrollIntoView movement", () => {
    const { viewport, target, notifyLayout } = mountPinnedViewport();
    target.scrollIntoView = vi.fn(() => {
      viewport.scrollTop = 100;
      viewport.dispatchEvent(new Event("scroll"));
    });

    target.scrollIntoView();
    notifyLayout();
    vi.runOnlyPendingTimers();

    expect(viewport.scrollTo).toHaveBeenCalledTimes(1);
  });

  it("does not undo reachable focus scrolling", () => {
    const { viewport, target, notifyLayout } = mountPinnedViewport();
    const input = document.createElement("input");
    target.append(input);

    input.focus();
    viewport.scrollTop = 100;
    viewport.dispatchEvent(new Event("scroll"));
    notifyLayout();
    vi.runOnlyPendingTimers();

    expect(viewport.scrollTo).toHaveBeenCalledTimes(1);
  });

  it("does not restore an out-of-range movement that did not land at the maximum", () => {
    const { viewport, setNaturalScrollHeight, notifyLayout } =
      mountPinnedViewport();

    setNaturalScrollHeight(400);
    viewport.scrollTop = 40;
    viewport.dispatchEvent(new Event("scroll"));
    setNaturalScrollHeight(560);
    notifyLayout();
    vi.runOnlyPendingTimers();

    expect(viewport.scrollTo).toHaveBeenCalledTimes(1);
  });

  it("restores at most once per anchor turn", () => {
    const { viewport, setNaturalScrollHeight, notifyLayout } =
      mountPinnedViewport();

    setNaturalScrollHeight(400);
    viewport.scrollTop = 60;
    viewport.dispatchEvent(new Event("scroll"));
    setNaturalScrollHeight(560);
    vi.runOnlyPendingTimers();
    expect(viewport.scrollTo).toHaveBeenCalledTimes(2);

    viewport.scrollTop = 220;
    viewport.dispatchEvent(new Event("scroll"));
    setNaturalScrollHeight(400);
    viewport.scrollTop = 60;
    viewport.dispatchEvent(new Event("scroll"));
    setNaturalScrollHeight(560);
    notifyLayout();
    vi.runOnlyPendingTimers();
    expect(viewport.scrollTo).toHaveBeenCalledTimes(2);

    // Staying there must not count as pinned when the content shrinks again.
    setNaturalScrollHeight(400);
    notifyLayout();
    vi.runOnlyPendingTimers();
    expect(viewport.scrollTo).toHaveBeenCalledTimes(2);
    expect(viewport.scrollTop).toBe(60);
  });

  it("drops a pending restore across an anchor-gap thread transition", () => {
    const { viewport, setState, setNaturalScrollHeight } =
      mountPinnedViewport();

    setNaturalScrollHeight(400);
    viewport.scrollTop = 60;
    viewport.dispatchEvent(new Event("scroll"));

    setState({
      turnAnchor: "top",
      element: { viewport, anchor: null, target: null },
      targetConfig: null,
      topAnchorTurn: activeTopAnchorTurn,
    });
    vi.runOnlyPendingTimers();

    const nextAnchor = document.createElement("div");
    const nextTarget = document.createElement("div");
    document.body.append(nextTarget);
    defineReadonlyNumber(nextAnchor, "offsetTop", 480);
    defineReadonlyNumber(nextAnchor, "offsetHeight", 64);
    nextAnchor.dataset.messageId = "msg-2";

    setState({
      turnAnchor: "top",
      element: { viewport, anchor: nextAnchor, target: nextTarget },
      targetConfig: numericClamp,
      topAnchorTurn: { anchorId: "user-2", targetId: "assistant-2" },
    });
    setNaturalScrollHeight(560);
    vi.runOnlyPendingTimers();
    vi.runOnlyPendingTimers();

    expect(viewport.scrollTo).toHaveBeenCalledTimes(2);
    expect(viewport.scrollTo).toHaveBeenLastCalledWith({
      top: 480,
      behavior: "smooth",
    });
  });

  it("does not repeat the smooth top-anchor scroll for the same message", () => {
    const viewport = document.createElement("div");
    const anchor = document.createElement("div");
    const target = document.createElement("div");
    document.body.append(target);

    defineReadonlyNumber(viewport, "offsetTop", 0);
    defineReadonlyNumber(viewport, "clientHeight", 400);
    defineReadonlyNumber(viewport, "scrollHeight", 560);
    defineReadonlyNumber(anchor, "offsetTop", 220);
    defineReadonlyNumber(anchor, "offsetHeight", 64);
    anchor.dataset.messageId = "msg-1";
    viewport.scrollTo = vi.fn();

    const { store, setState } = makeStore({
      turnAnchor: "top",
      element: { viewport, anchor, target },
      targetConfig: numericClamp,
      topAnchorTurn: activeTopAnchorTurn,
    });

    mountTopAnchorReserve(store);
    vi.runOnlyPendingTimers();

    expect(viewport.scrollTo).not.toHaveBeenCalled();

    vi.runOnlyPendingTimers();

    expect(viewport.scrollTo).toHaveBeenCalledTimes(1);

    setState({
      turnAnchor: "top",
      element: { viewport, anchor, target },
      targetConfig: numericClamp,
      topAnchorTurn: activeTopAnchorTurn,
    });
    vi.runOnlyPendingTimers();

    expect(viewport.scrollTo).toHaveBeenCalledTimes(1);
  });
});
