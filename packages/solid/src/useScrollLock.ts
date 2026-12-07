import { onCleanup, type Accessor } from "solid-js";
import { acquireScrollLock } from "@assistant-ui/core/internal";

/**
 * Returns a function that locks the target's nearest scrollable ancestor for the animation duration, compensates its scrollbar gutter, and releases the lock when its reactive owner is disposed. Overlapping locks share the container until the last animation finishes.
 */
export const useScrollLock = (
  target: Accessor<HTMLElement | null | undefined>,
  animationDuration: number,
) => {
  let cleanup: (() => void) | null = null;

  onCleanup(() => cleanup?.());

  return () => {
    cleanup?.();

    const release = acquireScrollLock(target());
    if (!release) {
      cleanup = null;
      return;
    }

    const timeoutId = setTimeout(() => cleanup?.(), animationDuration);

    cleanup = () => {
      clearTimeout(timeoutId);
      release();
      cleanup = null;
    };
  };
};
