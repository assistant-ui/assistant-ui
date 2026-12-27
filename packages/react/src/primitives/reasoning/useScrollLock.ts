"use client";

import { type RefObject, useCallback, useEffect, useRef } from "react";
import { acquireScrollLock } from "@assistant-ui/core/internal";
import { useThreadViewportStore } from "../../context/react/ThreadViewportContext";
import { restoreTopAnchorClamp } from "../thread/topAnchor/mountTopAnchorReserve";

/**
 * Locks scroll position during collapsible/height animations and hides scrollbar.
 *
 * This utility prevents page jumps when content height changes during animations,
 * providing a smooth user experience. It finds the nearest scrollable ancestor and
 * temporarily locks its scroll position while the animation completes.
 *
 * - Reactive: only intercepts scroll events when browser actually adjusts
 * - Cleans up automatically after animation duration
 *
 * @param animatedElementRef - Ref to the animated element
 * @param animationDuration - Lock duration in milliseconds
 * @returns Function to activate the scroll lock
 *
 * @example
 * ```tsx
 * const collapsibleRef = useRef<HTMLDivElement>(null);
 * const lockScroll = useScrollLock(collapsibleRef, 200);
 *
 * const handleCollapse = () => {
 *   lockScroll(); // Lock scroll before collapsing
 *   setIsOpen(false);
 * };
 * ```
 */
export const useScrollLock = <T extends HTMLElement = HTMLElement>(
  animatedElementRef: RefObject<T | null>,
  animationDuration: number,
) => {
  const viewportStore = useThreadViewportStore({ optional: true });
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
    };
  }, []);

  return useCallback(() => {
    cleanupRef.current?.();

    // A collapse can clamp the viewport before this runs in a layout effect.
    // Undo that first, or the lock would hold the clamped position.
    if (viewportStore) restoreTopAnchorClamp(viewportStore);
    const release = acquireScrollLock(animatedElementRef.current);
    if (!release) {
      cleanupRef.current = null;
      return;
    }

    const timeoutId = setTimeout(
      () => cleanupRef.current?.(),
      animationDuration,
    );

    cleanupRef.current = () => {
      clearTimeout(timeoutId);
      release();
      cleanupRef.current = null;
    };
  }, [animationDuration, animatedElementRef, viewportStore]);
};
