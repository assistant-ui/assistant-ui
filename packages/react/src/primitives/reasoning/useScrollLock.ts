"use client";

import { type RefObject, useCallback, useEffect, useRef } from "react";
import { acquireScrollLock } from "@assistant-ui/core/internal";

export const useScrollLock = <T extends HTMLElement = HTMLElement>(
  animatedElementRef: RefObject<T | null>,
  animationDuration: number,
) => {
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cleanupRef.current?.();
    };
  }, []);

  return useCallback(() => {
    cleanupRef.current?.();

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
  }, [animationDuration, animatedElementRef]);
};
