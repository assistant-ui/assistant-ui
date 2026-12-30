"use client";

import {
  computeTopAnchorReserve,
  computeTopAnchorTargetScrollTop,
} from "./computeTopAnchorSlack";
import { createReserveObservers } from "./createReserveObservers";
import {
  createReserveElement,
  getAnchorId,
  setReserveHeight,
  snapScrollTop,
} from "./topAnchorUtils";

type ContentInsetHandle = {
  setHeight(height: number): void;
  unregister(): void;
};

/**
 * Minimal slice of `ThreadViewportStore` that the top-anchor reserve needs.
 * Decoupling from the full store keeps `mountTopAnchorReserve` testable in
 * isolation and re-usable from any consumer that can adapt to this shape.
 */
export type TopAnchorStore = {
  getState(): {
    turnAnchor: "top" | "bottom";
    element: {
      viewport: HTMLElement | null;
      anchor: HTMLElement | null;
      target: HTMLElement | null;
    };
    targetConfig: {
      tallerThan: number;
      visibleHeight: number;
    } | null;
    topAnchorTurn: {
      readonly anchorId: string;
      readonly targetId: string;
    } | null;
    registerContentInset(measure?: () => number): ContentInsetHandle;
  };
  subscribe(fn: () => void): () => void;
};

const createFrameScheduler = (fn: () => void) => {
  let frame: number | null = null;

  return {
    schedule: () => {
      if (frame !== null) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        fn();
      });
    },
    cancel: () => {
      if (frame !== null) {
        cancelAnimationFrame(frame);
        frame = null;
      }
    },
  };
};

const clampRestorers = new WeakMap<TopAnchorStore, () => void>();

/** Undoes a range clamp of the pinned position before a caller reads it. */
export const restoreTopAnchorClamp = (store: TopAnchorStore) =>
  clampRestorers.get(store)?.();

export const mountTopAnchorReserve = (store: TopAnchorStore) => {
  let reserve: HTMLElement | null = null;
  let reserveInset: ContentInsetHandle | null = null;
  let lastScrolledAnchorId: string | undefined;

  let listenedViewport: HTMLElement | null = null;
  let lastScrollTop = 0;
  let clampedAt: number | null = null;
  let restoredThisTurn = false;
  let lastAppliedTarget: number | null = null;

  const clearRestore = () => {
    clampedAt = null;
    lastAppliedTarget = null;
  };

  const removeReserve = () => {
    if (!reserve) return;
    setReserveHeight(reserve, 0);
    reserve.remove();
    reserve = null;
    reserveInset?.unregister();
    reserveInset = null;
  };

  const wasPinnedAtLastScroll = () =>
    lastAppliedTarget !== null &&
    Math.abs(lastScrollTop - lastAppliedTarget) <= 1;

  const isClamped = (viewport: HTMLElement) => {
    if (!wasPinnedAtLastScroll()) return false;
    const scrollTop = viewport.scrollTop;
    const maxScrollTop = Math.max(
      0,
      viewport.scrollHeight - viewport.clientHeight,
    );
    // A range clamp starts beyond the new maximum and lands on it.
    return (
      scrollTop < lastScrollTop &&
      lastScrollTop > maxScrollTop + 1 &&
      Math.abs(scrollTop - maxScrollTop) <= 1
    );
  };

  const handleScroll = () => {
    const viewport = listenedViewport;
    if (!viewport) return;
    if (isClamped(viewport)) {
      clampedAt = viewport.scrollTop;
      scheduler.schedule();
    } else {
      clampedAt = null;
      lastScrollTop = viewport.scrollTop;
    }
  };

  const listenViewport = (viewport: HTMLElement | null) => {
    if (listenedViewport === viewport) return;
    if (listenedViewport) {
      listenedViewport.removeEventListener("scroll", handleScroll);
    }
    listenedViewport = viewport;
    restoredThisTurn = false;
    clearRestore();
    if (viewport) {
      viewport.addEventListener("scroll", handleScroll, { passive: true });
      lastScrollTop = viewport.scrollTop;
    }
  };

  function apply() {
    const state = store.getState();
    const { viewport, anchor, target } = state.element;
    const clamp = state.targetConfig;

    listenViewport(state.turnAnchor === "top" ? viewport : null);

    if (state.turnAnchor !== "top" || !viewport) {
      observers.disconnect();
      clearRestore();
      removeReserve();
      return;
    }

    if (!anchor && !target && !clamp && state.topAnchorTurn) {
      // ThreadViewport clears this state once the stored pair stops being the
      // trailing turn (followed at most by pending user messages), so reaching
      // here means the anchor gap is transient and the next run is imminent.
      observers.disconnect();
      clearRestore();
      if (
        reserve?.parentElement &&
        reserve.parentElement.lastElementChild !== reserve
      ) {
        reserve.parentElement.append(reserve);
      }
      return;
    }

    if (!anchor || !target || !clamp) {
      observers.disconnect();
      clearRestore();
      removeReserve();
      return;
    }

    reserve ??= createReserveElement();
    reserveInset ??= state.registerContentInset(
      () => reserve?.offsetHeight ?? 0,
    );

    if (
      reserve.parentElement !== target.parentElement ||
      reserve.previousElementSibling !== target
    ) {
      target.after(reserve);
    }

    observers.target(viewport, anchor, target);

    const anchorId = getAnchorId(anchor);
    const newAnchor =
      anchorId === undefined || anchorId !== lastScrolledAnchorId;
    // Growing the reserve can hide a clamp before the scroll event arrives.
    const clamped = !newAnchor && isClamped(viewport);
    const reserveChanged = setReserveHeight(
      reserve,
      computeTopAnchorReserve({ viewport, anchor, reserve, ...clamp }),
    );
    reserveInset.setHeight(reserve.offsetHeight);

    if (reserveChanged) {
      scheduler.schedule();
      if (!clamped) return;
    }

    const targetScrollTop = snapScrollTop(
      computeTopAnchorTargetScrollTop({ viewport, anchor, ...clamp }),
    );

    if (newAnchor) {
      restoredThisTurn = false;
      if (Math.abs(viewport.scrollTop - targetScrollTop) > 1) {
        viewport.scrollTo({ top: targetScrollTop, behavior: "smooth" });
      }
      if (anchorId !== undefined) lastScrolledAnchorId = anchorId;
    } else if (
      clamped ||
      (!restoredThisTurn && clampedAt === viewport.scrollTop)
    ) {
      // Only a transient clamp needs the once-per-turn fallback.
      if (!clamped) restoredThisTurn = true;
      if (Math.abs(viewport.scrollTop - targetScrollTop) > 1) {
        viewport.scrollTo({ top: targetScrollTop, behavior: "instant" });
      }
      lastScrollTop = viewport.scrollTop;
    } else if (clampedAt !== null) {
      lastScrollTop = viewport.scrollTop;
    }

    clampedAt = null;
    lastAppliedTarget = targetScrollTop;
  }

  const scheduler = createFrameScheduler(apply);
  const observers = createReserveObservers(scheduler.schedule);

  scheduler.schedule();
  const unsubscribe = store.subscribe(scheduler.schedule);
  clampRestorers.set(store, () => {
    if (listenedViewport && isClamped(listenedViewport)) apply();
  });

  return () => {
    clampRestorers.delete(store);
    scheduler.cancel();
    unsubscribe();
    observers.disconnect();
    listenViewport(null);
    removeReserve();
  };
};
